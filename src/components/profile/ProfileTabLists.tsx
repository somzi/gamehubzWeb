import type { ReactNode } from 'react';
import { FileText, Loader2, Trophy, WifiOff } from 'lucide-react';
import { MatchHistoryCard } from '../cards/MatchHistoryCard';
import { TournamentCard } from '../cards/TournamentCard';
import { formatDateSafe, getCurrencySymbol } from '../../lib/utils';
import { getTournamentStatus } from '../../types/tournament';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';

/** The subset of an infinite query these lists need — keeps the call sites free of casts. */
export interface ProfileListQueryState {
    isPending: boolean;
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
    const sentinelRef = useInfiniteScroll(
        () => query.fetchNextPage(),
        query.hasNextPage && !query.isFetchingNextPage,
    );

    // Checked before isPending: a paused query is also "pending", and rendering a spinner
    // for it means spinning until the connection returns.
    if (query.fetchStatus === 'paused' && isEmpty) {
        return (
            <div className="bg-card rounded-[24px] p-10 border border-white/5 flex flex-col items-center">
                <WifiOff size={40} className="text-warning" />
                <p className="text-amber-400 mt-4 text-center text-sm font-semibold">You appear to be offline</p>
                <p className="text-slate-600 mt-1 text-center text-xs">This will load as soon as the connection is back.</p>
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

    if (isEmpty) {
        return (
            <div className="bg-card rounded-[24px] p-10 border border-white/5 flex flex-col items-center">
                <span className="text-[#1E293B]">{emptyIcon}</span>
                <p className="text-slate-600 mt-4 text-center text-sm">{emptyText}</p>
            </div>
        );
    }

    return (
        <>
            {/* One column, deliberately. Both cards are horizontal records — a tournament reads
                logo → name → hub → status, a match reads player → score → player — and two of
                them side by side makes the eye zigzag instead of scan. Every match-history UI
                worth copying is a single column; the width cap on the page is what keeps the
                row from becoming a banner. */}
            <div className="grid gap-3">{children}</div>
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
    return (
        <ProfileTabList
            query={query}
            isEmpty={tournaments.length === 0}
            emptyIcon={<Trophy size={48} />}
            emptyText="No tournaments found."
        >
            {tournaments.map((t, i) => (
                <TournamentCard
                    key={t.id || t.Id || i}
                    name={t.name || t.title}
                    status={getTournamentStatus(t.status)}
                    date={formatDateSafe(t.startDate, 'N/A')}
                    region="Global"
                    prizePool={`${getCurrencySymbol(t.prizeCurrency)}${t.prize}`}
                    index={i}
                    onClick={() => onOpenTournament(t.id || t.Id)}
                    hubName={t.hubName || t.HubName}
                    hubAvatarUrl={t.hubAvatarUrl || t.HubAvatarUrl}
                />
            ))}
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
    return (
        <ProfileTabList
            query={query}
            isEmpty={matches.length === 0}
            emptyIcon={<FileText size={48} />}
            emptyText="No match history available yet."
        >
            {matches.map((match, idx) => {
                const userScore = match.userScore ?? match.UserScore;
                const opponentScore = match.opponentScore ?? match.OpponentScore;
                // A drawn score wins over the isWin flag: a tie can arrive with isWin false.
                const result =
                    userScore !== null && userScore !== undefined &&
                    opponentScore !== null && opponentScore !== undefined &&
                    userScore === opponentScore
                        ? 'draw'
                        : match.isWin === true || match.IsWin === true
                            ? 'win'
                            : match.isWin === false || match.IsWin === false
                                ? 'loss'
                                : 'draw';
                return (
                    <MatchHistoryCard
                        key={idx}
                        tournamentName={match.tournamentName || match.TournamentName || 'Match'}
                        hubName={match.hubName || match.HubName || match.hub || match.Hub}
                        userName={match.username || match.userName || match.Username || match.UserName || fallbackUserName}
                        userAvatarUrl={
                            match.userAvatarUrl || match.userAvatar || match.UserAvatarUrl || match.UserAvatar
                            || fallbackUserAvatarUrl || undefined
                        }
                        opponentName={match.opponentName || match.OpponentName || 'Opponent'}
                        opponentAvatarUrl={
                            match.opponentAvatarUrl || match.opponentAvatar || match.OpponentAvatarUrl || match.OpponentAvatar
                        }
                        result={result}
                        userScore={userScore ?? undefined}
                        opponentScore={opponentScore ?? undefined}
                        date={formatDateSafe(match.scheduledTime || match.ScheduledTime, 'N/A')}
                    />
                );
            })}
        </ProfileTabList>
    );
}
