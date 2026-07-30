import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ENDPOINTS, authenticatedFetch } from '../lib/api';
import { HubRole } from '../types/hub';
import type {
    HubBanRow,
    HubJoinRequestRow,
    HubMemberListItem,
    HubMemberRow,
    HubOverview,
    HubVerificationRequest,
} from '../types/hub';
import type { TournamentListItem } from '../types/tournament';

/**
 * Data layer for the hub profile / hub administration screens.
 *
 * gamehubz-mobile/src/screens/HubProfileScreen.tsx drives all of this from hand-rolled
 * useState + fetch functions (including a manual `memberSearchSeq` guard against stale
 * search responses). Here they are react-query queries, as everywhere else in this port —
 * same endpoints, same page size, but caching, request dedup, the stale-response guard and
 * the `fetchStatus === 'paused'` offline signal come for free.
 */

/** Both list endpoints page in tens; a short page means the list is exhausted. */
export const HUB_PAGE_SIZE = 10;

export const hubKeys = {
    detail: (id: string) => ['hub', id] as const,
    tournaments: (id: string, status: number) => ['hub-tournaments', id, status] as const,
    members: (id: string, search: string) => ['hub-members', id, search] as const,
    /** The unpaged roster the administration screen works on. */
    roster: (id: string) => ['hub-roster', id] as const,
    joinRequests: (id: string) => ['hub-join-requests', id] as const,
    bans: (id: string) => ['hub-bans', id] as const,
    verification: (id: string) => ['hub-verification', id] as const,
};

/** GET /api/Hub/{id} — the hub overview (identity, counts, socials, caller's own flags). */
export function useHubDetails(id: string) {
    return useQuery<HubOverview>({
        queryKey: hubKeys.detail(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_HUB(id));
            if (!response.ok) {
                throw new Error('Failed to fetch hub details');
            }
            const data = await response.json();
            return (data.result || data) as HubOverview;
        },
        enabled: !!id,
        staleTime: 30_000,
    });
}

interface HubTournamentsPage {
    items: TournamentListItem[];
    nextPage: number | undefined;
}

/**
 * GET /api/Hub/{id}/tournaments — `status` is the raw TournamentStatus the filter tabs map to
 * (3 Live · 4 Past · 1 Upcoming), exactly as the mobile screen does.
 */
export function useHubTournaments(id: string, status: number, enabled: boolean) {
    return useInfiniteQuery<HubTournamentsPage>({
        queryKey: hubKeys.tournaments(id, status),
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const response = await authenticatedFetch(
                ENDPOINTS.GET_HUB_TOURNAMENTS(id, status, page, HUB_PAGE_SIZE),
            );
            if (!response.ok) {
                throw new Error(`Failed to fetch hub tournaments: ${response.status}`);
            }
            const data = await response.json();
            const resultData = data.result || data;
            const items: TournamentListItem[] =
                resultData.tournaments || resultData.Tournaments || (Array.isArray(resultData) ? resultData : []);
            return {
                items,
                nextPage: items.length === HUB_PAGE_SIZE ? page + 1 : undefined,
            };
        },
        getNextPageParam: lastPage => lastPage.nextPage,
        enabled: !!id && enabled,
        staleTime: 30_000,
    });
}

interface HubMembersPage {
    items: HubMemberListItem[];
    nextPage: number | undefined;
}

/**
 * GET /api/Hub/{id}/members/paged. `search` should already be debounced by the caller;
 * `keepPreviousData` is what keeps the visible rows onscreen between keystrokes instead of
 * flashing empty — the job mobile's `memberSearchSeq` counter does by hand.
 */
export function useHubMembers(id: string, search: string, enabled: boolean) {
    return useInfiniteQuery<HubMembersPage>({
        queryKey: hubKeys.members(id, search),
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const response = await authenticatedFetch(ENDPOINTS.GET_HUB_MEMBERS_PAGED(id, page, search));
            if (!response.ok) {
                throw new Error(`Failed to fetch hub members: ${response.status}`);
            }
            const data = await response.json();
            const resultData = data.result || data;
            const items: HubMemberListItem[] = Array.isArray(resultData) ? resultData : (resultData.items || []);
            return {
                items,
                nextPage: items.length === HUB_PAGE_SIZE ? page + 1 : undefined,
            };
        },
        getNextPageParam: lastPage => lastPage.nextPage,
        enabled: !!id && enabled,
        staleTime: 30_000,
        placeholderData: keepPreviousData,
    });
}

// ─── Administration (ManageHub / HubMembers) ────────────────────────────────────────────────

/** Ported verbatim from `normalizeMember` in gamehubz-mobile/src/screens/HubMembersScreen.tsx. */
function normalizeMember(raw: Record<string, unknown>): HubMemberRow | null {
    const userId = (raw.UserId || raw.userId || raw.id || raw.Id) as string | undefined;
    if (!userId) return null;
    return {
        userId,
        username: (raw.Username || raw.username || raw.Name || raw.name || 'Unknown') as string,
        nickname: (raw.Nickname || raw.nickname || raw.nickName || '') as string,
        avatarUrl: (raw.AvatarUrl || raw.avatarUrl || undefined) as string | undefined,
        hubRole: (raw.HubRole ?? raw.hubRole ?? HubRole.HubMember) as HubRole,
    };
}

