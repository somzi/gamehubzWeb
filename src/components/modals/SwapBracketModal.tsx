import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useState } from 'react';
import { ArrowLeftRight, Loader2, X } from 'lucide-react';

export interface SwapTeam {
    id: string;
    name: string;
    seed?: number | null;
}

export interface SwapBracketModalProps {
    visible: boolean;
    onClose: () => void;
    teams: SwapTeam[];
    onConfirm: (aId: string, bId: string) => void;
    busy?: boolean;
}

/**
 * Web port of gamehubz-mobile/src/components/modals/SwapBracketModal.tsx.
 *
 * Two-step re-seed: click one team, then another, then Swap. The two glow as A / B and a live
 * "A ⇄ B" preview sits above the CTA. Only first-round, unplayed teams are passed in.
 */
export function SwapBracketModal({ visible, onClose, teams, onConfirm, busy }: SwapBracketModalProps) {
    useTranslation();
    const [selected, setSelected] = useState<string[]>([]);

    // Reset the selection whenever the sheet is (re)opened.
    useEffect(() => {
        if (visible) setSelected([]);
    }, [visible]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !busy) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, busy, onClose]);

    const toggle = (id: string) => {
        setSelected(prev => {
            if (prev.includes(id)) return prev.filter(x => x !== id);
            if (prev.length >= 2) return [prev[1], id]; // keep the most recent two
            return [...prev, id];
        });
    };

    const teamById = (id?: string) => teams.find(t => t.id === id);
    const a = teamById(selected[0]);
    const b = teamById(selected[1]);
    const ready = !!a && !!b && !busy;

    if (!visible) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={i18n.t("tournament:swapBracket.title")}
        >
            <button
                type="button"
                aria-label={i18n.t("common:close")}
                className="absolute inset-0 cursor-default"
                onClick={busy ? undefined : onClose}
            />

            <div className="relative bg-card w-full sm:max-w-md max-h-[85vh] rounded-t-[32px] sm:rounded-2xl border-t border-x sm:border border-white/[0.06] overflow-hidden flex flex-col animate-slide-up">
                {/* Header */}
                <div className="px-6 pt-5 pb-4 border-b border-white/[0.05] shrink-0">
                    <div className="flex flex-row items-center gap-2.5">
                        <span
                            className="w-9 h-9 shrink-0 rounded-2xl flex items-center justify-center"
                            style={{
                                backgroundColor: 'rgba(99,102,241,0.12)',
                                border: '1px solid rgba(99,102,241,0.25)',
                                color: '#818CF8',
                            }}
                        >
                            <ArrowLeftRight size={18} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <h2 className="text-lg font-semibold text-white">{i18n.t("tournament:swapBracket.title")}</h2>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {i18n.t("tournament:swapBracket.subtitle")}{' '}</p>
                        </div>
                        <button
                            type="button"
                            onClick={busy ? undefined : onClose}
                            aria-label={i18n.t("common:close")}
                            className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full bg-white/[0.04] text-slate-400 hover:text-foreground transition-colors"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Team list */}
                <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2">
                    {teams.length === 0 ? (
                        <p className="text-slate-500 text-center py-8 px-6">
                            {i18n.t("tournament:swapBracket.noSwappable")}{' '}</p>
                    ) : (
                        teams.map(t => {
                            const role = t.id === selected[0] ? 'A' : t.id === selected[1] ? 'B' : null;
                            const isSel = role !== null;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => toggle(t.id)}
                                    disabled={busy}
                                    className="flex flex-row items-center gap-3 px-4 py-3 rounded-2xl border text-left transition-transform active:scale-[0.99] disabled:opacity-60"
                                    style={{
                                        backgroundColor: isSel ? 'rgba(99,102,241,0.12)' : 'rgba(255,255,255,0.02)',
                                        borderColor: isSel ? 'rgba(129,140,248,0.5)' : 'rgba(255,255,255,0.06)',
                                    }}
                                >
                                    <span className="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center bg-white/[0.05] text-[11px] font-semibold text-slate-400">
                                        {t.seed ?? '–'}
                                    </span>
                                    <span className="flex-1 min-w-0 text-sm font-bold text-slate-100 truncate">{t.name}</span>
                                    {role && (
                                        <span
                                            className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-[11px] font-semibold text-white"
                                            style={{ backgroundColor: '#6366F1' }}
                                        >
                                            {role}
                                        </span>
                                    )}
                                </button>
                            );
                        })
                    )}
                </div>

                {/* Footer: live preview + CTA */}
                <div className="px-6 pt-3 pb-7 border-t border-white/[0.05] flex flex-col gap-3 shrink-0">
                    <div className="flex flex-row items-center justify-center gap-2 min-h-[20px] min-w-0">
                        <span className="text-sm font-bold text-indigo-300 truncate">{a?.name ?? i18n.t("tournament:swapBracket.teamA")}</span>
                        <ArrowLeftRight size={16} className="text-slate-500 shrink-0" />
                        <span className="text-sm font-bold text-indigo-300 truncate">{b?.name ?? i18n.t("tournament:swapBracket.teamB")}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => { if (ready) onConfirm(a!.id, b!.id); }}
                        disabled={!ready}
                        className="w-full flex flex-row items-center justify-center gap-2 py-3.5 rounded-2xl transition-transform active:scale-[0.99] disabled:active:scale-100"
                        style={{
                            backgroundColor: ready ? '#4F46E5' : 'rgba(255,255,255,0.06)',
                            color: ready ? '#FFFFFF' : '#64748B',
                        }}
                    >
                        {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowLeftRight size={16} />}
                        <span className="text-sm font-semibold">{i18n.t("tournament:swapBracket.swapPositions")}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
