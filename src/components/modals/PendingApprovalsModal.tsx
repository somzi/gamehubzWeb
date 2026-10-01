import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect } from 'react';
import { CheckCheck, Flag, Loader2, X } from 'lucide-react';
import { AdminInboxMatchCard } from './AdminInboxMatchCard';

export interface PendingApprovalItem {
    matchId: string;
    roundNumber?: number | null;
    /** Group-stage matches only, e.g. "Group A". */
    groupName?: string | null;
    /** Team-tournament sub-matches only — each player's tournament team. */
    homeTeamName?: string | null;
    awayTeamName?: string | null;
    status: number;
    scheduledStartTime?: string | null;
    proposedHomeScore?: number | null;
    proposedAwayScore?: number | null;
    proposedByUserId?: string | null;
    proposedByUsername?: string | null;
    homeUserId?: string | null;
    homeUsername?: string | null;
    homeAvatarUrl?: string | null;
    awayUserId?: string | null;
    awayUsername?: string | null;
    awayAvatarUrl?: string | null;
}

interface PendingApprovalsModalProps {
    visible: boolean;
    onClose: () => void;
    items: PendingApprovalItem[];
    isLoading: boolean;
    onSelect: (item: PendingApprovalItem) => void;
}

/**
 * Every match with a reported result waiting to be approved. Clicking a card opens the match so the
 * admin can review the proposed score and approve or reject it. Web port of
 * gamehubz-mobile/src/components/modals/PendingApprovalsModal.tsx.
 */
export function PendingApprovalsModal({
    visible,
    onClose,
    items,
    isLoading,
    onSelect,
}: PendingApprovalsModalProps) {
    useTranslation();
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    if (!visible) return null;

    return (
        <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={i18n.t("tournament:inbox.pendingApprovals")}
        >
            <button type="button" aria-label={i18n.t("common:close")} className="absolute inset-0 cursor-default" onClick={onClose} />

            <div className="relative bg-background-deep w-full sm:max-w-lg h-[92vh] sm:h-auto sm:max-h-[85vh] rounded-t-[32px] sm:rounded-2xl border-t border-x sm:border border-white/10 flex flex-col overflow-hidden animate-slide-up">
                <span aria-hidden className="block w-10 h-1 bg-white/10 rounded-full mx-auto mt-3 mb-1 sm:hidden" />

                <div className="flex flex-row items-center justify-between px-6 py-4 shrink-0">
                    <div className="flex flex-row items-center gap-3 min-w-0">
                        <span className="w-10 h-10 shrink-0 rounded-2xl bg-primary/15 flex items-center justify-center text-primary">
                            <CheckCheck size={18} />
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-base font-semibold text-white tracking-tight">{i18n.t("tournament:inbox.pendingApprovals")}</h2>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">
                                {items.length === 0
                                    ? i18n.t("tournament:inbox.allClear")
                                    : i18n.t('tournament:inbox.needsReview', { count: items.length })}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={i18n.t("common:close")}
                        className="w-9 h-9 shrink-0 rounded-full bg-white/5 flex items-center justify-center border border-white/10 text-slate-400 hover:text-foreground transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="px-5 flex-1 overflow-y-auto pb-9">
                    {isLoading ? (
                        <div className="py-16 flex justify-center">
                            <Loader2 size={20} className="animate-spin text-primary" />
                        </div>
                    ) : items.length === 0 ? (
                        <div className="py-12 flex flex-col items-center">
                            <span className="w-16 h-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 text-primary">
                                <CheckCheck size={26} />
                            </span>
                            <p className="text-sm font-semibold text-white uppercase tracking-widest">{i18n.t("tournament:inbox.noPendingApprovals")}</p>
                            <p className="text-xs text-slate-500 mt-2 text-center px-8">
                                {i18n.t("web:copy.approvalsEmpty")}{' '}</p>
                        </div>
                    ) : (
                        items.map(item => (
                            <AdminInboxMatchCard
                                key={item.matchId}
                                tone="primary"
                                eyebrow={[item.groupName, item.roundNumber ? `Round ${item.roundNumber}` : null]
                                    .filter(Boolean)
                                    .join(' · ') || i18n.t("tournament:details.match")}
                                home={{ username: item.homeUsername, avatarUrl: item.homeAvatarUrl, teamName: item.homeTeamName }}
                                away={{ username: item.awayUsername, avatarUrl: item.awayAvatarUrl, teamName: item.awayTeamName }}
                                proposedScore={{ home: item.proposedHomeScore ?? null, away: item.proposedAwayScore ?? null }}
                                footerIcon={<Flag size={12} />}
                                footerLabel="Reported by"
                                footerName={item.proposedByUsername || i18n.t("tournament:inbox.aPlayer")}
                                ctaLabel="Review"
                                onClick={() => onSelect(item)}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
