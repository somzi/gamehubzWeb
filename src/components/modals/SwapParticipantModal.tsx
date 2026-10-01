import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, ArrowLeftRight, Check, CheckCircle2, Info, Loader2, Lock, Search, UserRoundMinus, X } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { ConfirmationModal } from './ConfirmationModal';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../../lib/api';
import { HubRole } from '../../types/hub';
import { COLORS } from '../../lib/theme';
import { withAlpha } from '../../lib/utils';

export interface SwapEligibility {
    tournamentId: string;
    userId: string;
    username: string;
    avatarUrl?: string | null;
    format: number;
    canSwap: boolean;
    blockReason?: string | null;
    playedMatches: number;
    totalMatches: number;
    playedPercent: number;
    /** null on knockout / Swiss, where a single played match already blocks the swap. */
    maxPlayedPercent?: number | null;
    allowsPartiallyPlayed: boolean;
}

export interface SwapCandidate {
    userId: string;
    username: string;
    avatarUrl?: string | null;
    hubRole: HubRole;
}

interface SwapParticipantModalProps {
    visible: boolean;
    onClose: () => void;
    tournamentId: string;
    /** The participant being replaced — used for the header before eligibility lands. */
    outgoing: { userId: string; username: string; avatarUrl?: string | null } | null;
    /** Fires after the swap succeeded, with the replacement's name for the toast. */
    onSwapped: (incomingUsername: string) => void;
}

const ROLE_LABELS: Record<number, string> = {
    [HubRole.HubOwner]: 'Owner',
    [HubRole.HubAdmin]: 'Admin',
    [HubRole.HubExclusive]: 'Exclusive',
    [HubRole.HubMember]: 'Member',
};

const ROLE_ACCENTS: Record<number, string> = {
    [HubRole.HubOwner]: COLORS.warning,
    [HubRole.HubAdmin]: COLORS.info,
    [HubRole.HubExclusive]: COLORS.highlight,
    [HubRole.HubMember]: COLORS.slate400,
};

/**
 * Manager-only "hand this spot to someone else" sheet. Web port of
 * gamehubz-mobile/src/components/modals/SwapParticipantModal.tsx.
 *
 * Two screens in one sheet: pick a replacement from the hub's members, then confirm what carries
 * over. The eligibility verdict is never computed here — the rule depends on the format and on a
 * server-side threshold, so the backend decides and this only renders the numbers behind it. When
 * the swap is blocked the picker is not shown at all, so the organizer can't build a selection that
 * the confirm call would then reject.
 */
