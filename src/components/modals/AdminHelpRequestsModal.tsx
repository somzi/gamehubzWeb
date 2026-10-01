import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect } from 'react';
import { CheckCheck, Hand, Loader2, X } from 'lucide-react';
import { AdminInboxMatchCard } from './AdminInboxMatchCard';
import { formatLocalDateTime } from '../../lib/utils';

export interface AdminHelpRequestItem {
    matchId: string;
    /**
     * Set when the requested match is a team-tournament sub-match — the admin opens the parent
     * team-match modal instead of the solo modal.
     */
    teamMatchId?: string | null;
    roundNumber?: number | null;
    /** Group-stage matches only, e.g. "Group A". */
    groupName?: string | null;
    /** Team-tournament sub-matches only — each player's tournament team. */
    homeTeamName?: string | null;
    awayTeamName?: string | null;
    status: number;
    scheduledStartTime?: string | null;
    requestedByUserId?: string | null;
    requestedByUsername?: string | null;
    requestedOn?: string | null;
    homeUserId?: string | null;
    homeUsername?: string | null;
    homeAvatarUrl?: string | null;
    awayUserId?: string | null;
    awayUsername?: string | null;
    awayAvatarUrl?: string | null;
}

interface AdminHelpRequestsModalProps {
    visible: boolean;
    onClose: () => void;
    requests: AdminHelpRequestItem[];
    isLoading: boolean;
    onSelect: (item: AdminHelpRequestItem) => void;
}

/**
 * Every match where a player requested admin help. Clicking a card opens the match so the admin can
 * read the chat, talk to the players and resolve the request. Web port of
 * gamehubz-mobile/src/components/modals/AdminHelpRequestsModal.tsx — the RN bottom sheet becomes a
 * centred dialog from `sm` up and keeps the sheet feel on phones.
 */
export function AdminHelpRequestsModal({
    visible,
    onClose,
    requests,
    isLoading,
    onSelect,
}: AdminHelpRequestsModalProps) {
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
            aria-label={i18n.t("tournament:details.helpRequests")}
        >
            <button type="button" aria-label={i18n.t("common:close")} className="absolute inset-0 cursor-default" onClick={onClose} />

            <div className="relative bg-background-deep w-full sm:max-w-lg h-[92vh] sm:h-auto sm:max-h-[85vh] rounded-t-[32px] sm:rounded-2xl border-t border-x sm:border border-white/10 flex flex-col overflow-hidden animate-slide-up">
                <span aria-hidden className="block w-10 h-1 bg-white/10 rounded-full mx-auto mt-3 mb-1 sm:hidden" />

                <div className="flex flex-row items-center justify-between px-6 py-4 shrink-0">
                    <div className="flex flex-row items-center gap-3 min-w-0">
                        <span className="w-10 h-10 shrink-0 rounded-2xl bg-warning/15 flex items-center justify-center text-warning">
                            <Hand size={18} />
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-base font-semibold text-white tracking-tight">{i18n.t("tournament:details.helpRequests")}</h2>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">
                                {requests.length === 0
                                    ? i18n.t("tournament:inbox.allClear")
                                    : i18n.t('tournament:inbox.needsAttention', { count: requests.length })}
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
                            <Loader2 size={20} className="animate-spin text-warning" />
                        </div>
                    ) : requests.length === 0 ? (
                        <div className="py-12 flex flex-col items-center">
                            <span className="w-16 h-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 text-primary">
                                <CheckCheck size={26} />
                            </span>
                            <p className="text-sm font-semibold text-white uppercase tracking-widest">{i18n.t("tournament:inbox.noHelpRequests")}</p>
                            <p className="text-xs text-slate-500 mt-2 text-center px-8">
                                {i18n.t("web:copy.helpEmpty")}{' '}</p>
                        </div>
                    ) : (
                        requests.map(item => (
                            <AdminInboxMatchCard
                                key={item.matchId}
                                tone="warning"
                                eyebrow={[item.groupName, item.roundNumber ? `Round ${item.roundNumber}` : null]
                                    .filter(Boolean)
                                    .join(' · ') || i18n.t("tournament:details.match")}
                                meta={formatLocalDateTime(item.requestedOn)}
                                home={{ username: item.homeUsername, avatarUrl: item.homeAvatarUrl, teamName: item.homeTeamName }}
                                away={{ username: item.awayUsername, avatarUrl: item.awayAvatarUrl, teamName: item.awayTeamName }}
                                footerIcon={<Hand size={12} />}
                                footerLabel="Requested by"
                                footerName={item.requestedByUsername || i18n.t("tournament:inbox.aPlayer")}
                                ctaLabel="Open"
                                onClick={() => onSelect(item)}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
