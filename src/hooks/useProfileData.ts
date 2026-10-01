import i18n from '../i18n';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ENDPOINTS, authenticatedFetch } from '../lib/api';
import type { UserInfo } from '../types/auth';
import type { PlayerMatchesDto } from '../types/user';

/**
 * Data layer shared by the own-profile page and the player-profile page.
 *
 * gamehubz-mobile ships ProfileScreen.tsx and PlayerProfileScreen.tsx as two files that fetch the
 * same three payloads with two copies of the same normalization. Here it is one set of queries
 * parameterised by user id — the only real difference between the screens is *whose* id goes in,
 * plus the extra GET_USER_INFO the other-player view needs (the own view reads AuthContext).
 */

/** Both profile list endpoints page in tens; a short page means the list is exhausted. */
export const PROFILE_PAGE_SIZE = 10;

export const profileKeys = {
    userInfo: (userId: string) => ['user-info', userId] as const,
    stats: (userId: string) => ['player-stats', userId] as const,
    tournaments: (userId: string) => ['profile-tournaments', userId] as const,
    matches: (userId: string) => ['profile-matches', userId] as const,
};

export interface ProfileListPage<T> {
    items: T[];
    nextPage: number | undefined;
}

/**
 * GET /api/UserProfile/{id}/info. Ported from the inline mapping in PlayerProfileScreen —
 * every identity field has shipped in both casings, so each one falls back across them.
 */
export function useUserInfo(userId: string) {
    return useQuery<UserInfo>({
        queryKey: profileKeys.userInfo(userId),
        queryFn: async () => {
            const res = await authenticatedFetch(ENDPOINTS.GET_USER_INFO(userId));
            if (!res.ok) throw new Error(i18n.t("profile:couldNotLoadPlayer"));
            const data = await res.json();
            const d = data.result || data;
            return {
                ...d,
                id: d.id || d.Id,
                username: d.username || d.Username,
                nickName: d.nickName || d.NickName || d.Nickname || d.nickname,
                avatarUrl: d.avatarUrl || d.AvatarUrl || d.Avatar || d.avatar,
            } as UserInfo;
        },
        enabled: !!userId,
        staleTime: 30_000,
    });
}

/**
 * GET /api/UserProfile/v2/{id}/stats — win/loss totals plus the recent-form strip. The nested
 * stats object has shipped as both `stats` and `Stats` with both casings inside, which is why
 * every read below is four-way. Copied from the mobile normalization rather than tidied.
 */
export function usePlayerStats(userId: string) {
    return useQuery<PlayerMatchesDto>({
        queryKey: profileKeys.stats(userId),
        queryFn: async () => {
            const res = await authenticatedFetch(ENDPOINTS.GET_PLAYER_STATS(userId));
            if (!res.ok) throw new Error(i18n.t("profile:loadProfileFailed"));
            const statsData = await res.json();
            const s = statsData.result || statsData;
            return {
                stats: s.stats || s.Stats ? {
                    totalMatches: s.stats?.TotalMatches || s.stats?.totalMatches || s.Stats?.TotalMatches || s.Stats?.totalMatches || 0,
                    wins: s.stats?.Wins || s.stats?.wins || s.Stats?.Wins || s.Stats?.wins || 0,
                    losses: s.stats?.Losses || s.stats?.losses || s.Stats?.Losses || s.Stats?.losses || 0,
                    draws: s.stats?.Draws || s.stats?.draws || s.Stats?.Draws || s.Stats?.draws || 0,
                    tournamentsWon: s.stats?.tournamentsWon || s.Stats?.tournamentsWon || 0,
                    winRate: s.stats?.WinRate || s.stats?.winRate || s.Stats?.WinRate || s.Stats?.winRate || 0,
                } : null,
                performance: (s.performance || s.Performance || []).map((m: Record<string, unknown>) => ({
                    outcome: (m.outcome || m.Outcome || 'L') as 'W' | 'L' | 'D',
                })),
            };
        },
        enabled: !!userId,
        staleTime: 30_000,
    });
}

/** GET /api/UserProfile/{id}/tournaments. Only fetched once the tab is open, as on mobile. */
export function useProfileTournaments(userId: string, enabled: boolean) {
    return useInfiniteQuery<ProfileListPage<Record<string, any>>>({
        queryKey: profileKeys.tournaments(userId),
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const response = await authenticatedFetch(ENDPOINTS.GET_PROFILE_TOURNAMENTS(userId, page));
            if (!response.ok) throw new Error(i18n.t("web:copy.loadTournamentsFailed"));
            const data = await response.json();
            const items = data.items || data.Items || data.result || data;
            const itemsArray = Array.isArray(items) ? items : [];
            return { items: itemsArray, nextPage: itemsArray.length === PROFILE_PAGE_SIZE ? page + 1 : undefined };
        },
        getNextPageParam: last => last.nextPage,
        enabled: !!userId && enabled,
        staleTime: 30_000,
    });
}

/** GET /api/UserProfile/{id}/matches. Only fetched once the tab is open, as on mobile. */
export function useProfileMatches(userId: string, enabled: boolean) {
    return useInfiniteQuery<ProfileListPage<Record<string, any>>>({
        queryKey: profileKeys.matches(userId),
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const response = await authenticatedFetch(ENDPOINTS.GET_PROFILE_MATCHES(userId, page));
            if (!response.ok) throw new Error(i18n.t("web:copy.loadMatchesFailed"));
            const data = await response.json();
            const items = data.items || data.Items || data.result || data;
            const itemsArray = Array.isArray(items) ? items : [];
            return { items: itemsArray, nextPage: itemsArray.length === PROFILE_PAGE_SIZE ? page + 1 : undefined };
        },
        getNextPageParam: last => last.nextPage,
        enabled: !!userId && enabled,
        staleTime: 30_000,
    });
}

/**
 * Flattens the tournament pages and drops repeats by id — the backend can return the same
 * tournament on two pages, and both mobile screens de-dupe on append for that reason.
 */
export function useDedupedTournaments(
    data: { pages: ProfileListPage<Record<string, any>>[] } | undefined,
): Record<string, any>[] {
    return useMemo(() => {
        const seen = new Set<string>();
        const out: Record<string, any>[] = [];
        for (const t of data?.pages.flatMap(p => p.items) ?? []) {
            const id = t.id || t.Id;
            if (seen.has(id)) continue;
            seen.add(id);
            out.push(t);
        }
        return out;
    }, [data]);
}
