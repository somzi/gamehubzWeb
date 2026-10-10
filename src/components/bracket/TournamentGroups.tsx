import i18n, { dateLocale } from '../../i18n';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Clock, LayoutGrid, Lock } from 'lucide-react';
import { BracketMatch, teamProgressFrom, missingEvidenceFrom } from './BracketMatch';
import { SeriesFormatChip, roundSeriesFormat } from './SeriesFormatChip';
import { cn, parseUtcDate } from '../../lib/utils';
import { EMPTY_GUID } from '../../types/tournament';
import type { BracketGroup, BracketMatchData, GroupStanding } from '../../types/bracket';

interface TournamentGroupsProps {
    groups: BracketGroup[];
    onMatchClick?: (match: BracketMatchData) => void;
    currentUserId?: string;
    currentUsername?: string;
    isAdmin?: boolean;
    onEditDeadline?: (roundInfo: { roundNumber: number; roundDeadline?: string | null; roundOpenAt?: string | null; matches?: BracketMatchData[] }) => void;
    tournamentStatus?: number;
    /**
     * Explicit qualification zones — positions <= direct go straight to the knockout (green),
     * positions <= playInEnd enter the play-in (amber; Swiss only — classic groups pass
     * direct === playInEnd). When omitted, the legacy top-2 group highlight is used.
     */
    qualificationZones?: { direct: number; playInEnd: number };
    /**
     * Swiss: total rounds scheduled — drives the "Round X of Y" header on the matches list.
     * When omitted, only "Round X" is shown (legacy group/league behaviour).
     */
    totalRounds?: number;
    /**
     * Team tournaments: each group card is a Team-vs-Team match — render the team icon instead
     * of a player avatar, mirroring the knockout bracket.
     */
    isTeamTournament?: boolean;
}

/**
 * Web port of gamehubz-mobile/src/components/bracket/TournamentGroups.tsx — the standings table
 * plus the per-round fixture list, used by group, league and Swiss stages.
 *
 * The standings grid becomes a real `<table>` inside an `overflow-x-auto` wrapper: same columns
 * and same copy, but it lays out to the available width instead of the phone's fixed pixel
 * columns, so on a desktop it fits without any sideways scrolling.
 */
