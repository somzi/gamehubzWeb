import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AlertCircle,
    BarChart3,
    Ban,
    Calculator,
    CheckCircle2,
    ChevronRight,
    Flag,
    Flame,
    Loader2,
    Shield,
    Trophy,
    Users,
    X,
    Zap,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { StatusModal } from './StatusModal';
import { TEAM_LABELS } from '../../lib/teamConstants';
import { getMatchDetails, getTieBreakStatus, submitTieBreakRepresentative } from '../../lib/teamApi';
import { getErrorMessage } from '../../lib/api';
import { cn } from '../../lib/utils';
import {
    TEAM_MATCH_COLORS as C,
    deriveSubState,
    deriveTeamState,
    isSubMatchDone,
    isVoidedTie as computeVoidedTie,
    normalizeTeamMatchDetails,
    paletteFor,
    resolveWinnerSide,
} from '../../lib/teamMatch';
import type { SubState, TeamState } from '../../lib/teamMatch';
import type {
    SubMatchDto,
    TeamMatchDetailsDto,
    TeamMemberDto,
    TieBreakStatusDto,
} from '../../types/team';

interface TeamMatchDetailModalProps {
    visible: boolean;
    onClose: () => void;
    matchId: string | null;
    tournamentId?: string;
    hubOwnerId?: string;
    canManage?: boolean;
    currentUserId?: string;
    onMatchUpdate?: () => void;
    /**
     * Drill from a single game into its full match page (chat / stream / result) — the same solo
     * MatchDetailsModal a 1v1 tournament uses. The team modal has no chat of its own, so the
     * parent reshapes the sub-match and opens the solo surface; `tab` picks the entry tab.
     */
    onOpenSubMatch?: (sub: SubMatchDto, tab: 'match' | 'chat') => void;
}

/** Pill with state dot. */
function StatusPill({ state, size = 'md' }: { state: TeamState | SubState; size?: 'sm' | 'md' }) {
    useTranslation();
    const p = paletteFor(state);
    const isSm = size === 'sm';
    return (
        <span
            className={cn(
                'inline-flex flex-row items-center gap-1.5 rounded-full border font-semibold uppercase',
                isSm ? 'px-2 py-[3px] text-[8px] tracking-[1.6px]' : 'px-2.5 py-[5px] text-[9px] tracking-[1.6px]',
            )}
            style={{ backgroundColor: p.soft, borderColor: p.ring, color: p.accent }}
        >
            <span
                className="rounded-full shrink-0"
                style={{ width: isSm ? 5 : 6, height: isSm ? 5 : 6, backgroundColor: p.accent }}
            />
            {p.label}
        </span>
    );
}

/**
 * Square avatar that fully fills its frame — the image and the initials are both sized to the
 * frame, which is what keeps initials centered instead of pinned in a corner.
 */
