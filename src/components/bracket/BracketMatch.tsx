import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ban, CheckCircle2, ChevronRight, Clock, Hourglass, SkipForward, Users, Zap } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';
import type { BracketParticipant } from '../../types/bracket';

/** Running state of a team fixture while its individual games are still being played. */
export interface TeamProgress {
    total: number;
    decided: number;
    homeWins: number;
    awayWins: number;
}

/**
 * Pulls the team-progress block off a bracket match payload (dual-cased, and absent on solo
 * cards or against an older backend). Returns null when there is nothing to show, so callers
 * can hand the result straight to <BracketMatch teamProgress={...} />.
 */
export function teamProgressFrom(match: any): TeamProgress | null {
    const total = match?.teamGamesTotal ?? match?.TeamGamesTotal;
    if (!total) return null;

    return {
        total,
        decided: match?.teamGamesDecided ?? match?.TeamGamesDecided ?? 0,
        homeWins: match?.teamLiveHomeScore ?? match?.TeamLiveHomeScore ?? 0,
        awayWins: match?.teamLiveAwayScore ?? match?.TeamLiveAwayScore ?? 0,
    };
}

interface BracketMatchProps {
    home: BracketParticipant | null;
    away: BracketParticipant | null;
    startTime?: string | null;
    status?: number;
    className?: string;
    onClick?: () => void;
    currentUserId?: string;
    currentUsername?: string;
    isAdmin?: boolean;
    isTeamTournament?: boolean;
    /** Pending proposal — the match is "awaiting approval" regardless of its raw status. */
    proposedByUserId?: string | null;
    /** Team fixtures only: lets the card show the running score mid-fixture instead of a dash. */
    teamProgress?: TeamProgress | null;
}

