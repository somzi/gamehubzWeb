import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import type { ReactNode } from 'react';
import { FileText, Loader2, Trophy, WifiOff } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { TournamentTable } from '../tournament/TournamentTable';
import { formatDateSafe, formatLocalDateTime, getCurrencySymbol } from '../../lib/utils';
import { getTournamentStatus } from '../../types/tournament';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';

/** The subset of an infinite query these lists need — keeps the call sites free of casts. */
export interface ProfileListQueryState {
    isPending: boolean;
    isError?: boolean;
    refetch?: () => unknown;
    fetchStatus: string;
    isFetchingNextPage: boolean;
    hasNextPage: boolean;
    fetchNextPage: () => void;
}

/** Shared list frame for the Tournaments / Matches tabs: loading, empty, grid, paging sentinel. */
export function ProfileTabList({
    query,
    isEmpty,
    emptyIcon,
    emptyText,
    children,
}: {
    query: ProfileListQueryState;
    isEmpty: boolean;
    emptyIcon: ReactNode;
    emptyText: string;
    children: ReactNode;
}) {
    useTranslation();
    const sentinelRef = useInfiniteScroll(
        () => query.fetchNextPage(),
        query.hasNextPage && !query.isFetchingNextPage,
    );

    // Checked before isPending: a paused query is also "pending", and rendering a spinner
    // for it means spinning until the connection returns.
    if (query.fetchStatus === 'paused' && isEmpty) {
        return (
            <div className="flex flex-col items-center py-16">
                <WifiOff size={40} className="text-warning" />
                <p className="text-amber-400 mt-4 text-center text-sm font-semibold">{i18n.t("web:offline.title")}</p>
                <p className="text-slate-600 mt-1 text-center text-xs">{i18n.t("web:copy.offlineHint")}</p>
            </div>
        );
    }

    if (query.isPending) {
        return (
            <div className="py-16 flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-primary" />
            </div>
        );
    }

    if (query.isError && isEmpty) return <div role="alert" className="py-12"><p className="mb-4 text-sm text-slate-400">{i18n.t("common:unexpectedError")}</p><button type="button" onClick={() => query.refetch?.()} className="desktop-secondary-button">{i18n.t("common:retry")}</button></div>;

    if (isEmpty) {
        return (
            <div className="flex flex-col items-center py-16">
                <span className="text-[#1E293B]">{emptyIcon}</span>
                <p className="text-slate-600 mt-4 text-center text-sm">{emptyText}</p>
            </div>
        );
    }

    return (
        <>
            <div className="pt-6">{children}</div>
            <div ref={sentinelRef} aria-hidden />
            {query.isFetchingNextPage && (
                <div className="mt-4 py-4 flex items-center justify-center">
                    <Loader2 size={20} className="animate-spin text-primary" />
                </div>
            )}
        </>
    );
}

/**
 * The profile Tournaments tab. `region="Global"` is not a lookup: this endpoint doesn't return a
 * region on its rows, and both mobile profile screens hard-code the same string.
 */
export function ProfileTournamentsTab({
    query,
    tournaments,
    onOpenTournament,
}: {
    query: ProfileListQueryState;
    tournaments: Record<string, any>[];
    onOpenTournament: (id: string) => void;
}) {
    useTranslation();
    return (
        <ProfileTabList
            query={query}
            isEmpty={tournaments.length === 0}
            emptyIcon={<Trophy size={48} />}
            emptyText={i18n.t("profile:noTournamentsFound")}
        >
            <TournamentTable onOpen={onOpenTournament} rows={tournaments.map(tournament => ({
                id: tournament.id || tournament.Id || '',
                name: tournament.name || tournament.Name || tournament.title || '',
                description: tournament.description || tournament.Description,
                status: getTournamentStatus(tournament.status ?? tournament.Status, tournament.registrationOpensAt ?? tournament.RegistrationOpensAt),
                date: getTournamentStatus(tournament.status ?? tournament.Status, tournament.registrationOpensAt ?? tournament.RegistrationOpensAt) === 'scheduled' ? formatLocalDateTime(tournament.registrationOpensAt ?? tournament.RegistrationOpensAt) : formatDateSafe(tournament.startDate || tournament.StartDate, '—'),
                region: i18n.t("profile:regionGlobal"),
                prizePool: `${getCurrencySymbol(tournament.prizeCurrency ?? tournament.PrizeCurrency)}${tournament.prize ?? tournament.Prize}`,
                hubName: tournament.hubName || tournament.HubName,
                hubAvatarUrl: tournament.hubAvatarUrl || tournament.HubAvatarUrl,
                isPrivate: !!(tournament.isPrivate ?? tournament.IsPrivate),
            }))} />
        </ProfileTabList>
    );
}

