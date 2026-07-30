import { useQuery } from '@tanstack/react-query';
import { ENDPOINTS, authenticatedFetch } from '../lib/api';
import { getPendingTournamentTeams, getTeamsToJoin, getTournamentTeams } from '../lib/teamApi';
import { normalizeTournamentOverview } from '../types/tournament';
import type {
    PendingRegistrationItem,
    TournamentOverview,
    TournamentParticipantItem,
} from '../types/tournament';
import type { TeamDto } from '../types/team';
import type { TournamentStructure } from '../types/bracket';

/**
 * Data layer for the tournament details page.
 *
 * The mobile screen (gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx) drives all of this
 * from hand-rolled useState + fetch functions. On the web these are react-query queries instead,
 * which is what every other ported screen here uses — same endpoints, same normalization, but
 * caching, dedup and the `fetchStatus === 'paused'` offline signal come for free.
 */

export const tournamentKeys = {
    overview: (id: string) => ['tournament', id] as const,
    structure: (id: string) => ['tournament-structure', id] as const,
    participants: (id: string) => ['tournament-participants', id] as const,
    pendingRegistrations: (id: string) => ['tournament-pending-registrations', id] as const,
    teams: (id: string) => ['tournament-teams', id] as const,
    openTeams: (id: string) => ['tournament-open-teams', id] as const,
};

/** v3 = v2 + HasUserRegistered (folds the CHECK_REGISTRATION round-trip inline). */
export function useTournamentOverview(id: string) {
    return useQuery<TournamentOverview>({
        queryKey: tournamentKeys.overview(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_TOURNAMENT_OVERVIEW_V3(id));
            if (!response.ok) {
                throw new Error(`Failed to fetch tournament: ${response.status}`);
            }
            const data = await response.json();
            return normalizeTournamentOverview(data.result || data);
        },
        enabled: !!id,
        staleTime: 30_000,
    });
}

/**
 * v3: group-stage matches in team tournaments come back as one Team-vs-Team card per team match
 * (v1/v2 return the per-player sub-matches). Carries CanManage / RequireResultApproval too.
 */
export function useTournamentStructure(id: string, enabled: boolean) {
    return useQuery<TournamentStructure>({
        queryKey: tournamentKeys.structure(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_TOURNAMENT_STRUCTURE_V3(id));
            if (!response.ok) {
                throw new Error(`Failed to fetch bracket: ${response.status}`);
            }
            const data = await response.json();
            return {
                stages: data.stages || [],
                hubOwnerId: data.hubOwnerId || data.HubOwnerId,
                canManage: data.canManage ?? data.CanManage ?? false,
                requireResultApproval: data.requireResultApproval ?? data.RequireResultApproval ?? false,
            };
        },
        enabled: !!id && enabled,
        staleTime: 15_000,
    });
}

export function useTournamentParticipants(id: string, enabled: boolean) {
    return useQuery<TournamentParticipantItem[]>({
        queryKey: tournamentKeys.participants(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_TOURNAMENT_PARTICIPANTS(id));
            if (!response.ok) throw new Error('Failed to fetch participants');
            const data = await response.json();
            const list = data.result || data || [];
            if (!Array.isArray(list)) return [];
            // Guard against duplicate participant rows for the same user (legacy data). The list
            // is keyed by user id, so duplicates would collide on their React key.
            const seen = new Set<string>();
            return list.filter((p: TournamentParticipantItem) => {
                const uid = (p.userId || p.UserId || p.id || '').toString().toLowerCase();
                if (!uid) return true;
                if (seen.has(uid)) return false;
                seen.add(uid);
                return true;
            });
        },
        enabled: !!id && enabled,
        staleTime: 30_000,
    });
}

export function useTournamentPendingRegistrations(id: string, enabled: boolean) {
    return useQuery<PendingRegistrationItem[]>({
        queryKey: tournamentKeys.pendingRegistrations(id),
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_PENDING_REGISTRATIONS(id));
            if (!response.ok) throw new Error('Failed to fetch pending registrations');
            const data = await response.json();
            const list = data.result || data || [];
            return Array.isArray(list) ? list : [];
        },
        enabled: !!id && enabled,
        staleTime: 15_000,
    });
}

export interface TournamentTeamsData {
    /** Approved teams — what the Confirmed sub-tab and the entrant count read. */
    teams: TeamDto[];
    /** The caller's team, if they're on one. Found across pending teams too, as on mobile. */
    userTeam: TeamDto | null;
}

export function useTournamentTeams(id: string, userId: string | undefined, enabled: boolean) {
    return useQuery<TournamentTeamsData>({
        queryKey: tournamentKeys.teams(id),
        queryFn: async () => {
            const teams = await getTournamentTeams(id);

            // "My team" has to consider teams that aren't approved yet, so it reads the pending
            // list rather than the confirmed one. A failure here must not blank the confirmed
            // list, which is why mobile swallows it — same here.
            let userTeam: TeamDto | null = null;
            if (userId) {
                try {
                    const allTeams = await getPendingTournamentTeams(id);
                    userTeam = allTeams.find(t =>
                        (t.members || t.Members || []).some(
                            m => (m.userId || m.UserId)?.toLowerCase() === userId.toLowerCase(),
                        ),
                    ) ?? null;
                } catch (checkErr) {
                    console.error('Error verifying user team status:', checkErr);
                }
            }

            return { teams, userTeam };
        },
        enabled: !!id && enabled,
        staleTime: 30_000,
    });
}

export function useTournamentOpenTeams(id: string, enabled: boolean) {
    return useQuery<TeamDto[]>({
        queryKey: tournamentKeys.openTeams(id),
        queryFn: () => getTeamsToJoin(id),
        enabled: !!id && enabled,
        staleTime: 15_000,
    });
}