function Avatar({
    url,
    name,
    size,
    ring = false,
    ringColor = C.emeraldRing,
}: {
    url?: string;
    name: string;
    size: number;
    ring?: boolean;
    ringColor?: string;
}) {
    useTranslation();
    const initials = (name || '')
        .split(' ')
        .map(n => n?.[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 2);

    return (
        <span
            className="inline-flex items-center justify-center overflow-hidden shrink-0"
            style={{
                width: size,
                height: size,
                borderRadius: Math.round(size * 0.32),
                border: `${ring ? 2 : 1}px solid ${ring ? ringColor : 'rgba(255,255,255,0.08)'}`,
                backgroundColor: 'rgba(255,255,255,0.04)',
            }}
        >
            {url ? (
                <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
            ) : (
                <span style={{ color: C.text, fontWeight: 800, fontSize: Math.round(size * 0.38) }}>
                    {initials || '?'}
                </span>
            )}
        </span>
    );
}

/** Team crest for the hero card — emerald glow for the winning side, neutral for the rest. */
function TeamCrest({ avatarUrl, teamName, isWinner }: { avatarUrl?: string; teamName?: string; isWinner: boolean }) {
    useTranslation();
    const SIZE = 58;
    return (
        <div className="flex flex-col items-center flex-1 min-w-0">
            <span
                className="inline-flex"
                style={{
                    borderRadius: Math.round(SIZE * 0.32),
                    boxShadow: isWinner ? `0 4px 14px ${C.emerald}59` : '0 4px 7px rgba(0,0,0,0.22)',
                }}
            >
                {avatarUrl ? (
                    <Avatar url={avatarUrl} name={teamName || ''} size={SIZE} ring={isWinner} />
                ) : (
                    <span
                        className="inline-flex items-center justify-center"
                        style={{
                            width: SIZE,
                            height: SIZE,
                            borderRadius: Math.round(SIZE * 0.32),
                            border: `2px solid ${isWinner ? C.emeraldRing : 'rgba(255,255,255,0.08)'}`,
                            backgroundColor: 'rgba(255,255,255,0.03)',
                            color: isWinner ? C.emerald : C.textDim,
                        }}
                    >
                        <Users size={24} />
                    </span>
                )}
            </span>
            <span
                className="mt-2 text-center font-semibold text-xs leading-[14px] tracking-[0.2px] px-1 truncate w-full"
                style={{ color: isWinner ? C.emerald : C.text }}
            >
                {teamName || i18n.t("team:dashboard.unknown")}
            </span>
        </div>
    );
}

/**
 * Web port of gamehubz-mobile/src/components/modals/TeamMatchDetailModal.tsx.
 *
 * A team tie's overview: hero score under the tournament's win condition, the tie-break
 * nomination flow, one row per individual game, and the outcome footer. It owns no result
 * reporting or chat of its own — every game drills out to the shared MatchDetailsModal via
 * `onOpenSubMatch`, exactly as on mobile.
 *
 * Web-specific: the RN `Modal` stack becomes two overlay layers (the picker sits above the modal
 * at a higher z-index), and the `AppState` refresh becomes `visibilitychange`.
 */
export function TeamMatchDetailModal({
    visible,
    onClose,
    matchId,
    hubOwnerId,
    canManage = false,
    currentUserId,
    onMatchUpdate,
    onOpenSubMatch,
}: TeamMatchDetailModalProps) {
    useTranslation();
    const navigate = useNavigate();

    const [data, setData] = useState<TeamMatchDetailsDto | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Tie-break
    const [tieBreakStatus, setTieBreakStatus] = useState<TieBreakStatusDto | null>(null);
    const [showRepPicker, setShowRepPicker] = useState(false);
    const [isSubmittingRep, setIsSubmittingRep] = useState(false);
    /**
     * Nomination is confirmed in a second step rather than firing on the click: the pick that
     * fills the last seat spawns the tie-break match and can no longer be changed. Kept as a
     * swapped-in view INSIDE the picker rather than a third overlay.
     */
    const [pendingRep, setPendingRep] = useState<{ member: TeamMemberDto; teamName: string; side: 'home' | 'away' } | null>(null);
    const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusConfig, setStatusConfig] = useState<{
        type: 'success' | 'error' | 'info';
        title: string;
        message: string;
    }>({ type: 'success', title: '', message: '' });

    const fetchData = useCallback(async () => {
        if (!matchId) return;
        setIsLoading(true);
        setError(null);
        try {
            const normalized = normalizeTeamMatchDetails(await getMatchDetails(matchId));
            setData(normalized);
            if (normalized.tieBreak?.isRequired) {
                setTieBreakStatus(normalized.tieBreak);
            }
        } catch (err: unknown) {
            setError(getErrorMessage(err));
        } finally {
            setIsLoading(false);
        }
    }, [matchId]);

    /**
     * Clear per-match state when switching to a different team match. The modal stays mounted
     * between opens, so without this the previous match's data / tie-break flash on screen while
     * the new fetch is in flight.
     */
    useEffect(() => {
        setData(null);
        setError(null);
        setTieBreakStatus(null);
        setPendingRep(null);
    }, [matchId]);

    useEffect(() => {
        if (visible && matchId) {
            fetchData();
        }
        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
        };
    }, [visible, matchId, fetchData]);

    // Tie-break polling — both seats filled means the 1v1 game now exists, so pull full data once
    // and stop.
    useEffect(() => {
        if (!visible || !data?.teamMatchId || data.status !== 'TieBreakRequired') {
            if (pollRef.current) clearInterval(pollRef.current);
            return;
        }

        const poll = async () => {
            try {
                const status = await getTieBreakStatus(data.teamMatchId);
                setTieBreakStatus(status);
                if (status.homeRepresentative && status.awayRepresentative) {
                    fetchData();
                    if (pollRef.current) clearInterval(pollRef.current);
                }
            } catch {
                // Silently fail polling
            }
        };

        pollRef.current = setInterval(poll, 5000);
        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
        };
    }, [visible, data?.teamMatchId, data?.status, fetchData]);

    // Refresh when the tab becomes visible again (mobile does this on app foreground).
    useEffect(() => {
        if (!visible || !matchId) return;
        const onVisible = () => {
            if (document.visibilityState === 'visible') fetchData();
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, [visible, matchId, fetchData]);

    // Escape closes the picker first, then the modal.
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (showRepPicker) {
                setPendingRep(null);
                setShowRepPicker(false);
            } else {
                onClose();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, showRepPicker, onClose]);

    // ─── Permissions ─────────────────────────────────────────────────────
    // Owner-level privileges: hub owner, hub admin or platform admin (canManage from the v2 endpoint).
    const isHubOwner =
        canManage ||
        (!!currentUserId && !!hubOwnerId && currentUserId.toLowerCase() === hubOwnerId.toLowerCase());

    const isCaptainOfHome = !!data?.homeTeam && !!currentUserId && (
        String(data.homeTeam.captainUserId).toLowerCase() === String(currentUserId).toLowerCase() ||
        !!data.homeTeam.members?.some(m => String(m.userId).toLowerCase() === String(currentUserId).toLowerCase() && m.isCaptain)
    );
    const isCaptainOfAway = !!data?.awayTeam && !!currentUserId && (
        String(data.awayTeam.captainUserId).toLowerCase() === String(currentUserId).toLowerCase() ||
        !!data.awayTeam.members?.some(m => String(m.userId).toLowerCase() === String(currentUserId).toLowerCase() && m.isCaptain)
    );
    const isCaptainOfEitherTeam = isCaptainOfHome || isCaptainOfAway;

    const isTieBreakMatchCreated = data?.subMatches?.some(sm => sm.isTieBreakMatch);

    const hasSubmittedRep = (() => {
        if (!tieBreakStatus) return false;
        if (isCaptainOfHome && tieBreakStatus.homeRepresentative) return true;
        if (isCaptainOfAway && tieBreakStatus.awayRepresentative) return true;
        return false;
    })();

    /**
     * A manager (hub owner / admin) nominates on behalf of BOTH teams — captains often go inactive
     * mid-fixture. Captains still only ever see their own roster.
     */
    const isManagerPicker = isHubOwner && !isCaptainOfEitherTeam;

    const repSections: { side: 'home' | 'away'; teamName: string; members: TeamMemberDto[]; currentRepId?: string }[] = (() => {
        if (!data) return [];

        const home = {
            side: 'home' as const,
            teamName: data.homeTeam?.teamName || TEAM_LABELS.HOME_REPRESENTATIVE,
            members: data.homeTeam?.members || [],
            currentRepId: tieBreakStatus?.homeRepresentative?.userId,
        };
        const away = {
            side: 'away' as const,
            teamName: data.awayTeam?.teamName || TEAM_LABELS.AWAY_REPRESENTATIVE,
            members: data.awayTeam?.members || [],
            currentRepId: tieBreakStatus?.awayRepresentative?.userId,
        };

        if (isManagerPicker) return [home, away];
        if (isCaptainOfHome) return [home];
        if (isCaptainOfAway) return [away];

        // Plain roster member: their own side only (the backend still rejects the submit).
        if (data.homeTeam?.members?.some(m => m.userId.toLowerCase() === currentUserId?.toLowerCase())) return [home];
        if (data.awayTeam?.members?.some(m => m.userId.toLowerCase() === currentUserId?.toLowerCase())) return [away];

        return [];
    })();

    const handleSelectRepresentative = async (member: TeamMemberDto) => {
        if (!data) return;
        setIsSubmittingRep(true);
        try {
            const status = await submitTieBreakRepresentative(data.teamMatchId, member.userId);
            setTieBreakStatus(status);
            // A manager nominates for BOTH sides, so keep the picker open until both seats are
            // filled — otherwise they'd have to reopen it for the second team.
            const bothSeatsFilled = !!(status.homeRepresentative && status.awayRepresentative);
            setPendingRep(null);
            if (!isManagerPicker || bothSeatsFilled) setShowRepPicker(false);
            fetchData();
            onMatchUpdate?.();
        } catch (err: unknown) {
            // Close the picker first so the status modal isn't rendered behind it — that reads as
            // "nothing happened" when a pick is rejected.
            setPendingRep(null);
            setShowRepPicker(false);
            setStatusConfig({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(err) });
            setShowStatusModal(true);
        } finally {
            setIsSubmittingRep(false);
        }
    };

    // ─── Derived state ───────────────────────────────────────────────────
    const teamState: TeamState = deriveTeamState(data, tieBreakStatus);
    const approvalRequired = !!(data?.requireResultApproval ?? data?.RequireResultApproval);

    // Progress over individual games. NoShow (double-walkover) games are terminal too: closed,
    // just worth nothing.
    const totalSubs = data?.subMatches?.length ?? 0;
    const completedSubs = data?.subMatches?.filter(isSubMatchDone).length ?? 0;

    const isVoidedTie = computeVoidedTie(data, tieBreakStatus);

    const homeWins = data?.aggregateScore?.homeTeamWins ?? 0;
    const awayWins = data?.aggregateScore?.awayTeamWins ?? 0;
    const homeTotal = data?.aggregateScore?.homeTeamTotalScore ?? 0;
    const awayTotal = data?.aggregateScore?.awayTeamTotalScore ?? 0;

    // Which metric decides this match — the tournament's TeamWinCondition. null (older payload)
    // keeps the legacy behavior: wins in the hero, aggregate in the strip, heuristic winner chip.
    const winCondition = data?.winCondition ?? null;
    const isAggregateCondition = winCondition === 'AggregateScore';

    const winnerSide = resolveWinnerSide(data, {
        homeWins, awayWins, homeTotal, awayTotal, isAggregateCondition,
        winCondition: typeof winCondition === 'string' ? winCondition : null,
    });

    // Hero shows the deciding metric large; the other lives in the strip below. A voided tie has
    // no meaningful score — "0 : 0" would read like a played result.
    const heroHomeScore = isVoidedTie ? '—' : (isAggregateCondition ? homeTotal : homeWins);
    const heroAwayScore = isVoidedTie ? '—' : (isAggregateCondition ? awayTotal : awayWins);
    const homeIsHeroWinner = winnerSide === 'home';
    const awayIsHeroWinner = winnerSide === 'away';

    const openProfile = (userId?: string) => {
        if (!userId) return;
        onClose();
        navigate(`/player/${userId}`);
    };

    if (!visible) return null;

    const chipClass = 'inline-flex items-center rounded-full border px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[2px]';

    return (
        <>
            <div
                className="fixed inset-0 z-50 flex items-stretch justify-center overflow-y-auto animate-fade-in"
                style={{ backgroundColor: '#0B0D0F' }}
                role="dialog"
                aria-modal="true"
                aria-label={i18n.t("team:matchDetailTitle")}
            >
                {/* Top accent — subtle emerald halo that fades into the surface. */}
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-0 h-[220px]"
                    style={{ background: 'linear-gradient(to bottom, rgba(16,185,129,0.10), transparent)' }}
                />

                <div className="relative w-full max-w-3xl pt-6 pb-12">
                    {/* Header bar */}
                    <div className="flex flex-row items-center justify-between px-5 pb-3.5 mb-1">
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={i18n.t("common:close")}
                            className="w-10 h-10 rounded-full flex items-center justify-center border bg-white/5 hover:bg-white/10 transition-colors"
                            style={{ borderColor: C.border, color: C.textDim }}
                        >
                            <X size={18} />
                        </button>
                        <div className="flex flex-col items-center">
                            <span className="text-[10px] font-semibold uppercase tracking-[3px]" style={{ color: C.textFaint }}>
                                {i18n.t("team:matchModal.eyebrow")}{' '}</span>
                            <span className="text-sm font-semibold tracking-[0.4px] mt-0.5" style={{ color: C.text }}>
                                {i18n.t("team:matchModal.title")}{' '}</span>
                        </div>
                        <span className="w-10" />
                    </div>

                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-24">
                            <Loader2 size={32} className="animate-spin" style={{ color: C.emerald }} />
                            <span className="mt-4 text-[10px] font-extrabold uppercase tracking-[2px]" style={{ color: C.textDim }}>
                                {i18n.t("team:matchModal.loading")}{' '}</span>
                        </div>
                    ) : error || !data ? (
                        <div className="flex flex-col items-center justify-center py-24 px-6">
                            <AlertCircle size={48} style={{ color: C.red }} />
                            <p className="mt-4 text-center font-semibold" style={{ color: C.red }}>
                                {error || i18n.t("team:matchModal.unavailable")}
                            </p>
                            <Button onClick={fetchData} className="mt-6">{i18n.t("common:retry")}</Button>
                        </div>
                    ) : (
                        <>
                            {/* ─── HERO CARD ─────────────────────────────────────── */}
                            <div className="px-4 mb-[18px]">
                                <div
                                    className="relative rounded-2xl overflow-hidden border"
                                    style={{ backgroundColor: C.surfaceRaised, borderColor: C.border, boxShadow: '0 8px 16px rgba(0,0,0,0.35)' }}
                                >
                                    <div
                                        aria-hidden
                                        className="absolute inset-0"
                                        style={{ background: 'linear-gradient(to bottom, rgba(255,255,255,0.04), transparent)' }}
                                    />

                                    {/* Label chips + state pill */}
                                    <div className="relative flex flex-row items-center justify-between gap-2 px-[18px] pt-4">
                                        <div className="flex flex-row items-center gap-1.5 flex-wrap">
                                            <span className={chipClass} style={{ backgroundColor: 'rgba(255,255,255,0.04)', borderColor: C.border, color: C.textFaint }}>
                                                {i18n.t("common:app.bestOf")}{' '}{totalSubs || '—'}
                                            </span>
                                            {winCondition !== null && (
                                                <span className={chipClass} style={{ backgroundColor: 'rgba(255,255,255,0.04)', borderColor: C.border, color: C.textFaint }}>
                                                    {isAggregateCondition ? i18n.t("team:aggregateScoreLabel") : i18n.t("team:matchModal.matchWins")}
                                                </span>
                                            )}
                                        </div>
                                        <StatusPill state={teamState} />
                                    </div>

                                    {/* Teams + score */}
                                    <div className="relative flex flex-row items-start px-4 pt-3.5 pb-4">
                                        <TeamCrest
                                            avatarUrl={data.homeTeam?.avatarUrl}
                                            teamName={data.homeTeam?.teamName}
                                            isWinner={teamState === 'completed' && homeIsHeroWinner}
                                        />

                                        <div className="flex flex-col items-center justify-center px-1 pt-1.5 min-w-[96px]">
                                            <div className="flex flex-row items-baseline">
                                                <span
                                                    className="font-semibold text-[46px] leading-[50px] tracking-[-1.5px]"
                                                    style={{ color: homeIsHeroWinner ? C.emerald : (winnerSide === null ? C.text : 'rgba(255,255,255,0.18)') }}
                                                >
                                                    {heroHomeScore}
                                                </span>
                                                <span className="text-[22px] font-semibold mx-2" style={{ color: 'rgba(255,255,255,0.10)' }}>:</span>
                                                <span
                                                    className="font-semibold text-[46px] leading-[50px] tracking-[-1.5px]"
                                                    style={{ color: awayIsHeroWinner ? C.emerald : (winnerSide === null ? C.text : 'rgba(255,255,255,0.18)') }}
                                                >
                                                    {heroAwayScore}
                                                </span>
                                            </div>
                                        </div>

                                        <TeamCrest
                                            avatarUrl={data.awayTeam?.avatarUrl}
                                            teamName={data.awayTeam?.teamName}
                                            isWinner={teamState === 'completed' && awayIsHeroWinner}
                                        />
                                    </div>

                                    {/* Bottom stat strip — the other metric + progress */}
                                    <div
                                        className="relative flex flex-row items-center justify-between gap-3 px-[18px] py-3 border-t"
                                        style={{ borderTopColor: 'rgba(255,255,255,0.04)', backgroundColor: 'rgba(0,0,0,0.25)' }}
                                    >
                                        <div className="flex flex-row items-center gap-2.5 min-w-0">
                                            <BarChart3 size={11} style={{ color: C.textFaint }} className="shrink-0" />
                                            <span className="text-[9px] font-semibold uppercase tracking-[2px]" style={{ color: C.textFaint }}>
                                                {isAggregateCondition ? i18n.t("team:matchModal.matchWins") : i18n.t("team:matchModal.aggregate")}
                                            </span>
                                            <span className="text-[11px] font-semibold ml-0.5 whitespace-nowrap" style={{ color: C.textDim }}>
                                                {isAggregateCondition ? homeWins : homeTotal}
                                                <span style={{ color: C.textGhost }}>{'  –  '}</span>
                                                {isAggregateCondition ? awayWins : awayTotal}
                                            </span>
                                        </div>
                                        <span className="text-[10px] font-semibold uppercase tracking-[1.5px] shrink-0" style={{ color: C.textFaint }}>
                                            {completedSubs} / {totalSubs} {' '}{i18n.t("common:done")}{' '}</span>
                                    </div>
                                </div>
                            </div>

                            {/* ─── TIE-BREAK ACTION BANNER ───────────────────────── */}
                            {tieBreakStatus?.isRequired && !data.winnerTeamParticipantId && (
                                <div className="px-4 mb-[18px]">
                                    <div
                                        className="relative rounded-[24px] overflow-hidden border"
                                        style={{ backgroundColor: C.surfaceRaised, borderColor: C.amberRing }}
                                    >
                                        <span aria-hidden className="absolute left-0 top-0 bottom-0 w-[3px]" style={{ backgroundColor: C.amber }} />
                                        <span
                                            aria-hidden
                                            className="absolute inset-0"
                                            style={{ background: 'linear-gradient(to bottom, rgba(245,158,11,0.10), transparent)' }}
                                        />

                                        <div className="relative p-[18px] pl-[22px]">
                                            <div className="flex flex-row items-center gap-2.5 mb-3">
                                                <span
                                                    className="w-8 h-8 shrink-0 rounded-xl flex items-center justify-center border"
                                                    style={{ backgroundColor: C.amberSoft, borderColor: C.amberRing, color: C.amber }}
                                                >
                                                    <Zap size={16} />
                                                </span>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-[9px] font-semibold uppercase tracking-[2px] mb-0.5" style={{ color: C.amber }}>
                                                        {i18n.t("team:matchModal.tieBreakRequired")}{' '}</p>
                                                    <p className="text-xs font-extrabold" style={{ color: C.text }}>
                                                        {tieBreakStatus.homeRepresentative && tieBreakStatus.awayRepresentative
                                                            ? TEAM_LABELS.TIE_BREAK_IN_PROGRESS
                                                            : TEAM_LABELS.TIE_BREAK_BANNER}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Reps */}
                                            <div
                                                className="rounded-[14px] px-3 py-2.5 mb-3 border"
                                                style={{ backgroundColor: 'rgba(0,0,0,0.30)', borderColor: 'rgba(255,255,255,0.04)' }}
                                            >
                                                <div className="flex flex-row items-center justify-between gap-3 mb-1.5">
                                                    <span className="text-[10px] font-extrabold tracking-[0.5px]" style={{ color: C.textDim }}>
                                                        {TEAM_LABELS.HOME_REPRESENTATIVE}
                                                    </span>
                                                    <span
                                                        className="text-[11px] font-semibold truncate"
                                                        style={{ color: tieBreakStatus.homeRepresentative ? C.text : C.textFaint }}
                                                    >
                                                        {tieBreakStatus.homeRepresentative?.username || TEAM_LABELS.WAITING_LABEL}
                                                    </span>
                                                </div>
                                                <div className="flex flex-row items-center justify-between gap-3">
                                                    <span className="text-[10px] font-extrabold tracking-[0.5px]" style={{ color: C.textDim }}>
                                                        {TEAM_LABELS.AWAY_REPRESENTATIVE}
                                                    </span>
                                                    <span
                                                        className="text-[11px] font-semibold truncate"
                                                        style={{ color: tieBreakStatus.awayRepresentative ? C.text : C.textFaint }}
                                                    >
                                                        {tieBreakStatus.awayRepresentative?.username || TEAM_LABELS.WAITING_LABEL}
                                                    </span>
                                                </div>
                                            </div>

                                            {(isCaptainOfEitherTeam || isHubOwner) && !isTieBreakMatchCreated && (
                                                <button
                                                    type="button"
                                                    onClick={() => setShowRepPicker(true)}
                                                    disabled={isSubmittingRep}
                                                    className="w-full rounded-[14px] py-2.5 flex items-center justify-center font-semibold text-[10px] uppercase tracking-[1.6px] disabled:opacity-60 transition-opacity hover:opacity-90"
                                                    style={{ backgroundColor: C.amber, color: '#101214' }}
                                                >
                                                    {isSubmittingRep ? (
                                                        <Loader2 size={16} className="animate-spin" />
                                                    ) : (
                                                        isManagerPicker
                                                            ? i18n.t("web:copy.adminName", { name: TEAM_LABELS.SELECT_REPRESENTATIVES })
                                                            : hasSubmittedRep ? i18n.t("team:matchModal.changeRepresentative") : TEAM_LABELS.SELECT_REPRESENTATIVE
                                                    )}
                                                </button>
                                            )}

                                            {isCaptainOfEitherTeam && hasSubmittedRep && (
                                                <p className="text-[10px] font-extrabold text-center mt-2 tracking-[0.5px]" style={{ color: C.amber }}>
                                                    {TEAM_LABELS.WAITING_FOR_OPPONENT}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* ─── SUB-MATCHES ───────────────────────────────────── */}
                            <div className="px-4">
                                <div className="flex flex-row items-center mb-3 px-1">
                                    <span className="text-[10px] font-semibold uppercase tracking-[2.5px]" style={{ color: C.textFaint }}>
                                        {i18n.t("team:matchModal.individualGames")}{' '}</span>
                                    <span
                                        className="ml-2.5 rounded-full border px-2 py-0.5 text-[9px] font-semibold"
                                        style={{ backgroundColor: 'rgba(255,255,255,0.04)', borderColor: C.border, color: C.textDim }}
                                    >
                                        {totalSubs}
                                    </span>
                                </div>

                                {/* Two columns from md — a best-of-5 tie fits on one screen instead of scrolling. */}
                                <div className="grid gap-2.5 md:grid-cols-2">
                                    {data.subMatches.map((sm, idx) => {
                                        const subState = deriveSubState(sm, approvalRequired);
                                        const palette = paletteFor(subState);
                                        const hasScore = sm.homeScore !== null && sm.awayScore !== null;
                                        const homeWinner = !!sm.winnerUserId && sm.winnerUserId === sm.homePlayer?.userId;
                                        const awayWinner = !!sm.winnerUserId && sm.winnerUserId === sm.awayPlayer?.userId;

                                        // A result awaiting approval shows its proposed score (amber) here; reporting,
                                        // approving and editing all happen on the match page (See Details).
                                        const proposed = sm.proposedByUserId ?? sm.ProposedByUserId;
                                        const subPending = sm.status === 'Pending' || sm.status === 0 || sm.status === 1;
                                        const hasProposal = approvalRequired && !!proposed && subPending;
                                        const phs = sm.proposedHomeScore ?? sm.ProposedHomeScore ?? 0;
                                        const pas = sm.proposedAwayScore ?? sm.ProposedAwayScore ?? 0;

                                        return (
                                            <div
                                                key={sm.matchId}
                                                className="relative rounded-[18px] overflow-hidden border"
                                                style={{
                                                    backgroundColor: C.surfaceRaised,
                                                    borderColor: subState === 'completed' ? 'rgba(16,185,129,0.16)' : C.border,
                                                    boxShadow: subState === 'completed'
                                                        ? `0 3px 10px ${C.emerald}24`
                                                        : '0 3px 6px rgba(0,0,0,0.18)',
                                                }}
                                            >
                                                <span
                                                    aria-hidden
                                                    className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-[3px]"
                                                    style={{ backgroundColor: palette.accent, opacity: subState === 'pending' ? 0.5 : 1 }}
                                                />

                                                {/* Summary row — players · score. Opens the full match page. */}
                                                <div
                                                    role={onOpenSubMatch ? 'button' : undefined}
                                                    tabIndex={onOpenSubMatch ? 0 : undefined}
                                                    onClick={() => onOpenSubMatch?.(sm, 'match')}
                                                    onKeyDown={e => {
                                                        if (!onOpenSubMatch) return;
                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                            e.preventDefault();
                                                            onOpenSubMatch(sm, 'match');
                                                        }
                                                    }}
                                                    className={cn(
                                                        'relative flex flex-row items-center py-2.5 pl-3 pr-2.5',
                                                        onOpenSubMatch && 'cursor-pointer hover:bg-white/[0.02] transition-colors',
                                                    )}
                                                >
                                                    {/* Home player */}
                                                    <div className="flex-1 min-w-0 flex flex-row items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={e => { e.stopPropagation(); openProfile(sm.homePlayer?.userId); }}
                                                            aria-label={sm.homePlayer?.username ? i18n.t("web:copy.openNamedProfile", { name: sm.homePlayer.username }) : i18n.t("web:copy.openProfile")}
                                                            className="shrink-0"
                                                        >
                                                            <Avatar url={sm.homePlayer?.avatarUrl} name={sm.homePlayer?.username || '?'} size={24} ring={homeWinner} />
                                                        </button>
                                                        <span
                                                            className="flex-1 min-w-0 truncate text-xs font-extrabold"
                                                            style={{ color: homeWinner ? C.emerald : C.text }}
                                                        >
                                                            {sm.homePlayer?.username || i18n.t("team:dashboard.unknown")}
                                                        </span>
                                                    </div>

                                                    {/* Center — game label + score / state */}
                                                    <div className="w-[60px] shrink-0 flex flex-col items-center px-0.5">
                                                        <span
                                                            className="text-[7.5px] font-semibold uppercase tracking-[1.3px] mb-0.5"
                                                            style={{ color: sm.isTieBreakMatch ? C.amber : C.textFaint }}
                                                        >
                                                            {sm.isTieBreakMatch ? TEAM_LABELS.TIE_BREAK_LABEL : i18n.t("team:matchModal.game", { number: idx + 1 })}
                                                        </span>
                                                        {hasScore ? (
                                                            <span className="flex flex-row items-baseline">
                                                                <span
                                                                    className="text-base font-semibold"
                                                                    style={{ color: (sm.homeScore ?? 0) > (sm.awayScore ?? 0) ? C.emerald : 'rgba(255,255,255,0.30)' }}
                                                                >
                                                                    {sm.homeScore}
                                                                </span>
                                                                <span className="text-[11px] font-semibold mx-[3px]" style={{ color: C.textGhost }}>:</span>
                                                                <span
                                                                    className="text-base font-semibold"
                                                                    style={{ color: (sm.awayScore ?? 0) > (sm.homeScore ?? 0) ? C.emerald : 'rgba(255,255,255,0.30)' }}
                                                                >
                                                                    {sm.awayScore}
                                                                </span>
                                                            </span>
                                                        ) : hasProposal ? (
                                                            <span className="text-sm font-semibold" style={{ color: C.amber }}>{phs} : {pas}</span>
                                                        ) : subState === 'noShow' ? (
                                                            <span className="text-sm font-semibold tracking-[2px]" style={{ color: C.textFaint }}>—</span>
                                                        ) : (
                                                            <span className="text-[10px] font-semibold tracking-[2px]" style={{ color: C.textGhost }}>VS</span>
                                                        )}
                                                    </div>

                                                    {/* Away player */}
                                                    <div className="flex-1 min-w-0 flex flex-row items-center gap-1.5 justify-end">
                                                        <span
                                                            className="flex-1 min-w-0 truncate text-right text-xs font-extrabold"
                                                            style={{ color: awayWinner ? C.emerald : C.text }}
                                                        >
                                                            {sm.awayPlayer?.username || i18n.t("team:dashboard.unknown")}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={e => { e.stopPropagation(); openProfile(sm.awayPlayer?.userId); }}
                                                            aria-label={sm.awayPlayer?.username ? i18n.t("web:copy.openNamedProfile", { name: sm.awayPlayer.username }) : i18n.t("web:copy.openProfile")}
                                                            className="shrink-0"
                                                        >
                                                            <Avatar url={sm.awayPlayer?.avatarUrl} name={sm.awayPlayer?.username || '?'} size={24} ring={awayWinner} />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* See Details — the match page owns result reporting, evidence, chat & stream. */}
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenSubMatch?.(sm, 'match')}
                                                    disabled={!onOpenSubMatch}
                                                    className="relative w-full flex flex-row items-center justify-between gap-2 px-3.5 py-2.5 border-t hover:bg-white/[0.02] transition-colors disabled:hover:bg-transparent"
                                                    style={{ borderTopColor: 'rgba(255,255,255,0.05)' }}
                                                >
                                                    <StatusPill state={subState} size="sm" />
                                                    {onOpenSubMatch && (
                                                        <span className="flex flex-row items-center gap-1.5" style={{ color: C.emerald }}>
                                                            <span className="text-[10px] font-semibold uppercase tracking-[1.4px]">{i18n.t("team:matchModal.seeDetails")}</span>
                                                            <ChevronRight size={14} />
                                                        </span>
                                                    )}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* ─── OUTCOME FOOTER ────────────────────────────────── */}
                            <div className="px-4 mt-2">
                                {isVoidedTie ? (
                                    // Nobody played a single game. Muted slate, deliberately NOT the emerald
                                    // winner card and NOT "Match Draw".
                                    <div
                                        className="rounded-[22px] border px-5 py-[18px] flex flex-row items-center gap-3"
                                        style={{ backgroundColor: C.surfaceRaised, borderColor: 'rgba(100,116,139,0.28)' }}
                                    >
                                        <span
                                            className="w-9 h-9 shrink-0 rounded-[14px] flex items-center justify-center border"
                                            style={{ backgroundColor: 'rgba(100,116,139,0.10)', borderColor: 'rgba(100,116,139,0.28)', color: C.void }}
                                        >
                                            <Ban size={16} />
                                        </span>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[11px] font-semibold uppercase tracking-[1.6px] mb-[3px]" style={{ color: C.textDim }}>
                                                {i18n.t("team:matchModal.voidedTitle")}{' '}</p>
                                            <p className="text-[11px] font-semibold leading-[15px]" style={{ color: C.textFaint }}>
                                                {i18n.t("team:matchModal.voidedBody")}{' '}</p>
                                        </div>
                                    </div>
                                ) : teamState === 'completed' ? (
                                    (() => {
                                        // winnerSide already folds in the backend winner id and the win
                                        // condition — this block only shapes the labels.
                                        const isTie = winnerSide === null;
                                        const winnerIsHome = winnerSide === 'home';

                                        const winningTeamName = isTie
                                            ? i18n.t("team:matchModal.matchDraw")
                                            : (winnerIsHome ? data.homeTeam?.teamName : data.awayTeam?.teamName);
                                        const winningWins = winnerIsHome ? homeWins : awayWins;
                                        const losingWins = winnerIsHome ? awayWins : homeWins;
                                        const winningTotal = winnerIsHome ? homeTotal : awayTotal;
                                        const losingTotal = winnerIsHome ? awayTotal : homeTotal;
                                        // Name the metric that actually decided the match. Under the aggregate
                                        // condition, totals decide unless tied (then wins broke the tie); under
                                        // match wins — wins. Unknown condition keeps the old heuristic.
                                        const decidedByAggregate = isAggregateCondition
                                            ? winningTotal !== losingTotal
                                            : winCondition === null && winningWins === losingWins;
                                        const isBigWin = !decidedByAggregate && Math.abs(winningWins - losingWins) >= 2;
                                        const MetricIcon = isTie || decidedByAggregate ? Calculator : (isBigWin ? Flame : Flag);

                                        return (
                                            <div
                                                className="relative rounded-2xl overflow-hidden border"
                                                style={{ borderColor: C.emeraldRing, backgroundColor: C.surfaceRaised, boxShadow: `0 8px 18px ${C.emerald}40` }}
                                            >
                                                <span
                                                    aria-hidden
                                                    className="absolute inset-0"
                                                    style={{ background: 'linear-gradient(to bottom right, rgba(16,185,129,0.18), rgba(16,185,129,0.04))' }}
                                                />
                                                <div className="relative flex flex-row items-center p-5 gap-4">
                                                    <span
                                                        className="w-16 h-16 shrink-0 rounded-[22px] flex items-center justify-center border"
                                                        style={{
                                                            backgroundColor: 'rgba(16,185,129,0.18)',
                                                            borderColor: C.emeraldRing,
                                                            color: C.emerald,
                                                            boxShadow: `0 4px 12px ${C.emerald}73`,
                                                        }}
                                                    >
                                                        {isTie ? <Shield size={30} /> : <Trophy size={30} />}
                                                    </span>
                                                    <div className="flex-1 min-w-0">
                                                        <p
                                                            className="text-[9px] font-semibold uppercase tracking-[2.2px] mb-1"
                                                            style={{ color: 'rgba(16,185,129,0.7)' }}
                                                        >
                                                            {isTie ? i18n.t("team:matchModal.result") : i18n.t("team:matchModal.matchWinner")}
                                                        </p>
                                                        <p
                                                            className="text-xl font-semibold tracking-[-0.3px] mb-2 truncate"
                                                            style={{ color: C.emerald }}
                                                        >
                                                            {winningTeamName}
                                                        </p>
                                                        <span
                                                            className="inline-flex flex-row items-center gap-1.5 rounded-[10px] border px-2.5 py-1"
                                                            style={{ backgroundColor: 'rgba(16,185,129,0.15)', borderColor: C.emeraldRing, color: C.emerald }}
                                                        >
                                                            <MetricIcon size={11} className="shrink-0" />
                                                            <span className="text-[9px] font-semibold uppercase tracking-[1.4px]">
                                                                {isTie
                                                                    ? i18n.t("team:matchModal.drawWith", { score: isAggregateCondition ? `${winningTotal} – ${losingTotal}` : `${winningWins} – ${losingWins}` })
                                                                    : decidedByAggregate
                                                                        ? i18n.t("web:copy.aggregateWin", { home: winningTotal, away: losingTotal })
                                                                        : `${isBigWin ? i18n.t("web:copy.dominantWin") : i18n.t("team:matchModal.matchWins")} · ${winningWins} – ${losingWins}`}
                                                            </span>
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })()
                                ) : teamState === 'tieBreak' ? (
                                    <div
                                        className="rounded-[22px] border px-5 py-[18px] flex flex-row items-center gap-3"
                                        style={{ backgroundColor: C.surfaceRaised, borderColor: C.amberRing }}
                                    >
                                        <span
                                            className="w-9 h-9 shrink-0 rounded-[14px] flex items-center justify-center border"
                                            style={{ backgroundColor: C.amberSoft, borderColor: C.amberRing, color: C.amber }}
                                        >
                                            <Zap size={16} />
                                        </span>
                                        <span className="flex-1 text-[11px] font-semibold uppercase tracking-[1.6px]" style={{ color: C.amber }}>
                                            {TEAM_LABELS.TIE_BREAK_BANNER}
                                        </span>
                                    </div>
                                ) : null /* Pending — the hero's "X / N DONE" line already says it. */}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Representative picker — one layer above the modal. */}
            {showRepPicker && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-6 animate-fade-in"
                    role="dialog"
                    aria-modal="true"
                    aria-label={TEAM_LABELS.SELECT_REPRESENTATIVE}
                >
                    <button
                        type="button"
                        aria-label={i18n.t("common:close")}
                        className="absolute inset-0 cursor-default"
                        onClick={() => { setPendingRep(null); setShowRepPicker(false); }}
                    />

                    <div
                        className="relative w-full max-w-sm rounded-2xl overflow-hidden border flex flex-col max-h-[85vh] animate-scale-in"
                        style={{ backgroundColor: C.surfaceRaised, borderColor: C.borderStrong }}
                    >
                        {pendingRep ? (() => {
                            // The nomination locks in only once BOTH seats are taken — that submit spawns
                            // the 1v1 match and the endpoint refuses any further change.
                            const otherSeatFilled = pendingRep.side === 'home'
                                ? !!tieBreakStatus?.awayRepresentative
                                : !!tieBreakStatus?.homeRepresentative;

                            return (
                                <>
                                    <div className="p-[22px] border-b" style={{ borderBottomColor: C.border }}>
                                        <p className="text-[9px] font-semibold uppercase tracking-[2px] text-center mb-1" style={{ color: C.amber }}>
                                            {i18n.t("team:tieBreakLabel")}{' '}</p>
                                        <p className="text-base font-semibold text-center" style={{ color: C.text }}>
                                            {TEAM_LABELS.CONFIRM_REPRESENTATIVE}
                                        </p>
                                    </div>

                                    <div className="p-[22px] flex flex-col items-center overflow-y-auto">
                                        <PlayerAvatar src={pendingRep.member.avatarUrl} name={pendingRep.member.username} size="lg" />
                                        <p className="text-lg font-semibold mt-3 text-center" style={{ color: C.text }}>
                                            {pendingRep.member.username}
                                        </p>
                                        <p className="text-xs font-bold mt-1.5 text-center leading-[18px]" style={{ color: C.textDim }}>
                                            {TEAM_LABELS.WILL_PLAY_TIE_BREAK_FOR}
                                        </p>
                                        <p className="text-[13px] font-semibold mt-0.5 text-center line-clamp-2" style={{ color: C.amber }}>
                                            {pendingRep.teamName}
                                        </p>

                                        {otherSeatFilled && (
                                            <div
                                                className="flex flex-row items-center gap-2 rounded-[14px] border px-3 py-2.5 mt-4"
                                                style={{ backgroundColor: C.amberSoft, borderColor: C.amberRing }}
                                            >
                                                <AlertCircle size={14} style={{ color: C.amber }} className="shrink-0" />
                                                <p className="flex-1 text-[11px] font-bold leading-4" style={{ color: C.textDim }}>
                                                    {TEAM_LABELS.TIE_BREAK_LOCK_WARNING}
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-4 pt-0 flex flex-row gap-2.5">
                                        <Button
                                            variant="outline"
                                            onClick={() => setPendingRep(null)}
                                            disabled={isSubmittingRep}
                                            className="flex-1"
                                        >
                                            {TEAM_LABELS.BACK_BUTTON}
                                        </Button>
                                        <Button
                                            onClick={() => handleSelectRepresentative(pendingRep.member)}
                                            disabled={isSubmittingRep}
                                            loading={isSubmittingRep}
                                            className="flex-1"
                                        >
                                            {TEAM_LABELS.CONFIRM_BUTTON}
                                        </Button>
                                    </div>
                                </>
                            );
                        })() : (
                            <>
                                <div className="p-[22px] border-b" style={{ borderBottomColor: C.border }}>
                                    <p className="text-[9px] font-semibold uppercase tracking-[2px] text-center mb-1" style={{ color: C.amber }}>
                                        {i18n.t("team:tieBreakLabel")}{' '}</p>
                                    <p className="text-base font-semibold text-center" style={{ color: C.text }}>
                                        {isManagerPicker ? TEAM_LABELS.SELECT_REPRESENTATIVES : TEAM_LABELS.SELECT_REPRESENTATIVE}
                                    </p>
                                    {isManagerPicker && (
                                        <p className="text-[11px] font-bold text-center mt-1.5" style={{ color: C.textDim }}>
                                            {TEAM_LABELS.MANAGER_PICK_HINT}
                                        </p>
                                    )}
                                </div>

                                <div className="flex-1 overflow-y-auto">
                                    {repSections.map(section => (
                                        <div key={section.side}>
                                            {/* Team header — labels whose roster is being picked from. */}
                                            <div
                                                className="flex flex-row items-center gap-2 px-[18px] py-2.5 border-b"
                                                style={{ backgroundColor: 'rgba(255,255,255,0.03)', borderBottomColor: C.border }}
                                            >
                                                <span
                                                    className="flex-1 min-w-0 truncate text-[9px] font-semibold uppercase tracking-[1.6px]"
                                                    style={{ color: C.textDim }}
                                                >
                                                    {section.teamName}
                                                </span>
                                                <span
                                                    className="text-[9px] font-semibold tracking-[1px] shrink-0"
                                                    style={{ color: section.currentRepId ? C.emerald : C.textFaint }}
                                                >
                                                    {section.side === 'home' ? i18n.t("common:nav.home") : i18n.t("match:details.awaySide")}
                                                </span>
                                            </div>

                                            {section.members.map(member => {
                                                const isCurrentRep = !!section.currentRepId
                                                    && section.currentRepId.toLowerCase() === member.userId.toLowerCase();
                                                return (
                                                    <button
                                                        key={`${section.side}-${member.userId}`}
                                                        type="button"
                                                        onClick={() => setPendingRep({ member, teamName: section.teamName, side: section.side })}
                                                        disabled={isSubmittingRep}
                                                        className="w-full flex flex-row items-center gap-3 px-[18px] py-3.5 border-b text-left hover:bg-white/[0.03] transition-colors disabled:opacity-60"
                                                        style={{
                                                            borderBottomColor: C.border,
                                                            backgroundColor: isCurrentRep ? C.emeraldSoft : 'transparent',
                                                        }}
                                                    >
                                                        <PlayerAvatar src={member.avatarUrl} name={member.username} size="md" />
                                                        <span className="flex-1 min-w-0 flex flex-row items-center gap-2">
                                                            <span className="truncate text-sm font-extrabold" style={{ color: C.text }}>
                                                                {member.username}
                                                            </span>
                                                            {member.isReserve && (
                                                                <span
                                                                    className="shrink-0 rounded-full border px-1.5 py-px text-[8px] font-semibold tracking-[0.6px]"
                                                                    style={{
                                                                        backgroundColor: 'rgba(129,140,248,0.14)',
                                                                        borderColor: 'rgba(129,140,248,0.28)',
                                                                        color: '#A5B4FC',
                                                                    }}
                                                                >
                                                                    {i18n.t("team:dashboard.reserve")}{' '}</span>
                                                            )}
                                                        </span>
                                                        {member.isCaptain && <Shield size={14} style={{ color: C.amber }} className="shrink-0" />}
                                                        {isSubmittingRep ? (
                                                            <Loader2 size={18} className="animate-spin shrink-0" style={{ color: C.emerald }} />
                                                        ) : isCurrentRep ? (
                                                            <CheckCircle2 size={18} style={{ color: C.emerald }} className="shrink-0" />
                                                        ) : (
                                                            <ChevronRight size={18} style={{ color: C.textGhost }} className="shrink-0" />
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ))}
                                    {repSections.length === 0 && (
                                        <p className="px-[18px] py-8 text-center text-xs font-semibold" style={{ color: C.textFaint }}>
                                            {i18n.t("web:copy.noRoster")}{' '}</p>
                                    )}
                                </div>

                                <div className="p-4">
                                    <Button variant="outline" onClick={() => setShowRepPicker(false)} className="w-full">
                                        {TEAM_LABELS.CANCEL_BUTTON}
                                    </Button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            <StatusModal
                visible={showStatusModal}
                type={statusConfig.type}
                title={statusConfig.title}
                message={statusConfig.message}
                onClose={() => setShowStatusModal(false)}
            />
        </>
    );
}
