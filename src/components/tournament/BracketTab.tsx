import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
    AlertCircle,
    ArrowLeftRight,
    ChevronDown,
    ChevronUp,
    Clock,
    Loader2,
    Medal,
    RefreshCw,
    Trophy,
    WifiOff,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { BracketMatch, teamProgressFrom, missingEvidenceFrom } from '../bracket/BracketMatch';
import { TournamentBracket } from '../bracket/TournamentBracket';
import { LosersBracket } from '../bracket/LosersBracket';
import { TournamentGroups } from '../bracket/TournamentGroups';
import { pickDefaultStageIndex, readKnockoutState } from '../../lib/bracket';
import { cn } from '../../lib/utils';
import { MatchStage } from '../../types/tournament';
import { StageType } from '../../types/bracket';
import type {
    BracketMatchData,
    BracketRound,
    RoundScheduleTarget,
    TournamentStage,
} from '../../types/bracket';
import type { TournamentOverview } from '../../types/tournament';
import type { User } from '../../types/auth';

interface BracketTabProps {
    tournament: TournamentOverview;
    stages: TournamentStage[];
    user: User | null;
    canManage: boolean;
    isPending: boolean;
    isOffline: boolean;
    isError: boolean;
    onRetry: () => void;
    /** Wired in phase 5d — until then a card's participants link to their profiles instead. */
    onMatchClick?: (match: BracketMatchData) => void;
    onEditDeadline: (target: RoundScheduleTarget) => void;
    /** Admin pills row (help requests / approvals) — phase 5d. */
    headerLeft?: ReactNode;
    isCreatingBracket: boolean;
    isResettingBracket: boolean;
    onCreateBracket: () => void;
    onDrawBracket: () => void;
    onResetBracket: (knockoutMatchCount: number) => void;
    onSwapSeeds: () => void;
    swappableTeamCount: number;
    /** Swapping seeds is platform-admin only — tournament staff live with the automatic draw. */
    isPlatformAdmin: boolean;
}

/**
 * Bracket tab of the tournament details page — the `renderStages` +
 * `renderBracketAdminActions` half of gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx.
 *
 * It owns which stage / group is on screen (including the "open on the stage actually being
 * played" default) and picks the right renderer per stage type; every mutation and modal stays on
 * the page, same split as the other tabs.
 */