export function TournamentGroups({
    groups,
    onMatchClick,
    currentUserId,
    currentUsername,
    isAdmin,
    onEditDeadline,
    tournamentStatus,
    qualificationZones,
    totalRounds,
    isTeamTournament,
}: TournamentGroupsProps) {
    const { t } = useTranslation('bracket');
    const { t: tw } = useTranslation('web');
    const navigate = useNavigate();
    const [selectedRounds, setSelectedRounds] = useState<Record<string, number>>({});

    const getUsername = (userId: string, matches: BracketMatchData[]) => {
        for (const match of matches) {
            if (match.home?.userId === userId) return match.home.username;
            if (match.away?.userId === userId) return match.away.username;
        }
        return i18n.t('common:unknown');
    };

    return (
        <div className="flex flex-col gap-8 p-4">
            {groups.map(group => {
                const groupedMatches = group.matches.reduce((acc, match) => {
                    const roundNum = match.round !== undefined && match.round !== 0
                        ? match.round
                        : (match.order !== undefined && match.order !== 0 ? match.order : 1);
                    if (!acc[roundNum]) acc[roundNum] = [];
                    acc[roundNum].push(match);
                    return acc;
                }, {} as Record<number, BracketMatchData[]>);

                const rounds = Object.keys(groupedMatches).map(Number).sort((a, b) => a - b);
                const activeRound = selectedRounds[group.groupId] || (rounds.length > 0 ? rounds[0] : 1);
                const currentRoundMatches = groupedMatches[activeRound] || [];
                const roundFormat = roundSeriesFormat(currentRoundMatches);

                // Buchholz column visible when at least one row carries it — i.e. on Swiss groups.
                // Sits between Pts and W/D/L since it ranks tied players right after Pts.
                const showBuchholz = group.standings.some(s => s.opponentPointsSum != null);

                // Not tied to this group being done with the round: the schedule is the whole round's,
                // across every group, and one group finishing early must not hide it from the organizer.
                const canEditRoundSchedule = isAdmin && tournamentStatus !== 4 && currentRoundMatches.length > 0;

                return (
                    <div key={group.groupId} className="flex flex-col gap-6">
                        <div>
                            <div className="flex flex-row items-center gap-2.5 mb-4">
                                <span
                                    className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
                                    style={{
                                        backgroundColor: 'rgba(74,84,214,0.12)',
                                        border: '1px solid rgba(74,84,214,0.25)',
                                        color: 'rgb(var(--info))',
                                    }}
                                >
                                    <LayoutGrid size={16} />
                                </span>
                                <h3 className="text-lg font-semibold text-ink flex-1 min-w-0 truncate">{group.name}</h3>
                            </div>

                            <div
                                className="rounded-xl border border-ink/[0.06] overflow-hidden"
                                style={{ backgroundColor: 'rgb(var(--card))', boxShadow: '0 1px 0 rgb(var(--ink) / 0.04)' }}
                            >
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[520px] border-collapse">
                                        <thead>
                                            <tr className="bg-ink/[0.03] border-b border-ink/[0.04]">
                                                <Th className="w-10 text-center">#</Th>
                                                <Th className="text-left">{t('card.player')}</Th>
                                                <Th className="w-14 text-center">{t('card.pts')}</Th>
                                                {showBuchholz && <Th className="w-12 text-center">{t('common:app.opp')}</Th>}
                                                <Th className="w-10 text-center">{t('table.played')}</Th>
                                                <Th className="w-10 text-center">{t('table.won')}</Th>
                                                <Th className="w-10 text-center">{t('table.drawn')}</Th>
                                                <Th className="w-10 text-center">{t('table.lost')}</Th>
                                                <Th className="w-12 text-center">{t('table.goalsFor')}</Th>
                                                <Th className="w-12 text-center">{t('table.goalsAgainst')}</Th>
                                                <Th className="w-12 text-center">{t('table.goalDiff')}</Th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {group.standings.map((standing, index) => (
                                                <StandingRow
                                                    key={standing.participantId}
                                                    standing={standing}
                                                    isLast={index === group.standings.length - 1}
                                                    showBuchholz={showBuchholz}
                                                    qualificationZones={qualificationZones}
                                                    currentUserId={currentUserId}
                                                    currentUsername={currentUsername}
                                                    displayName={standing.name || standing.username || getUsername(standing.userId, group.matches)}
                                                    onOpenProfile={userId => navigate(`/player/${userId}`)}
                                                />
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        <div>
                            <div className="flex flex-row items-center justify-between mb-4 gap-2">
                                <h4 className="text-xs font-semibold text-ink-4">{t('card.matches')}</h4>
                                {totalRounds != null && totalRounds > 0 && (
                                    <span className="text-[11px] font-bold text-ink-4">
                                        {tw('bracket.roundOf', { n: activeRound, total: totalRounds })}
                                    </span>
                                )}
                            </div>

                            {/* Horizontal round tabs */}
                            {rounds.length > 0 && (
                                <div className="flex flex-row gap-1.5 overflow-x-auto mb-4 pb-1">
                                    {rounds.map(roundNum => {
                                        const rMatches = groupedMatches[roundNum];
                                        const isLocked = rMatches.length > 0 && !!rMatches[0].isRoundLocked;
                                        const isActive = activeRound === roundNum;

                                        return (
                                            <button
                                                key={`tab-${roundNum}`}
                                                type="button"
                                                onClick={() => setSelectedRounds(prev => ({ ...prev, [group.groupId]: roundNum }))}
                                                className={cn(
                                                    'shrink-0 flex flex-row items-center gap-1.5 px-4 py-2 rounded-xl border transition-colors',
                                                    isActive
                                                        ? 'bg-indigo-500/10 border-indigo-500/20'
                                                        : 'bg-transparent border-ink/[0.04] hover:bg-ink/[0.03]',
                                                )}
                                            >
                                                <span className={cn('text-xs font-bold whitespace-nowrap', isActive ? 'text-ink' : 'text-ink-5')}>
                                                    {t('tournament:details.roundNumber', { number: roundNum })}
                                                </span>
                                                {isLocked && <Lock size={11} className={isActive ? 'text-info' : 'text-ink-5'} />}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Active round content */}
                            {currentRoundMatches.length > 0 && (
                                <div className="mb-4">
                                    {/* Best-of caption for the round — one line above the cards instead of
                                        a strip on each of them, matching the bracket columns. */}
                                    {roundFormat && (
                                        <SeriesFormatChip
                                            format={roundFormat}
                                            isTeamTournament={isTeamTournament}
                                            style={{ paddingLeft: 4, paddingRight: 4, marginBottom: 12 }}
                                        />
                                    )}
                                    {/* Deadline + Edit Schedule row (only if a deadline exists or the admin can set one) */}
                                    {(currentRoundMatches[0]?.roundDeadline || canEditRoundSchedule) && (
                                        <div className="flex flex-row items-center justify-between px-1 mb-4 gap-2">
                                            {currentRoundMatches[0]?.roundDeadline ? (
                                                <span className="flex flex-row items-center gap-1.5">
                                                    <Clock size={11} className="text-destructive" />
                                                    <span className="text-[10px] text-destructive font-semibold">
                                                        {parseUtcDate(currentRoundMatches[0].roundDeadline!).toLocaleDateString(dateLocale())}
                                                        {' '}
                                                        {parseUtcDate(currentRoundMatches[0].roundDeadline!).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', hour12: false })}
                                                    </span>
                                                </span>
                                            ) : <span />}
                                            {canEditRoundSchedule && (
                                                <button
                                                    type="button"
                                                    onClick={() => onEditDeadline?.({
                                                        roundNumber: Number(activeRound),
                                                        matches: currentRoundMatches,
                                                        roundDeadline: currentRoundMatches[0]?.roundDeadline,
                                                        roundOpenAt: currentRoundMatches[0]?.matchOpensAt,
                                                    })}
                                                    className="shrink-0 flex flex-row items-center gap-1 bg-indigo-500/10 px-3 py-1.5 rounded-xl border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                                                >
                                                    <CalendarDays size={10} className="text-info" />
                                                    <span className="text-xs font-semibold text-info">
                                                        {t('card.editSchedule')}
                                                    </span>
                                                </button>
                                            )}
                                        </div>
                                    )}
                                    {/* Desktop lays the fixtures out in columns; the phone keeps one per row. */}
                                    <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                                        {currentRoundMatches.map(match => (
                                            <BracketMatch
                                                key={match.id}
                                                home={match.home}
                                                away={match.away}
                                                startTime={match.startTime}
                                                status={match.status}
                                                className="w-full"
                                                onClick={onMatchClick
                                                    ? () => onMatchClick({ ...match, isRoundLocked: !!match.isRoundLocked })
                                                    : undefined}
                                                currentUserId={currentUserId}
                                                currentUsername={currentUsername}
                                                isAdmin={isAdmin}
                                                isTeamTournament={isTeamTournament}
                                                proposedByUserId={(match as any).proposedByUserId ?? (match as any).ProposedByUserId ?? null}
                                                teamProgress={teamProgressFrom(match)}
                                                noEvidence={missingEvidenceFrom(match, tournamentStatus)}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function Th({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <th
            scope="col"
            className={cn('py-3 px-2 text-xs font-semibold text-ink-4', className)}
        >
            {children}
        </th>
    );
}

function StandingRow({
    standing,
    isLast,
    showBuchholz,
    qualificationZones,
    currentUserId,
    currentUsername,
    displayName,
    onOpenProfile,
}: {
    standing: GroupStanding;
    isLast: boolean;
    showBuchholz: boolean;
    qualificationZones?: { direct: number; playInEnd: number };
    currentUserId?: string;
    currentUsername?: string;
    displayName: string;
    onOpenProfile: (userId: string) => void;
}) {
    const { t } = useTranslation('bracket');
    const isMe = (!!currentUserId && !!standing.userId && standing.userId.toLowerCase() === currentUserId.toLowerCase())
        || (!!currentUsername && !!standing.username && standing.username.toLowerCase() === currentUsername.toLowerCase());
    const isDirect = qualificationZones
        ? standing.position <= qualificationZones.direct
        : standing.position <= 2;
    const isPlayIn = !!qualificationZones
        && !isDirect
        && standing.position <= qualificationZones.playInEnd;
    const zoneColor = isDirect ? 'rgb(var(--primary))' : isPlayIn ? 'rgb(var(--warning))' : null;
    // Team rows carry no real user (UserId = empty GUID) — disable the click so we don't navigate
    // to a non-existent player profile (the backend 500s on it).
    const canOpenProfile = !!standing.userId && standing.userId !== EMPTY_GUID;

    return (
        <tr
            // The whole row is the tap target on mobile; keep that here and add the keyboard path
            // rather than shrinking the target down to the name.
            role={canOpenProfile ? 'button' : undefined}
            tabIndex={canOpenProfile ? 0 : undefined}
            onClick={canOpenProfile ? () => onOpenProfile(standing.userId) : undefined}
            onKeyDown={canOpenProfile
                ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenProfile(standing.userId); } }
                : undefined}
            className={cn(
                'border-b border-ink/[0.03]',
                isLast && 'border-b-0',
                canOpenProfile && 'cursor-pointer hover:bg-ink/[0.05]',
            )}
            style={{ backgroundColor: isMe ? 'rgba(11,132,87,0.08)' : undefined }}
        >
            <td className="relative py-3 px-2">
                {zoneColor && (
                    <span
                        aria-hidden
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-[3px]"
                        style={{ backgroundColor: zoneColor }}
                    />
                )}
                <span className="flex items-center justify-center">
                    <span
                        className={cn(
                            'w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-semibold',
                            isDirect ? 'bg-emerald-500/15 text-primary'
                                : isPlayIn ? 'bg-amber-500/15 text-warning'
                                    : 'bg-ink/[0.04] text-ink-4',
                        )}
                    >
                        {standing.position}
                    </span>
                </span>
            </td>
            <td className="py-3 px-2">
                <span className="flex flex-row items-center gap-1.5 min-w-0">
                    <span className={cn('text-xs font-bold truncate', isMe ? 'text-primary' : 'text-ink-2')}>
                        {displayName}
                    </span>
                    {isMe && (
                        <span
                            className="shrink-0 px-1.5 py-0.5 rounded-full text-[8px] font-semibold text-primary"
                            style={{ backgroundColor: 'rgba(11,132,87,0.15)', border: '1px solid rgba(11,132,87,0.3)' }}
                        >
                            {t('card.you')}
                        </span>
                    )}
                </span>
            </td>
            <td className="py-3 px-2 text-xs text-center font-semibold text-info">{standing.points}</td>
            {showBuchholz && (
                <td className="py-3 px-2 text-xs text-center font-semibold text-ink-3">{standing.opponentPointsSum ?? 0}</td>
            )}
            <td className="py-3 px-2 text-xs text-center text-ink-4">{standing.matchesPlayed}</td>
            <td className="py-3 px-2 text-xs text-center text-ink-3">{standing.wins}</td>
            <td className="py-3 px-2 text-xs text-center text-ink-4">{standing.draws}</td>
            <td className="py-3 px-2 text-xs text-center text-ink-4">{standing.losses}</td>
            <td className="py-3 px-2 text-xs text-center text-ink-4">{standing.goalsFor}</td>
            <td className="py-3 px-2 text-xs text-center text-ink-4">{standing.goalsAgainst}</td>
            <td
                className={cn(
                    'py-3 px-2 text-xs text-center font-bold',
                    standing.goalDifference > 0 ? 'text-primary'
                        : standing.goalDifference < 0 ? 'text-destructive'
                            : 'text-ink-4',
                )}
            >
                {standing.goalDifference > 0 ? `+${standing.goalDifference}` : standing.goalDifference}
            </td>
        </tr>
    );
}
