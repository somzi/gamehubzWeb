import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useState } from 'react';
import { AlertCircle, ArrowDown, ArrowRight, Loader2, Repeat, Users, X } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { ConfirmationModal } from './ConfirmationModal';
import { COLORS } from '../../lib/theme';

export interface LineupPlayer {
    userId: string;
    username: string;
    avatarUrl?: string | null;
    isCaptain?: boolean;
}

interface LineupSwapModalProps {
    visible: boolean;
    onClose: () => void;
    /** The bench player being brought in. Null closes the sheet. */
    reserve: LineupPlayer | null;
    /** The current lineup — one of these has to come out. */
    starters: LineupPlayer[];
    busy?: boolean;
    error?: string | null;
    onConfirm: (starterUserId: string) => void;
}

/**
 * Web port of gamehubz-mobile/src/components/modals/LineupSwapModal.tsx — the captain's
 * substitution sheet: pick which player in the lineup the bench player replaces.
 *
 * The captain chooses *who* comes out, never *which game* the sub walks into — the replacement
 * inherits the outgoing player's exact fixture. That's deliberate: match-ups are drawn at random
 * when the games are created, so letting a captain place a sub into a chosen slot after seeing the
 * draw would turn substitutions into hand-picked match-ups.
 *
 * Like ActionSheetModal, it is a bottom sheet on phone widths and a centred dialog from `sm` up.
 */