export function SwapParticipantModal({
    visible,
    onClose,
    tournamentId,
    outgoing,
    onSwapped,
}: SwapParticipantModalProps) {
    useTranslation();
    const [eligibility, setEligibility] = useState<SwapEligibility | null>(null);
    const [loadingEligibility, setLoadingEligibility] = useState(false);
    const [eligibilityError, setEligibilityError] = useState<string | null>(null);

    const [search, setSearch] = useState('');
    const [candidates, setCandidates] = useState<SwapCandidate[]>([]);
    const [loadingCandidates, setLoadingCandidates] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [page, setPage] = useState(0);

    const [selected, setSelected] = useState<SwapCandidate | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    // Handing over a spot transfers a real record, so the CTA asks first rather than firing on click.
    const [confirming, setConfirming] = useState(false);

    // Guards every async result against a stale render: the sheet can be closed, or the search term
    // retyped, while a request is still in flight.
    const requestRef = useRef(0);

    const resetState = useCallback(() => {
        setEligibility(null);
        setEligibilityError(null);
        setSearch('');
        setCandidates([]);
        setHasMore(false);
        setPage(0);
        setSelected(null);
        setSubmitError(null);
        setSubmitting(false);
        setConfirming(false);
    }, []);

    const loadCandidates = useCallback(
        async (term: string, pageNumber: number) => {
            const token = ++requestRef.current;
            if (pageNumber === 0) setLoadingCandidates(true);
            else setLoadingMore(true);

            try {
                const response = await authenticatedFetch(
                    ENDPOINTS.PARTICIPANT_SWAP_CANDIDATES(tournamentId, term, pageNumber),
                );
                if (!response.ok) throw new Error(await response.text().catch(() => i18n.t("tournament:swap.loadMembersFailed")));

                const data = await response.json();
                const list: SwapCandidate[] = data?.result ?? data ?? [];
                if (token !== requestRef.current) return;

                setCandidates(prev => (pageNumber === 0 ? list : [...prev, ...list]));
                // A short page means the server ran out of members for this term.
                setHasMore(list.length >= 20);
                setPage(pageNumber);
            } catch {
                if (token === requestRef.current && pageNumber === 0) setCandidates([]);
            } finally {
                if (token === requestRef.current) {
                    setLoadingCandidates(false);
                    setLoadingMore(false);
                }
            }
        },
        [tournamentId],
    );

    // Open: read the verdict first, and only go looking for replacements when a swap is actually
    // possible — a blocked participant never needs a member list.
    useEffect(() => {
        if (!visible || !outgoing?.userId) return;

        let cancelled = false;
        resetState();
        setLoadingEligibility(true);

        (async () => {
            try {
                const response = await authenticatedFetch(
                    ENDPOINTS.PARTICIPANT_SWAP_ELIGIBILITY(tournamentId, outgoing.userId),
                );
                if (!response.ok) throw new Error(await response.text().catch(() => i18n.t("tournament:swap.checkEligibilityFailed")));

                const data = await response.json();
                const result: SwapEligibility = data?.result ?? data;
                if (cancelled) return;

                setEligibility(result);
                if (result?.canSwap) loadCandidates('', 0);
            } catch (err: any) {
                if (!cancelled) setEligibilityError(getErrorMessage(err));
            } finally {
                if (!cancelled) setLoadingEligibility(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [visible, outgoing?.userId, tournamentId, resetState, loadCandidates]);

    // Debounced search so typing doesn't fire a request per keystroke.
    useEffect(() => {
        if (!visible || !eligibility?.canSwap) return;

        const timer = setTimeout(() => loadCandidates(search.trim(), 0), 350);
        return () => clearTimeout(timer);
    }, [search, visible, eligibility?.canSwap, loadCandidates]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !submitting && !confirming) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, submitting, confirming, onClose]);

    const handleConfirm = async () => {
        if (!outgoing?.userId || !selected || submitting) return;

        // The confirmation stays up with a spinner until the call lands; the catch below drops back
        // to the picker so the failure is readable next to the selection that caused it.
        setSubmitting(true);
        setSubmitError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.SWAP_PARTICIPANT(tournamentId), {
                method: 'POST',
                body: JSON.stringify({
                    outgoingUserId: outgoing.userId,
                    incomingUserId: selected.userId,
                }),
            });

            if (!response.ok) throw new Error(await response.text().catch(() => i18n.t("tournament:swap.swapFailed")));

            const name = selected.username;
            onClose();
            onSwapped(name);
        } catch (err: any) {
            setSubmitError(getErrorMessage(err));
            setConfirming(false);
        } finally {
            setSubmitting(false);
        }
    };

    const meter = useMemo(() => {
        if (!eligibility) return null;

        const { playedMatches, totalMatches, playedPercent, maxPlayedPercent, allowsPartiallyPlayed } = eligibility;
        const limit = allowsPartiallyPlayed ? maxPlayedPercent ?? null : 0;
        const fill = Math.max(playedPercent > 0 ? 4 : 0, Math.min(100, playedPercent));

        return { playedMatches, totalMatches, playedPercent, limit, fill, allowsPartiallyPlayed };
    }, [eligibility]);

    if (!visible) return null;

    const blocked = !!eligibility && !eligibility.canSwap;
    const accent = blocked ? COLORS.destructive : COLORS.primary;

    return (
        <>
            <div
                className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 animate-fade-in"
                role="dialog"
                aria-modal="true"
                aria-label={i18n.t("tournament:swap.replacePlayer")}
            >
                <button
                    type="button"
                    aria-label={i18n.t("common:close")}
                    className="absolute inset-0 cursor-default"
                    onClick={submitting ? undefined : onClose}
                />

                <div
                    className="relative bg-card w-full sm:max-w-lg max-h-[92vh] rounded-t-[32px] sm:rounded-2xl border-t border-x sm:border border-white/[0.07] overflow-hidden flex flex-col animate-slide-up"
                >
                    {/* Grab handle — phone sheet affordance only. */}
                    <div className="flex justify-center pt-3 pb-3 sm:hidden">
                        <span aria-hidden className="w-10 h-1 rounded-full bg-white/15" />
                    </div>

                    {/* ── Header ─────────────────────────────────────────────────────── */}
                    <div className="px-5 pb-4 pt-4 sm:pt-5 flex flex-row items-center gap-3 border-b border-white/[0.05] shrink-0">
                        <span
                            className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center"
                            style={{ backgroundColor: withAlpha(accent, 0.12), border: `1px solid ${withAlpha(accent, 0.22)}`, color: accent }}
                        >
                            <ArrowLeftRight size={21} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <h2 className="text-white text-lg font-semibold truncate">{i18n.t("tournament:swap.replacePlayer")}</h2>
                            <p className="text-slate-500 text-[11px] mt-0.5 line-clamp-2">
                                {i18n.t("tournament:swap.replaceHint")}{' '}</p>
                        </div>
                        <button
                            type="button"
                            onClick={submitting ? undefined : onClose}
                            aria-label={i18n.t("common:close")}
                            className="w-9 h-9 shrink-0 rounded-full bg-white/[0.05] flex items-center justify-center text-slate-400 hover:text-foreground transition-colors"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto pb-2">
                        {/* ── Outgoing player + verdict ───────────────────────────────── */}
                        <div className="px-5 pt-4">
                            <p className="text-[10px] font-semibold uppercase tracking-[1.6px] text-slate-500 mb-2.5">{i18n.t("tournament:swap.leaving")}</p>

                            <div
                                className="relative rounded-2xl overflow-hidden"
                                style={{ backgroundColor: 'rgba(255,255,255,0.025)', border: `1px solid ${withAlpha(accent, 0.18)}` }}
                            >
                                <span
                                    aria-hidden
                                    className="absolute inset-0 pointer-events-none"
                                    style={{ background: `linear-gradient(to bottom right, ${withAlpha(accent, 0.09)}, transparent)` }}
                                />

                                <div className="relative flex flex-row items-center p-4 gap-3">
                                    <span
                                        className="rounded-full p-0.5 shrink-0"
                                        style={{ border: `1.5px solid ${withAlpha(accent, 0.4)}` }}
                                    >
                                        <PlayerAvatar
                                            src={eligibility?.avatarUrl ?? outgoing?.avatarUrl ?? undefined}
                                            name={eligibility?.username || outgoing?.username || i18n.t("common:player")}
                                            size="md"
                                        />
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-white font-semibold text-[15px] truncate">
                                            {eligibility?.username || outgoing?.username || i18n.t("common:player")}
                                        </p>
                                        {loadingEligibility ? (
                                            <p className="text-slate-500 text-[11px] mt-1">{i18n.t("web:copy.checkingEligibility")}</p>
                                        ) : meter ? (
                                            <p className="text-slate-400 text-[11px] mt-1">
                                                {i18n.t('tournament:swap.meterPlayed', { played: meter.playedMatches, count: meter.totalMatches })}
                                            </p>
                                        ) : null}
                                    </div>

                                    {loadingEligibility ? (
                                        <Loader2 size={18} className="animate-spin text-slate-400 shrink-0" />
                                    ) : eligibility ? (
                                        <span
                                            className="shrink-0 px-2.5 py-1 rounded-full flex flex-row items-center gap-1"
                                            style={{ backgroundColor: withAlpha(accent, 0.12), border: `1px solid ${withAlpha(accent, 0.27)}`, color: accent }}
                                        >
                                            {blocked ? <Lock size={11} /> : <CheckCircle2 size={11} />}
                                            <span className="text-[9px] font-semibold tracking-[0.7px]">
                                                {blocked ? i18n.t("tournament:swap.eligibleLocked") : i18n.t("tournament:swap.eligibleAllowed")}
                                            </span>
                                        </span>
                                    ) : null}
                                </div>

                                {/* Progress meter — only meaningful once there are fixtures to play. */}
                                {meter && meter.totalMatches > 0 && (
                                    <div className="relative px-4 pb-4">
                                        <div className="h-1.5 rounded-full overflow-hidden bg-white/[0.07]">
                                            <div
                                                className="h-full rounded-full"
                                                style={{ width: `${meter.fill}%`, backgroundColor: accent }}
                                            />
                                        </div>
                                        <div className="flex flex-row items-center justify-between mt-2">
                                            <span className="text-[10px] font-bold" style={{ color: accent }}>
                                                {meter.playedPercent}{i18n.t("web:copy.percentPlayed")}{' '}</span>
                                            <span className="text-[10px] font-bold text-slate-500">
                                                {meter.allowsPartiallyPlayed && meter.limit !== null
                                                    ? i18n.t("tournament:swap.limitPercent", { limit: meter.limit })
                                                    : i18n.t("tournament:swap.mustBeUnplayed")}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Why it's blocked, in the backend's own words. */}
                            {(eligibilityError || (blocked && eligibility?.blockReason)) && (
                                <div className="flex flex-row items-start gap-2.5 mt-3 p-3.5 rounded-2xl bg-red-500/[0.08] border border-red-500/20">
                                    <Info size={16} className="text-destructive shrink-0 mt-0.5" />
                                    <p className="flex-1 text-[12px] leading-[17px] text-red-200">
                                        {eligibilityError || eligibility?.blockReason}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* ── Replacement picker ──────────────────────────────────────── */}
                        {eligibility?.canSwap && (
                            <div className="px-5 pt-5">
                                <div className="flex flex-row items-center justify-between mb-2.5">
                                    <p className="text-[10px] font-semibold uppercase tracking-[1.6px] text-slate-500">{i18n.t("tournament:swap.comingIn")}</p>
                                    {selected && (
                                        <button
                                            type="button"
                                            onClick={() => setSelected(null)}
                                            className="text-[11px] font-bold text-slate-400 hover:text-foreground transition-colors"
                                        >
                                            {i18n.t("tournament:swap.clear")}{' '}</button>
                                    )}
                                </div>

                                {/* Search */}
                                <div className="flex flex-row items-center gap-2.5 h-12 px-3.5 rounded-2xl mb-3 bg-white/[0.04] border border-white/[0.08]">
                                    <Search size={17} className="text-slate-500 shrink-0" />
                                    <input
                                        value={search}
                                        onChange={e => setSearch(e.target.value)}
                                        placeholder={i18n.t("tournament:swap.searchHubMembers")}
                                        autoComplete="off"
                                        className="flex-1 min-w-0 bg-transparent text-[14px] text-white outline-none placeholder:text-slate-500"
                                    />
                                    {search.length > 0 && (
                                        <button type="button" onClick={() => setSearch('')} aria-label={i18n.t("web:copy.clearSearch")} className="text-slate-600 hover:text-slate-400">
                                            <X size={17} />
                                        </button>
                                    )}
                                </div>

                                {loadingCandidates ? (
                                    <div className="py-10 flex items-center justify-center">
                                        <Loader2 size={20} className="animate-spin text-primary" />
                                    </div>
                                ) : candidates.length === 0 ? (
                                    <div className="flex flex-col items-center py-9 px-6 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                                        <UserRoundMinus size={34} className="text-slate-600" />
                                        <p className="text-slate-400 text-[13px] font-bold mt-3 text-center">
                                            {search.trim() ? i18n.t("tournament:swap.noMemberMatches") : i18n.t("tournament:swap.noMembersLeft")}
                                        </p>
                                        <p className="text-slate-600 text-[11px] mt-1.5 text-center leading-4">
                                            Everyone already in this tournament is hidden from the list.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-2">
                                        {candidates.map(candidate => {
                                            const isSelected = selected?.userId === candidate.userId;
                                            const roleAccent = ROLE_ACCENTS[candidate.hubRole] ?? COLORS.slate400;

                                            return (
                                                <button
                                                    key={candidate.userId}
                                                    type="button"
                                                    onClick={() => setSelected(isSelected ? null : candidate)}
                                                    className="flex flex-row items-center gap-3 p-3 rounded-2xl text-left transition-transform active:scale-[0.98]"
                                                    style={{
                                                        backgroundColor: isSelected ? 'rgba(16,185,129,0.10)' : 'rgba(255,255,255,0.025)',
                                                        border: `1px solid ${isSelected ? 'rgba(16,185,129,0.40)' : 'rgba(255,255,255,0.06)'}`,
                                                    }}
                                                >
                                                    <PlayerAvatar src={candidate.avatarUrl ?? undefined} name={candidate.username} size="sm" />
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-white font-bold text-[14px] truncate">{candidate.username}</p>
                                                        <p
                                                            className="text-[10px] font-semibold uppercase tracking-wider mt-0.5"
                                                            style={{ color: roleAccent }}
                                                        >
                                                            {ROLE_LABELS[candidate.hubRole] ?? i18n.t("hub:role.member")}
                                                        </p>
                                                    </div>
                                                    <span
                                                        className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center"
                                                        style={{
                                                            backgroundColor: isSelected ? COLORS.primary : 'rgba(255,255,255,0.05)',
                                                            border: `1px solid ${isSelected ? COLORS.primary : 'rgba(255,255,255,0.12)'}`,
                                                            color: COLORS.primaryForeground,
                                                        }}
                                                    >
                                                        {isSelected && <Check size={14} />}
                                                    </span>
                                                </button>
                                            );
                                        })}

                                        {hasMore && (
                                            <button
                                                type="button"
                                                onClick={() => loadCandidates(search.trim(), page + 1)}
                                                disabled={loadingMore}
                                                className="h-11 rounded-2xl flex items-center justify-center mt-1 bg-white/[0.035] border border-white/[0.07] disabled:opacity-60"
                                            >
                                                {loadingMore ? (
                                                    <Loader2 size={18} className="animate-spin text-slate-400" />
                                                ) : (
                                                    <span className="text-slate-300 font-bold text-[12px]">{i18n.t("tournament:swap.loadMore")}</span>
                                                )}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* ── Confirm bar ─────────────────────────────────────────────────── */}
                    {eligibility?.canSwap && (
                        <div className="px-5 pt-3 pb-4 border-t border-white/[0.05] shrink-0">
                            {/* Live "A → B" preview so the direction of the swap is never ambiguous. */}
                            {selected && (
                                <div className="flex flex-row items-center justify-center gap-2.5 mb-3 min-w-0">
                                    <span className="text-slate-400 text-[12px] font-bold truncate">
                                        {eligibility.username || outgoing?.username}
                                    </span>
                                    <ArrowRight size={14} className="text-primary shrink-0" />
                                    <span className="text-white text-[12px] font-semibold truncate">{selected.username}</span>
                                </div>
                            )}

                            {selected && eligibility.playedMatches > 0 && (
                                <p className="text-slate-500 text-[11px] text-center mb-3 leading-4">
                                    {i18n.t('tournament:swap.inheritsSummary', { name: selected.username, count: eligibility.playedMatches })}
                                </p>
                            )}

                            {submitError && (
                                <div className="flex flex-row items-start gap-2 p-3 rounded-2xl mb-3 bg-red-500/[0.08] border border-red-500/20">
                                    <AlertCircle size={15} className="text-destructive shrink-0 mt-0.5" />
                                    <p className="flex-1 text-[12px] leading-[17px] text-red-200">{submitError}</p>
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={() => selected && setConfirming(true)}
                                disabled={!selected || submitting}
                                className="w-full h-14 rounded-2xl flex flex-row items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:active:scale-100"
                                style={{
                                    backgroundColor: !selected || submitting ? 'rgba(255,255,255,0.05)' : COLORS.primary,
                                    border: `1px solid ${!selected || submitting ? 'rgba(255,255,255,0.08)' : COLORS.primary}`,
                                    color: selected && !submitting ? COLORS.primaryForeground : '#64748B',
                                }}
                            >
                                {submitting ? (
                                    <Loader2 size={20} className="animate-spin" />
                                ) : (
                                    <>
                                        <ArrowLeftRight size={18} />
                                        <span className="font-semibold text-[15px] truncate">
                                            {selected ? i18n.t("tournament:swap.swapIn", { name: selected.username }) : i18n.t("tournament:swap.pickReplacement")}
                                        </span>
                                    </>
                                )}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Sits above the sheet so cancelling returns to the picker with the selection intact. */}
            <ConfirmationModal
                visible={confirming && !!selected}
                onClose={() => setConfirming(false)}
                onConfirm={handleConfirm}
                title={i18n.t("tournament:swap.confirmTitle")}
                message={selected
                    ? `${selected.username} takes over ${eligibility?.username || outgoing?.username || i18n.t("tournament:details.thisPlayer")}'s spot in the tournament.`
                    + (eligibility && eligibility.playedMatches > 0
                        ? i18n.t('tournament:swap.inheritMatches', { count: eligibility.playedMatches })
                        : i18n.t("tournament:swap.takeSeedOnly"))
                    + `\n\n${eligibility?.username || i18n.t("tournament:swap.theOutgoingPlayer")} is removed from this tournament.`
                    : ''}
                confirmText={i18n.t("tournament:swap.swapThePlayer")}
                isDestructive={false}
                isLoading={submitting}
                stacked
            />
        </>
    );
}