/**
 * The profile Matches tab. `fallbackUserName` / `fallbackUserAvatarUrl` stand in when a row
 * doesn't name its own side — the own-profile screen passes the signed-in user, the player
 * screen passes the player being viewed, exactly as the two mobile screens do.
 */
export function ProfileMatchesTab({
    query,
    matches,
    fallbackUserName,
    fallbackUserAvatarUrl,
}: {
    query: ProfileListQueryState;
    matches: Record<string, any>[];
    fallbackUserName: string;
    fallbackUserAvatarUrl?: string | null;
}) {
    useTranslation();
    return (
        <ProfileTabList
            query={query}
            isEmpty={matches.length === 0}
            emptyIcon={<FileText size={48} />}
            emptyText={i18n.t("profile:noMatchHistory")}
        >
            <div className="overflow-x-auto rounded-lg border border-white/10" role="region" aria-label={i18n.t("profile:tabMatches")} tabIndex={0}>
                <table className="desktop-table min-w-[760px]">
                    <caption className="sr-only">{i18n.t("profile:tabMatches")}</caption>
                    <thead><tr><th scope="col">{i18n.t("profile:matchWord")}</th><th scope="col">{i18n.t("web:redesign.score")}</th><th scope="col">{i18n.t("profile:tournamentWord")}</th><th scope="col">{i18n.t("web:redesign.date")}</th><th scope="col">{i18n.t("web:redesign.result")}</th></tr></thead>
                    <tbody>{matches.map((match, index) => {
                        const userScore = match.userScore ?? match.UserScore;
                        const opponentScore = match.opponentScore ?? match.OpponentScore;
                        const result = userScore != null && opponentScore != null && userScore === opponentScore ? 'draw' : (match.isWin ?? match.IsWin) === true ? 'win' : (match.isWin ?? match.IsWin) === false ? 'loss' : 'draw';
                        const userName = match.username || match.userName || match.Username || match.UserName || fallbackUserName;
                        const opponentName = match.opponentName || match.OpponentName || i18n.t("profile:opponent");
                        return <tr key={index}>
                            <td><div className="flex items-center gap-3"><div className="flex -space-x-2"><PlayerAvatar name={userName} src={match.userAvatarUrl || match.userAvatar || match.UserAvatarUrl || match.UserAvatar || fallbackUserAvatarUrl} size="sm" /><PlayerAvatar name={opponentName} src={match.opponentAvatarUrl || match.opponentAvatar || match.OpponentAvatarUrl || match.OpponentAvatar} size="sm" /></div><div><p className="font-medium text-slate-200">{userName}</p><p className="mt-1 text-xs text-slate-400">{opponentName}</p></div></div></td>
                            <td className="whitespace-nowrap font-medium tabular-nums text-white">{userScore ?? '—'} <span className="mx-1 text-slate-600">:</span> {opponentScore ?? '—'}</td>
                            <td><p className="text-slate-300">{match.tournamentName || match.TournamentName || i18n.t("profile:tournamentWord")}</p><p className="mt-1 text-xs text-slate-500">{match.hubName || match.HubName || match.hub || match.Hub}</p></td>
                            <td className="whitespace-nowrap text-xs text-slate-400">{formatDateSafe(match.scheduledTime || match.ScheduledTime, '—')}</td>
                            <td className={result === 'win' ? 'text-primary' : result === 'draw' ? 'text-amber-300' : 'text-rose-300'}>{i18n.t(`profile:${result}`)}</td>
                        </tr>;
                    })}</tbody>
                </table>
            </div>
        </ProfileTabList>
    );
}