/** Owner beats admin beats exclusive beats member when the same user is listed twice. */
const ROLE_PRIORITY: Record<number, number> = {
    [HubRole.HubOwner]: 0,
    [HubRole.HubAdmin]: 1,
    [HubRole.HubExclusive]: 2,
    [HubRole.HubMember]: 3,
};

/**
 * GET /api/Hub/{id}/members — the whole roster, unpaged, as the mobile members screen fetches it.
 * The backend can list the same user twice (e.g. the owner also present as a plain member), so
 * rows are deduped by userId keeping the most-privileged role, exactly as mobile does.
 */
export function useHubRoster(id: string) {
    return useQuery<HubMemberRow[]>({
        queryKey: hubKeys.roster(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_HUB_MEMBERS(id));
            if (!response.ok) {
                throw new Error(`Failed to fetch hub members: ${response.status}`);
            }
            const data = await response.json();
            const raw = data.result || data || [];
            const normalized = (Array.isArray(raw) ? raw : [])
                .map(normalizeMember)
                .filter(Boolean) as HubMemberRow[];

            const byUser = new Map<string, HubMemberRow>();
            for (const member of normalized) {
                const key = member.userId.toLowerCase();
                const existing = byUser.get(key);
                if (!existing || (ROLE_PRIORITY[member.hubRole] ?? 99) < (ROLE_PRIORITY[existing.hubRole] ?? 99)) {
                    byUser.set(key, member);
                }
            }
            return Array.from(byUser.values());
        },
        enabled: !!id,
        staleTime: 30_000,
    });
}

/** GET /api/Hub/{id}/join-requests — pending requests, admins only. */
export function useHubJoinRequests(id: string) {
    return useQuery<HubJoinRequestRow[]>({
        queryKey: hubKeys.joinRequests(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_HUB_JOIN_REQUESTS(id));
            if (!response.ok) {
                throw new Error(`Failed to fetch join requests: ${response.status}`);
            }
            const data = await response.json();
            const raw = data.result || data || [];
            return (Array.isArray(raw) ? raw : [])
                .map((r: Record<string, unknown>) => ({
                    requestId: (r.requestId || r.RequestId) as string,
                    userId: (r.userId || r.UserId) as string,
                    username: (r.username || r.Username || 'Unknown') as string,
                    avatarUrl: (r.avatarUrl || r.AvatarUrl) as string | undefined,
                    requestedAt: (r.requestedAt || r.RequestedAt) as string | undefined,
                }))
                .filter((r: HubJoinRequestRow) => !!r.requestId);
        },
        enabled: !!id,
        staleTime: 30_000,
    });
}

/** GET /api/Hub/{id}/bans — the hub blacklist. */
export function useHubBans(id: string) {
    return useQuery<HubBanRow[]>({
        queryKey: hubKeys.bans(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_HUB_BANS(id));
            if (!response.ok) {
                throw new Error(`Failed to fetch hub bans: ${response.status}`);
            }
            const data = await response.json();
            const raw = Array.isArray(data) ? data : (data.result || []);
            return (raw as Record<string, unknown>[])
                .map(b => ({
                    userId: (b.userId || b.UserId) as string,
                    username: (b.username || b.Username || 'Unknown') as string,
                    avatarUrl: (b.avatarUrl || b.AvatarUrl) as string | undefined,
                    bannedAt: (b.bannedAt || b.BannedAt) as string | undefined,
                }))
                .filter(b => !!b.userId);
        },
        enabled: !!id,
        staleTime: 30_000,
    });
}

/**
 * GET /api/Hub/{id}/verification-request — the hub's current request, or null when it has never
 * asked. The controller returns a nullable DTO, so a 200 with an empty body is the "no request"
 * answer and must not be fed to `response.json()`. Non-2xx resolves to null rather than throwing,
 * matching the mobile screens, which treat this as decoration on top of the hub itself.
 */
export function useHubVerificationRequest(id: string, enabled = true) {
    return useQuery<HubVerificationRequest | null>({
        queryKey: hubKeys.verification(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_HUB_VERIFICATION_REQUEST(id));
            if (!response.ok) return null;
            const text = await response.text();
            if (!text.trim()) return null;
            let parsed: Record<string, unknown>;
            try {
                parsed = JSON.parse(text);
            } catch {
                return null;
            }
            const raw = (parsed?.result || parsed) as Record<string, unknown> | null;
            if (!raw) return null;
            return {
                id: (raw.id || raw.Id) as string | undefined,
                hubId: (raw.hubId || raw.HubId) as string | undefined,
                reason: (raw.reason || raw.Reason) as string | undefined,
                status: (raw.status ?? raw.Status) as HubVerificationRequest['status'],
                createdOn: (raw.createdOn || raw.CreatedOn) as string | undefined,
            };
        },
        enabled: !!id && enabled,
        staleTime: 30_000,
    });
}
