import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ENDPOINTS, authenticatedFetch } from '../lib/api';
import type { HubMemberListItem, HubOverview } from '../types/hub';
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