export function LineupSwapModal({
    visible,
    onClose,
    reserve,
    starters,
    busy,
    error,
    onConfirm,
}: LineupSwapModalProps) {
    useTranslation();
    const [selectedId, setSelectedId] = useState<string | null>(null);
    // Set once the captain hits the CTA — a lineup change reassigns real fixtures, so it never
    // fires straight off a click. Cancelling drops back to this sheet with the pick intact.
    const [confirming, setConfirming] = useState(false);

    // Fresh selection each time the sheet opens (or switches to another bench player).
    useEffect(() => {
        if (visible) {
            setSelectedId(null);
            setConfirming(false);
        }
    }, [visible, reserve?.userId]);

    // A failed swap comes back with the sheet open, so drop out of the confirm step to show it.
    useEffect(() => {
        if (error) setConfirming(false);
    }, [error]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !busy) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, busy, onClose]);

    if (!visible) return null;

    const selected = starters.find(s => s.userId === selectedId) ?? null;
    const accent = COLORS.team;

    return (
        <>
            <div
                className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70 sm:p-6 animate-fade-in"
                role="dialog"
                aria-modal="true"
                aria-label={i18n.t("team:lineupSwap.title")}
            >
                <button
                    type="button"
                    aria-label={i18n.t("common:close")}
                    className="absolute inset-0 cursor-default"
                    onClick={busy ? undefined : onClose}
                />

                <div className="relative w-full sm:max-w-md max-h-[88vh] flex flex-col bg-card rounded-t-[32px] sm:rounded-2xl border-t sm:border border-white/[0.07] overflow-hidden animate-scale-in">
                    <span aria-hidden className="sm:hidden block mx-auto w-10 h-1 rounded-full bg-white/15 mt-3 mb-3" />

                    {/* ── Header ─────────────────────────────────────────────────────────── */}
                    <div className="px-5 py-4 flex flex-row items-center gap-3 border-b border-white/[0.05] shrink-0">
                        <span
                            className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center"
                            style={{ backgroundColor: `${accent}1F`, border: `1px solid ${accent}38`, color: accent }}
                        >
                            <Repeat size={20} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <p className="text-white text-lg font-semibold truncate">{i18n.t("team:lineupSwap.title")}</p>
                            <p className="text-slate-500 text-[11px] mt-0.5 line-clamp-2">
                                {i18n.t("team:lineupSwap.subtitle")}{' '}</p>
                        </div>
                        <button
                            type="button"
                            onClick={busy ? undefined : onClose}
                            aria-label={i18n.t("common:close")}
                            className="w-9 h-9 shrink-0 rounded-full bg-white/[0.05] flex items-center justify-center text-slate-400"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto">
                        {/* ── Coming in ──────────────────────────────────────────────────── */}
                        {reserve && (
                            <div className="px-5 pt-4">
                                <p className="text-[10px] font-semibold uppercase tracking-[1.6px] text-slate-500 mb-2.5">
                                    {i18n.t("team:lineupSwap.comingIn")}{' '}</p>
                                <div
                                    className="relative rounded-2xl overflow-hidden"
                                    style={{ backgroundColor: 'rgba(255,255,255,0.025)', border: `1px solid ${accent}2E` }}
                                >
                                    <span
                                        aria-hidden
                                        className="absolute inset-0"
                                        style={{ background: `linear-gradient(to bottom right, ${accent}16, transparent 90%)` }}
                                    />
                                    <div className="relative flex flex-row items-center p-4 gap-3">
                                        <span
                                            className="rounded-full p-0.5 shrink-0"
                                            style={{ border: `1.5px solid ${accent}66` }}
                                        >
                                            <PlayerAvatar src={reserve.avatarUrl ?? undefined} name={reserve.username} size="md" className="border-0" />
                                        </span>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-white font-semibold text-[15px] truncate">{reserve.username}</p>
                                            <p className="text-[10px] font-semibold uppercase tracking-wider mt-1" style={{ color: accent }}>
                                                {i18n.t("team:lineupSwap.fromTheBench")}{' '}</p>
                                        </div>
                                        <ArrowRight size={18} style={{ color: accent }} className="shrink-0" />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── Going out ──────────────────────────────────────────────────── */}
                        <div className="px-5 pt-5 pb-3">
                            <p className="text-[10px] font-semibold uppercase tracking-[1.6px] text-slate-500 mb-2.5">
                                {i18n.t("team:lineupSwap.goingOut")}{' '}</p>

                            {starters.length === 0 ? (
                                <div
                                    className="flex flex-col items-center py-8 px-6 rounded-2xl text-[#475569]"
                                    style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
                                >
                                    <Users size={32} />
                                    <p className="text-slate-400 text-[13px] font-bold mt-3 text-center">
                                        {i18n.t("team:lineupSwap.noOneInLineup")}{' '}</p>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-2">
                                    {starters.map(starter => {
                                        const isSelected = selectedId === starter.userId;
                                        return (
                                            <button
                                                key={starter.userId}
                                                type="button"
                                                onClick={() => setSelectedId(isSelected ? null : starter.userId)}
                                                className="w-full flex flex-row items-center gap-3 p-3 rounded-2xl text-left transition-transform active:scale-[0.99]"
                                                style={{
                                                    backgroundColor: isSelected ? 'rgba(239,68,68,0.10)' : 'rgba(255,255,255,0.025)',
                                                    border: `1px solid ${isSelected ? 'rgba(239,68,68,0.40)' : 'rgba(255,255,255,0.06)'}`,
                                                }}
                                            >
                                                <PlayerAvatar src={starter.avatarUrl ?? undefined} name={starter.username} size="sm" />
                                                <span className="flex-1 min-w-0">
                                                    <span className="block text-white font-bold text-[14px] truncate">{starter.username}</span>
                                                    <span
                                                        className="block text-[10px] font-semibold uppercase tracking-wider mt-0.5"
                                                        style={{ color: starter.isCaptain ? COLORS.warning : COLORS.slate500 }}
                                                    >
                                                        {starter.isCaptain ? i18n.t("team:captainBadge") : i18n.t("team:dashboard.inTheLineup")}
                                                    </span>
                                                </span>
                                                <span
                                                    className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-white"
                                                    style={{
                                                        backgroundColor: isSelected ? COLORS.destructive : 'rgba(255,255,255,0.05)',
                                                        border: `1px solid ${isSelected ? COLORS.destructive : 'rgba(255,255,255,0.12)'}`,
                                                    }}
                                                >
                                                    {isSelected && <ArrowDown size={13} />}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ── Confirm ────────────────────────────────────────────────────────── */}
                    <div className="px-5 py-3 border-t border-white/[0.05] shrink-0">
                        {selected && reserve && (
                            <div className="flex flex-row items-center justify-center gap-2.5 mb-3 min-w-0">
                                <span className="text-slate-400 text-[12px] font-bold truncate">{selected.username}</span>
                                <Repeat size={14} style={{ color: accent }} className="shrink-0" />
                                <span className="text-white text-[12px] font-semibold truncate">{reserve.username}</span>
                            </div>
                        )}

                        {error && (
                            <div
                                className="flex flex-row items-start gap-2 p-3 rounded-2xl mb-3"
                                style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.22)' }}
                            >
                                <AlertCircle size={15} style={{ color: COLORS.destructive }} className="shrink-0 mt-0.5" />
                                <p className="flex-1 text-[12px] leading-[17px] text-red-200">{error}</p>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={() => selected && setConfirming(true)}
                            disabled={!selected || busy}
                            className="w-full h-14 rounded-2xl flex flex-row items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:active:scale-100"
                            style={{
                                backgroundColor: !selected || busy ? 'rgba(255,255,255,0.05)' : accent,
                                border: `1px solid ${!selected || busy ? 'rgba(255,255,255,0.08)' : accent}`,
                                color: selected && !busy ? COLORS.teamForeground : '#64748B',
                            }}
                        >
                            {busy ? (
                                <Loader2 size={18} className="animate-spin" />
                            ) : (
                                <>
                                    <Repeat size={18} />
                                    <span className="font-semibold text-[15px]">
                                        {selected ? i18n.t("team:lineupSwap.makeTheSwap") : i18n.t("team:lineupSwap.pickWhoComesOut")}
                                    </span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* Sits above the sheet so cancelling returns to the picker with the selection intact. */}
            <ConfirmationModal
                visible={confirming && !!selected && !!reserve}
                onClose={() => setConfirming(false)}
                onConfirm={() => selected && onConfirm(selected.userId)}
                title={i18n.t("team:lineupSwap.confirmTitle")}
                message={selected && reserve
                    ? i18n.t("team:lineupSwap.confirmMessage", { incoming: reserve.username, outgoing: selected.username })
                    : ''}
                confirmText={i18n.t("team:lineupSwap.makeTheSwap")}
                isDestructive={false}
                isLoading={busy}
                stacked
            />
        </>
    );
}
