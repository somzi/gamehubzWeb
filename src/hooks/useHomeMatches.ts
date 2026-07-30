import { useQuery } from '@tanstack/react-query';
import { ENDPOINTS, authenticatedFetch } from '../lib/api';
import type { MatchOverviewDto } from '../types/dashboard';

/**
 * GET /api/match/home/{userId} — every match the signed-in user is in, with its schedule state.
 *
 * Shared by HomePage (which buckets it into "needs attention" / "active") and MyMatchesPage
 * (which tabs it), so both read one cache entry instead of fetching the same list twice.
 * gamehubz-mobile normalizes this payload separately in HomeScreen.tsx and MyMatchesScreen.tsx;
 * this is that mapping once, reading both casings as they do.
 */
export function useHomeMatches(userId: string | undefined) {
    return useQuery<MatchOverviewDto[]>({
        queryKey: ['home-matches', userId],
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_USER_HOME_MATCHES(userId!));
            if (!response.ok) throw new Error(`GET_USER_HOME_MATCHES failed: ${response.status}`);
            const data: Record<string, any>[] = await response.json();
            return data.map(m => ({
                id: m.id || m.Id,
                matchId: m.matchId || m.MatchId,
                tournamentId: m.tournamentId || m.TournamentId,
                tournamentName: m.tournamentName || m.TournamentName,
                hubName: m.hubName || m.HubName,
                scheduledTime: m.scheduledTime || m.ScheduledTime || null,
                roundDeadline: m.roundDeadline || m.RoundDeadline || null,
                opponentName: m.opponentName || m.OpponentName,
                opponentAvatarUrl: m.opponentAvatarUrl || m.OpponentAvatarUrl,
                opponentNickname: m.opponentNickname || m.OpponentNickname,
                userNickname: m.userNickname || m.UserNickname,
                status: m.status !== undefined ? m.status : m.Status,
                isRoundLocked: m.isRoundLocked !== undefined ? m.isRoundLocked : m.IsRoundLocked,
                unreadMessages: m.unreadMessages !== undefined ? m.unreadMessages : m.UnreadMessages,
            }));
        },
        enabled: !!userId,
        staleTime: 30_000,
    });
}