export function BracketTab({
    tournament,
    stages,
    user,
    canManage,
    isPending,
    isOffline,
    isError,
    onRetry,
    onMatchClick,
    onEditDeadline,
    headerLeft,
    isCreatingBracket,
    isResettingBracket,
    onCreateBracket,
    onDrawBracket,
    onResetBracket,
    onSwapSeeds,
    swappableTeamCount,
    isPlatformAdmin,
}: BracketTabProps) {
    useTranslation();
    const [selectedStageIndex, setSelectedStageIndex] = useState(0);
    const [selectedGroupIndex, setSelectedGroupIndex] = useState(0);
    const [isThirdPlaceExpanded, setIsThirdPlaceExpanded] = useState(false);

    // Which tournament we've already auto-selected a stage for. The default only applies to the
    // first structure load per tournament — later refetches must not yank the user off a stage
    // they picked by hand.
    const autoSelectedStageForId = useRef<string | null>(null);

    useEffect(() => {
        if (autoSelectedStageForId.current === tournament.id || stages.length === 0) return;
        autoSelectedStageForId.current = tournament.id;
        const defaultStage = pickDefaultStageIndex(stages);
        if (defaultStage > 0) {
            setSelectedStageIndex(defaultStage);
            setSelectedGroupIndex(0);
        }
    }, [tournament.id, stages]);

    // A bracket reset / regeneration can shrink the stage list under a selection made earlier,
    // which would leave the tab blank (the renderer bails on a missing stage).
    useEffect(() => {
        if (stages.length > 0 && selectedStageIndex >= stages.length) {
            setSelectedStageIndex(0);
            setSelectedGroupIndex(0);
        }
    }, [stages, selectedStageIndex]);

    // ─── Full-tab states ─────────────────────────────────────────────────
    if (isOffline) {
        return (
            <div className="flex flex-col items-center justify-center py-20 px-6">
                <div className="w-16 h-16 rounded-xl bg-amber-500/10 flex items-center justify-center mb-4">
                    <WifiOff size={28} className="text-warning" />
                </div>
                <p className="text-sm text-warning text-center font-semibold mb-1">{i18n.t("web:offline.title")}</p>
                <p className="text-xs text-ink-5 text-center">{i18n.t("web:copy.offlineHint")}</p>
            </div>
        );
    }

    if (isPending) {
        return (
            <div className="flex flex-col items-center justify-center py-20">
                <Loader2 size={24} className="animate-spin text-primary" />
                <p className="text-sm text-ink-4 mt-3">{i18n.t("web:copy.loadingBracket")}</p>
            </div>
        );
    }

    if (isError) {
        return (
            <div className="flex flex-col items-center justify-center py-20 px-6">
                <AlertCircle size={32} className="text-destructive" />
                <p className="text-sm text-ink-3 mt-3 text-center">{i18n.t("tournament:details.bracketLoadFailed")}</p>
                <Button onClick={onRetry} variant="outline" className="mt-5">{i18n.t("common:app.tryAgain")}</Button>
            </div>
        );
    }

    // ─── No bracket yet ──────────────────────────────────────────────────
    if (stages.length === 0) {
        const isRegClosed = tournament.status === 2;

        return (
            <div className="py-20 flex flex-col items-center justify-center px-6">
                <Trophy size={48} className="text-ink-4" />
                <p className="text-muted-foreground mt-4 text-center max-w-sm">
                    {canManage
                        ? (isRegClosed
                            ? i18n.t("tournament:details.bracketReadyHint")
                            : i18n.t("tournament:details.bracketNotReadyHint"))
                        : i18n.t("tournament:details.bracketNotAvailable")}
                </p>

                {canManage && isRegClosed && (
                    <Button className="mt-6 w-full sm:w-auto sm:min-w-[16rem]" onClick={onCreateBracket} loading={isCreatingBracket}>
                        {i18n.t("tournament:details.createBracket")}{' '}</Button>
                )}
            </div>
        );
    }

    const currentStage = stages[selectedStageIndex];
    if (!currentStage) return null;

    const stageType = currentStage.type ?? currentStage.Type;
    const isLosersBracket = stageType === StageType.LosersBracket;

    // Swiss qualification zones for the standings table: top D direct to knockout (green),
    // D+1 .. D+2(N-D) into the play-in (amber). Pure Swiss (no knockout) highlights nothing.
    const swissKnockoutSize = Number(tournament.swissKnockoutQualifiers ?? 0) || 0;
    const swissDirectCount = swissKnockoutSize > 0
        ? Math.min(Number(tournament.swissDirectQualifiers ?? swissKnockoutSize), swissKnockoutSize)
        : 0;
    const swissPlayInEnd = swissKnockoutSize > 0
        ? swissDirectCount + 2 * (swissKnockoutSize - swissDirectCount)
        : 0;
    const swissZones = stageType === StageType.Swiss
        ? { direct: swissDirectCount, playInEnd: swissPlayInEnd }
        : undefined;

    // Classic group stage: top N per group advance to the knockout, N = QualifiersPerGroup.
    // direct === playInEnd → green zone only, no amber play-in row. Missing/0 value falls back to
    // the legacy top-2 highlight inside TournamentGroups.
    const groupQualifiers = Number(tournament.qualifiersPerGroup ?? 0) || 0;
    const groupZones = stageType === StageType.GroupStage && groupQualifiers > 0
        ? { direct: groupQualifiers, playInEnd: groupQualifiers }
        : undefined;

    // Total Swiss rounds for the "Round X of Y" header — mirrors backend GetSwissTotalRounds:
    // configured value (clamped to the no-rematch maximum) or ceil(log2(N)). N comes from the
    // Swiss group's standings (the exact participant count); maxPlayers is only a last-resort
    // fallback since it is the registration cap, not the real entrant count.
    const swissParticipantCount = currentStage.groups?.[0]?.standings?.length
        || Number(tournament.numberOfParticipants ?? 0)
        || Number(tournament.maxPlayers ?? 0)
        || 0;
    const swissMaxRounds = swissParticipantCount >= 2
        ? (swissParticipantCount % 2 === 0 ? swissParticipantCount - 1 : swissParticipantCount)
        : 0;
    const swissConfiguredRounds = Number(tournament.swissRoundsCount ?? 0)
        || (swissParticipantCount >= 2 ? Math.ceil(Math.log2(swissParticipantCount)) : 0);
    const swissTotalRounds = stageType === StageType.Swiss && swissMaxRounds > 0
        ? Math.max(1, Math.min(swissConfiguredRounds, swissMaxRounds))
        : undefined;

    // The binary-tree bracket can't place a third-place play-off or a Grand Final inline (the GF is
    // fed by the LB winner from a different stage, not by another WB feeder), so we pull both out of
    // the round list and render them on their own below.
    const stageRounds: BracketRound[] = currentStage.rounds || [];
    const allStageMatches = stageRounds.flatMap(r => r.matches || []);
    const thirdPlaceMatch = allStageMatches.find(m => m.stage === MatchStage.ThirdPlace);
    const grandFinalMatch = allStageMatches.find(m => m.stage === MatchStage.GrandFinal);
    // Reset Grand Final exists only when the LB champion won the first GF (true double-elim).
    const grandFinalResetMatch = allStageMatches.find(m => m.stage === MatchStage.GrandFinalReset);

    const bracketRounds: BracketRound[] = (thirdPlaceMatch || grandFinalMatch || grandFinalResetMatch)
        ? stageRounds
            .map(r => ({
                ...r,
                matches: (r.matches || []).filter(
                    m => m.stage !== MatchStage.ThirdPlace
                        && m.stage !== MatchStage.GrandFinal
                        && m.stage !== MatchStage.GrandFinalReset,
                ),
            }))
            .filter(r => r.matches.length > 0)
        : stageRounds;

    /**
     * Both bracket components hand back a whole round; TournamentGroups hands back the round
     * numbers it knows. Normalize either into the schedule target, and scope it to the stage on
     * screen — in double-elimination the WB and LB share round numbers.
     */
    const editDeadline = (
        round: BracketRound | { roundNumber: number; roundDeadline?: string | null; roundOpenAt?: string | null; matches?: BracketMatchData[] },
    ) => {
        const matches = (round as BracketRound).matches;
        const roundOpenAt = round.roundOpenAt
            ?? (matches && matches.length > 0 ? (matches[0].matchOpensAt ?? (matches[0] as any).roundOpenAt) : null)
            ?? null;

        onEditDeadline({
            roundNumber: round.roundNumber,
            currentDeadline: round.roundDeadline ?? null,
            bestOf: Number(matches?.[0]?.bestOf ?? tournament.bestOf ?? 1) === Number(tournament.bestOf ?? 1) ? null : Number(matches?.[0]?.bestOf),
            tiebreakBestOf: matches?.[0]?.tiebreakBestOf == null ? null : Number(matches[0].tiebreakBestOf),
            roundOpenAt,
            stageId: currentStage.stageId ?? null,
        });
    };

    const knockout = readKnockoutState(stages);
    // Reset / Draw only apply to a Groups+Bracket tournament, where the knockout is a second phase
    // that can be torn down without touching the group standings.
    const showReset = knockout.hasGroupStage && knockout.knockoutDrawn && !knockout.anyKnockoutPlayed;
    const showDraw = knockout.hasGroupStage && !knockout.knockoutDrawn && knockout.groupComplete;
    const canSwap = isPlatformAdmin && knockout.hasGroupStage && knockout.knockoutDrawn && swappableTeamCount >= 2;
    const showAdminActions = canManage && (showReset || showDraw);

    const bracketProps = {
        rounds: bracketRounds,
        onMatchClick,
        currentUserId: user?.id,
        currentUsername: user?.username,
        isAdmin: canManage,
        onEditDeadline: editDeadline,
        tournamentStatus: tournament.status,
        isTeamTournament: tournament.isTeamTournament,
        headerLeft,
    };

    return (
        <div className="px-5 pb-12 sm:px-8 xl:px-10">
            {showAdminActions && (
                <div className="mb-6 flex flex-col gap-2 rounded-xl border border-ink/10 bg-card p-3 shadow-panel sm:flex-row sm:flex-wrap sm:items-center">
                    {showDraw && (
                        <Button className="w-full sm:w-auto" onClick={onDrawBracket} loading={isResettingBracket}>
                            {i18n.t("tournament:details.drawBracket")}{' '}</Button>
                    )}
                    {canSwap && (
                        <button
                            type="button"
                            onClick={onSwapSeeds}
                            className="desktop-secondary-button w-full sm:w-auto"
                        >
                            <ArrowLeftRight size={16} className="text-ink-4" />
                            <span>{i18n.t("tournament:details.swapSeeds")}</span>
                        </button>
                    )}
                    {showReset && (
                        <>
                            <button
                                type="button"
                                onClick={() => onResetBracket(knockout.knockoutMatches.length)}
                                disabled={isResettingBracket}
                                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-destructive/25 bg-destructive/[0.05] px-4 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-60 sm:w-auto"
                            >
                                {isResettingBracket
                                    ? <Loader2 size={16} className="animate-spin" />
                                    : <RefreshCw size={16} />}
                                <span className="text-sm font-semibold">{i18n.t("tournament:details.resetBracketAction")}</span>
                            </button>
                            <p className="text-xs text-ink-4 text-center sm:text-left sm:ml-2 sm:flex-1">
                                {i18n.t("tournament:details.resetBracketHint")}{' '}</p>
                        </>
                    )}
                </div>
            )}

            <div key={currentStage.stageId || selectedStageIndex} className="mb-8">
                {stages.length > 1 && (
                    <div className="no-scrollbar mb-6 flex w-fit max-w-full flex-row gap-1 overflow-x-auto rounded-lg bg-background-deep/80 p-1">
                        {stages.map((stage, idx) => (
                            <button
                                key={stage.stageId || idx}
                                type="button"
                                onClick={() => {
                                    setSelectedStageIndex(idx);
                                    setSelectedGroupIndex(0); // Reset group on stage change
                                }}
                                className={cn(
                                    'shrink-0 rounded-md px-4 py-2 text-sm font-medium transition-colors',
                                    selectedStageIndex === idx
                                        ? 'bg-card text-ink shadow-sm shadow-ink/10'
                                        : 'text-ink-3 hover:bg-card/60 hover:text-ink',
                                )}
                            >
                                {stage.name || i18n.t("tournament:details.stageNumber", { number: idx + 1 })}
                            </button>
                        ))}
                    </div>
                )}

                {stageRounds.length > 0 ? (
                    <>
                        {isLosersBracket ? <LosersBracket {...bracketProps} /> : <TournamentBracket {...bracketProps} />}

                        {grandFinalMatch && (
                            <SideMatch
                                title={i18n.t("tournament:details.grandFinal")}
                                icon={<Trophy size={16} style={{ color: 'rgb(var(--warning))' }} />}
                                match={grandFinalMatch}
                                tournament={tournament}
                                user={user}
                                canManage={canManage}
                                onMatchClick={onMatchClick}
                            />
                        )}

                        {grandFinalResetMatch && (
                            <SideMatch
                                title={i18n.t("tournament:details.grandFinalReset")}
                                icon={<Trophy size={16} style={{ color: 'rgb(var(--warning))' }} />}
                                match={grandFinalResetMatch}
                                tournament={tournament}
                                user={user}
                                canManage={canManage}
                                onMatchClick={onMatchClick}
                            />
                        )}

                        {thirdPlaceMatch && (thirdPlaceMatch.home || thirdPlaceMatch.away) && (
                            <div className="mt-6">
                                <button
                                    type="button"
                                    onClick={() => setIsThirdPlaceExpanded(prev => !prev)}
                                    aria-expanded={isThirdPlaceExpanded}
                                    className="w-full flex flex-row items-center justify-between mb-3 max-w-[320px]"
                                >
                                    <span className="flex flex-row items-center gap-1.5">
                                        <Medal size={16} style={{ color: '#CD7F32' }} />
                                        <span className="text-sm font-semibold text-ink">{i18n.t("tournament:form.thirdPlaceMatch")}</span>
                                    </span>
                                    <span className="text-ink-3">
                                        {isThirdPlaceExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                    </span>
                                </button>
                                {isThirdPlaceExpanded && (
                                    <div className="max-w-[320px]">
                                        <BracketMatch
                                            home={thirdPlaceMatch.home}
                                            away={thirdPlaceMatch.away}
                                            startTime={thirdPlaceMatch.startTime}
                                            status={thirdPlaceMatch.status}
                                            onClick={onMatchClick ? () => onMatchClick(thirdPlaceMatch) : undefined}
                                            currentUserId={user?.id}
                                            currentUsername={user?.username}
                                            isAdmin={canManage}
                                            isTeamTournament={tournament.isTeamTournament}
                                            teamProgress={teamProgressFrom(thirdPlaceMatch)}
                                            noEvidence={missingEvidenceFrom(thirdPlaceMatch, tournament.status)}
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                ) : currentStage.groups && currentStage.groups.length > 0 ? (
                    (() => {
                        // Sort groups alphabetically by name (Group A, Group B, …)
                        const sortedGroups = [...currentStage.groups].sort((a, b) =>
                            (a.name || '').toLowerCase().localeCompare((b.name || '').toLowerCase()));

                        return (
                            <div>
                                {/* Group stages have no zoom-controls row — show the admin pills on their own */}
                                {headerLeft && <div className="mb-4 flex flex-row">{headerLeft}</div>}

                                <div className="no-scrollbar mb-6 flex w-fit max-w-full flex-row gap-1 overflow-x-auto rounded-lg bg-background-deep/80 p-1">
                                    {sortedGroups.map((group, idx) => (
                                        <button
                                            key={group.groupId || idx}
                                            type="button"
                                            onClick={() => setSelectedGroupIndex(idx)}
                                            className={cn(
                                                'shrink-0 rounded-md px-4 py-2 text-sm font-medium transition-colors',
                                                selectedGroupIndex === idx
                                                    ? 'bg-card text-ink shadow-sm shadow-ink/10'
                                                    : 'text-ink-3 hover:bg-card/60 hover:text-ink',
                                            )}
                                        >
                                            {group.name || i18n.t("common:groupN", { label: String.fromCharCode(65 + idx) })}
                                        </button>
                                    ))}
                                </div>

                                {sortedGroups[selectedGroupIndex] && (
                                    <TournamentGroups
                                        groups={[sortedGroups[selectedGroupIndex]]}
                                        onMatchClick={onMatchClick}
                                        currentUserId={user?.id}
                                        currentUsername={user?.username}
                                        isAdmin={canManage}
                                        onEditDeadline={editDeadline}
                                        tournamentStatus={tournament.status}
                                        qualificationZones={swissZones ?? groupZones}
                                        totalRounds={swissTotalRounds}
                                        isTeamTournament={tournament.isTeamTournament}
                                    />
                                )}
                            </div>
                        );
                    })()
                ) : (
                    <div className="py-12 flex flex-col items-center justify-center px-6">
                        <Clock size={32} className="text-ink-5" />
                        <p className="text-sm font-semibold text-ink-2 mt-3 text-center">
                            {stageType === StageType.PlayIn
                                ? i18n.t("tournament:details.waitingSwiss")
                                : stageType === StageType.SingleEliminationBracket && stages.length > 1
                                    ? (stages.some(s => (s.type ?? s.Type) === StageType.PlayIn)
                                        ? i18n.t("tournament:details.waitingPlayIn")
                                        : i18n.t("tournament:details.waitingPreviousStage"))
                                    : i18n.t("tournament:details.noRoundsOrGroups")}
                        </p>
                        <p className="text-xs text-ink-5 mt-1 text-center">
                            {i18n.t("tournament:details.matchesAppearLater")}{' '}</p>
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * The Grand Final / Grand Final (Reset) cards, which sit outside the binary tree because the
 * bracket geometry can't feed them from a different stage.
 */
function SideMatch({
    title,
    icon,
    match,
    tournament,
    user,
    canManage,
    onMatchClick,
}: {
    title: string;
    icon: ReactNode;
    match: BracketMatchData;
    tournament: TournamentOverview;
    user: User | null;
    canManage: boolean;
    onMatchClick?: (match: BracketMatchData) => void;
}) {
    useTranslation();
    return (
        <div className="mt-6">
            <div className="flex flex-row items-center gap-1.5 mb-3">
                {icon}
                <span className="text-sm font-semibold text-ink">{title}</span>
            </div>
            <div className="max-w-[320px]">
                <BracketMatch
                    home={match.home}
                    away={match.away}
                    startTime={match.startTime}
                    status={match.status}
                    onClick={onMatchClick ? () => onMatchClick(match) : undefined}
                    currentUserId={user?.id}
                    currentUsername={user?.username}
                    isAdmin={canManage}
                    isTeamTournament={tournament.isTeamTournament}
                    teamProgress={teamProgressFrom(match)}
                    noEvidence={missingEvidenceFrom(match, tournament.status)}
                />
            </div>
        </div>
    );
}