/** Web port of gamehubz-mobile/src/components/bracket/BracketMatch.tsx. */
export function BracketMatch({
    home,
    away,
    startTime,
    status,
    className,
    onClick,
    currentUserId,
    currentUsername,
    isAdmin,
    isTeamTournament,
    proposedByUserId,
    teamProgress,
}: BracketMatchProps) {
    const { t } = useTranslation('bracket');
    const { t: tw } = useTranslation('web');
    const navigate = useNavigate();

    // A team fixture with at least one game decided but no settled result yet. The final score
    // stays null until the fixture settles, so this is the only way the card knows it is under way.
    // Deliberately NOT "decided < total": a 1-1 fixture waiting on tie-break representatives has
    // every game played and still no result — that is exactly when the running score matters most.
    const isTeamInProgress = !!teamProgress
        && teamProgress.decided > 0
        && status !== 3 && status !== 4;

    const handlePlayerClick = (userId: string) => {
        if (onClick) {
            onClick();
        } else if (userId) {
            navigate(`/player/${userId}`);
        }
    };

    // A completed match with exactly one side is a bye (Swiss free win / walkover) —
    // label the empty slot BYE instead of TBD since nobody is coming.
    const isCompletedBye = (status === 3 || status === 4) && (!home !== !away);

    const renderParticipant = (participant: BracketParticipant | null, position: 'top' | 'bottom') => {
        const isTop = position === 'top';

        if (!participant) {
            return (
                <div className={cn('flex flex-row items-center px-4 py-3', isTop ? 'rounded-t-2xl' : 'rounded-b-2xl')}>
                    <span
                        aria-hidden
                        className="w-7 h-7 shrink-0 rounded-full"
                        style={{ border: '1.5px dashed rgba(255,255,255,0.1)' }}
                    />
                    <span className="text-xs text-slate-700 italic ml-3 flex-1 font-medium">
                        {isCompletedBye ? t('bye') : t('common:app.tbd')}
                    </span>
                    <span className="w-8 h-8 shrink-0 rounded-xl bg-white/[0.02] flex items-center justify-center text-xs text-slate-700 font-semibold">
                        —
                    </span>
                </div>
            );
        }

        const isWinner = participant.isWinner;
        const hasMatchScore = participant.score !== null && participant.score !== undefined;
        // Mid-fixture stand-in for the final score: games won so far by this side.
        const liveScore = !hasMatchScore && isTeamInProgress
            ? (isTop ? teamProgress!.homeWins : teamProgress!.awayWins)
            : null;

        return (
            <button
                type="button"
                onClick={e => { e.stopPropagation(); handlePlayerClick(participant.userId); }}
                className={cn(
                    'relative w-full flex flex-row items-center px-4 py-3 text-left transition-opacity hover:opacity-90',
                    isTop ? 'rounded-t-2xl' : 'rounded-b-2xl',
                    isWinner && 'bg-emerald-500/[0.06]',
                )}
            >
                {/* Winner accent bar */}
                {isWinner && (
                    <span aria-hidden className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-emerald-400 rounded-full" />
                )}

                {isTeamTournament ? (
                    <span
                        className={cn(
                            'w-7 h-7 shrink-0 rounded-xl flex items-center justify-center',
                            isWinner ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/[0.05] text-slate-600',
                        )}
                    >
                        <Users size={13} />
                    </span>
                ) : (
                    <PlayerAvatar
                        name={participant.username}
                        src={participant.avatarUrl ?? (participant as any).AvatarUrl ?? undefined}
                        size="sm"
                        className={isWinner ? 'border-emerald-400/70' : 'border-white/10'}
                    />
                )}

                <span
                    className={cn(
                        'text-sm font-semibold flex-1 ml-3 truncate',
                        isWinner ? 'text-emerald-300' : 'text-slate-200',
                    )}
                >
                    {participant.username}
                </span>

                {/* Score chip */}
                <span
                    className={cn(
                        'min-w-[32px] h-8 px-2 shrink-0 rounded-xl flex items-center justify-center ml-2',
                        isWinner ? 'bg-emerald-500/20' : liveScore !== null ? 'bg-white/[0.07]' : 'bg-white/[0.04]',
                    )}
                >
                    {hasMatchScore ? (
                        <span className={cn('text-sm font-semibold', isWinner ? 'text-emerald-300' : 'text-slate-500')}>
                            {participant.score}
                        </span>
                    ) : liveScore !== null ? (
                        // Brighter than a settled loser's score, dimmer than a winner's: this is a
                        // running number, not a result.
                        <span className="text-sm font-semibold text-slate-200">{liveScore}</span>
                    ) : (
                        <span className="text-xs text-slate-700 font-bold">—</span>
                    )}
                </span>
            </button>
        );
    };

    const getUserId = (p: any) => p?.userId || p?.UserId || p?.id || p?.Id;
    const getUsername = (p: any) => p?.username || p?.Username || p?.name || p?.Name;

    const pHomeId = getUserId(home);
    const pAwayId = getUserId(away);
    const pHomeName = getUsername(home);
    const pAwayName = getUsername(away);
    const currId = currentUserId;
    const currName = currentUsername;

    const isHome = (!!currId && !!pHomeId && pHomeId.toLowerCase() === currId.toLowerCase()) ||
        (!!currName && !!pHomeName && pHomeName.toLowerCase() === currName.toLowerCase());
    const isAway = (!!currId && !!pAwayId && pAwayId.toLowerCase() === currId.toLowerCase()) ||
        (!!currName && !!pAwayName && pAwayName.toLowerCase() === currName.toLowerCase());
    const isParticipant = isHome || isAway;

    const hasScore = (p: any) => p?.score !== null && p?.score !== undefined;
    const isAlreadyReported = hasScore(home) || hasScore(away);
    const isCompleted = status === 3 || status === 4;
    // Backend MatchStatus.NoShow (5): a group/league/Swiss fixture the admin closed as a double
    // forfeit — nobody played, nobody scored points. Terminal like Completed, rendered distinctly.
    const isNoShow = status === 5;
    // Double walkover: a completed elimination match with both players present, no winner and no
    // scores. Both no-showed, so neither advanced (their opponent went through unopposed). The
    // no-score guard separates it from a legitimate scored draw.
    const isDoubleWalkover = isCompleted && !!home && !!away && !home.isWinner && !away.isWinner
        && !hasScore(home) && !hasScore(away);
    const isLive = status === 2;
    // MatchStatus.TieBreakRequired (6): the series was reported but finished level, so the match is
    // played-but-undecided and still owes a tiebreak. Terminal for neither side.
    const isTieBreakNeeded = status === 6;
    // A pending proposal trumps any other in-progress state — surface it clearly so participants
    // know they're waiting on an approval and not on the actual match.
    const isAwaitingApproval = !isCompleted && !isNoShow && !!proposedByUserId;

    // NoShow stays openable: the admin can still enter a late real result (or undo) from the modal.
    // TieBreakRequired likewise — that is where the tiebreak games get reported.
    const canShowDetails = !!onClick && !!home && !!away
        && (status === 1 || status === 2 || status === 3 || status === 4 || status === 5 || status === 6);

    const hasStartTime = !!startTime;
    const canUserReport = hasStartTime ? isParticipant : isAdmin;
    // While a proposal is pending we hide the "Report Result" CTA — the opponent should Approve / Reject instead.
    // A tiebreak-pending match keeps its CTA despite already having a score: the reported series is
    // exactly what makes the next games necessary.
    const canReport = canShowDetails && !isAwaitingApproval && canUserReport
        && (isTieBreakNeeded || (!isAlreadyReported && (status === 2 || status === 1)));

    const glow = canReport || isLive ? '#10B981' : isAwaitingApproval ? '#F59E0B' : null;

    const showHeader = canReport || isAwaitingApproval || isLive || isCompleted || isNoShow || isTeamInProgress || isTieBreakNeeded;

    return (
        <div
            // A div, not a button: the participant rows are buttons of their own, so nesting the
            // whole card inside a <button> would be invalid. Click/keyboard are wired explicitly.
            role={canShowDetails ? 'button' : undefined}
            tabIndex={canShowDetails ? 0 : undefined}
            onClick={canShowDetails ? onClick : undefined}
            onKeyDown={canShowDetails
                ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); } }
                : undefined}
            className={cn(
                'relative rounded-[20px] bg-card border overflow-hidden',
                canReport ? 'border-emerald-500/30' : isAwaitingApproval ? 'border-warning/25' : 'border-white/[0.06]',
                canShowDetails && 'cursor-pointer transition-transform active:scale-[0.985] hover:opacity-95',
                className,
            )}
            style={{
                boxShadow: glow
                    ? `0 5px 12px ${glow}33`
                    : '0 5px 12px rgba(0,0,0,0.28)',
            }}
        >
            {glow && (
                <span
                    aria-hidden
                    className="absolute inset-0 pointer-events-none"
                    style={{ background: `linear-gradient(to right, ${glow}1F, transparent 90%)` }}
                />
            )}

            {/* Status / action header */}
            {showHeader && (
                <div
                    className={cn(
                        'relative flex flex-row items-center justify-between px-4 py-2',
                        canReport
                            ? 'bg-emerald-500/[0.08]'
                            : isAwaitingApproval || isNoShow || isTieBreakNeeded
                                ? 'bg-warning/[0.10]'
                                : isLive || isTeamInProgress
                                    ? 'bg-emerald-500/[0.06]'
                                    : 'bg-white/[0.02]',
                    )}
                >
                    {canReport && (
                        <>
                            <span className="flex flex-row items-center gap-1.5">
                                <span aria-hidden className={cn('w-1.5 h-1.5 rounded-full', isTieBreakNeeded ? 'bg-warning' : 'bg-emerald-400')} />
                                <span className={cn(
                                    'text-[10px] font-semibold uppercase tracking-[1.5px] truncate',
                                    isTieBreakNeeded ? 'text-warning' : 'text-emerald-400',
                                )}>
                                    {isTieBreakNeeded ? t('card.reportTiebreak') : t('card.reportResult')}
                                </span>
                            </span>
                            <span className="flex flex-row items-center gap-1.5">
                                {/* Progress rides along with the CTA — an admin reporting game 2 of 2
                                    wants to see that game 1 is already in. */}
                                {isTeamInProgress && (
                                    <span className="text-[10px] font-semibold text-emerald-300/70 tracking-[0.5px]">
                                        {teamProgress!.decided}/{teamProgress!.total}
                                    </span>
                                )}
                                <ChevronRight size={11} className="text-emerald-400" />
                            </span>
                        </>
                    )}
                    {/* Everyone without a report affordance still gets the live state. */}
                    {!canReport && !isAwaitingApproval && isTeamInProgress && (
                        <>
                            <span className="flex flex-row items-center gap-1.5">
                                <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                <span className="text-[10px] font-semibold text-emerald-300 uppercase tracking-[1.5px]">{t('card.live')}</span>
                            </span>
                            <span className="text-[10px] font-semibold text-emerald-300/70 tracking-[0.5px]">
                                {tw('bracket.gamesDone', { decided: teamProgress!.decided, total: teamProgress!.total })}
                            </span>
                        </>
                    )}
                    {!canReport && isAwaitingApproval && (
                        <>
                            <span className="flex flex-row items-center gap-1.5">
                                <Hourglass size={11} className="text-warning" />
                                <span className="text-[10px] font-semibold text-warning uppercase tracking-[1.5px]">
                                    {t('card.awaitingApproval')}
                                </span>
                            </span>
                            <ChevronRight size={11} className="text-warning" />
                        </>
                    )}
                    {!canReport && !isAwaitingApproval && !isTeamInProgress && isLive && (
                        <span className="flex flex-row items-center gap-1.5">
                            <Clock size={11} className="text-emerald-400" />
                            <span className="text-[10px] font-semibold text-emerald-300 uppercase tracking-[1.5px]">{t('card.scheduled')}</span>
                        </span>
                    )}
                    {!canReport && !isAwaitingApproval && isCompleted && !isDoubleWalkover && (
                        <span className="flex flex-row items-center gap-1.5">
                            <CheckCircle2 size={11} className="text-emerald-400" />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[1.5px]">{t('card.completed')}</span>
                        </span>
                    )}
                    {!canReport && !isAwaitingApproval && isDoubleWalkover && (
                        <span className="flex flex-row items-center gap-1.5">
                            <SkipForward size={11} className="text-warning" />
                            <span className="text-[10px] font-bold text-warning uppercase tracking-[1.5px]">{t('card.doubleWalkover')}</span>
                        </span>
                    )}
                    {!canReport && isNoShow && (
                        <span className="flex flex-row items-center gap-1.5">
                            <Ban size={11} className="text-warning" />
                            <span className="text-[10px] font-bold text-warning uppercase tracking-[1.5px]">{t('card.noShow')}</span>
                        </span>
                    )}
                    {!canReport && isTieBreakNeeded && (
                        <span className="flex flex-row items-center gap-1.5">
                            <Zap size={11} className="text-warning" />
                            <span className="text-[10px] font-bold text-warning uppercase tracking-[1.5px]">{t('card.tiebreakNeeded')}</span>
                        </span>
                    )}
                </div>
            )}

            <div className="relative">{renderParticipant(home, 'top')}</div>
            <div className="relative h-px mx-4" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }} />
            <div className="relative">{renderParticipant(away, 'bottom')}</div>
        </div>
    );
}
