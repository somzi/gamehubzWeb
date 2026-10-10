import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect } from 'react';
import { CheckCheck, Hand, Loader2, RotateCw, X } from 'lucide-react';
import { AdminInboxMatchCard } from './AdminInboxMatchCard';
import { VerificationPhoneRequestCard } from './VerificationPhoneRequestCard';
import { formatLocalDateTime } from '../../lib/utils';
import type { TournamentPhoneRequest } from '../../lib/tournamentVerificationPhones';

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
    /** New phones waiting for approval in a result-verification tournament. */
    phoneRequests: TournamentPhoneRequest[];
    onPhoneDecision: (request: TournamentPhoneRequest, approve: boolean) => Promise<void>;
    onOpenProfile?: (userId: string) => void;
    error?: string | null;
    onRefresh: () => void;
}

/**
 * The organizer's requests inbox: phones waiting for approval first, then every match where a
 * player requested admin help. Clicking a match opens it so the admin can read the chat, talk to the
 * players and resolve the request. Web port of
 * gamehubz-mobile/src/components/modals/AdminHelpRequestsModal.tsx — the RN bottom sheet becomes a
 * centred dialog from `sm` up and keeps the sheet feel on phones.
 */
export function AdminHelpRequestsModal({
    visible,
    onClose,
    requests,
    isLoading,
    onSelect,
    phoneRequests,
    onPhoneDecision,
    onOpenProfile,
    error,
    onRefresh,
}: AdminHelpRequestsModalProps) {
    useTranslation();
    const count = requests.length + phoneRequests.length;
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    if (!visible) return null;

    return (
        <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-pine/40 backdrop-blur-[3px] animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={i18n.t("tournament:phoneRequests.inboxTitle")}
        >
            <button type="button" aria-label={i18n.t("common:close")} className="absolute inset-0 cursor-default" onClick={onClose} />

            <div className="relative bg-background-deep w-full sm:max-w-lg h-[92vh] sm:h-auto sm:max-h-[85vh] rounded-t-xl sm:rounded-xl border-t border-x sm:border border-ink/10 flex flex-col overflow-hidden animate-slide-up">
                <span aria-hidden className="block w-10 h-1 bg-ink/10 rounded-full mx-auto mt-3 mb-1 sm:hidden" />

                <div className="flex flex-row items-center justify-between px-6 py-4 shrink-0">
                    <div className="flex flex-row items-center gap-3 min-w-0">
                        <span className="w-10 h-10 shrink-0 rounded-xl bg-warning/15 flex items-center justify-center text-warning">
                            <Hand size={18} />
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-base font-semibold text-ink tracking-tight">{i18n.t("tournament:phoneRequests.inboxTitle")}</h2>
                            <p className="text-xs text-ink-4 font-bold mt-0.5">
                                {count === 0
                                    ? i18n.t("tournament:inbox.allClear")
                                    : i18n.t('tournament:inbox.needsAttention', { count })}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={isLoading}
                        aria-label={i18n.t("tournament:phoneRequests.refresh")}
                        title={i18n.t("tournament:phoneRequests.refresh")}
                        className="w-9 h-9 shrink-0 ml-auto mr-2 rounded-full flex items-center justify-center text-ink-3 hover:text-foreground transition-colors disabled:opacity-50"
                    >
                        <RotateCw size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={i18n.t("common:close")}
                        className="w-9 h-9 shrink-0 rounded-full bg-ink/5 flex items-center justify-center border border-ink/10 text-ink-3 hover:text-foreground transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="px-5 flex-1 overflow-y-auto pb-9">
                    {!!error && <p role="alert" className="text-destructive text-sm mb-3">{error}</p>}
                    {isLoading ? (
                        <div className="py-16 flex justify-center">
                            <Loader2 size={20} className="animate-spin text-warning" />
                        </div>
                    ) : count === 0 ? (error ? null : (
                        <div className="py-12 flex flex-col items-center">
                            <span className="w-16 h-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 text-primary">
                                <CheckCheck size={26} />
                            </span>
                            <p className="text-sm font-semibold text-ink">{i18n.t("tournament:phoneRequests.empty")}</p>
                            <p className="text-xs text-ink-4 mt-2 text-center px-8">
                                {i18n.t("web:copy.helpEmpty")}{' '}</p>
                        </div>
                    )) : (
                        <>
                            {phoneRequests.map(request => (
                                <VerificationPhoneRequestCard
                                    key={`${request.id}:${request.requestedPhone.userDeviceId}`}
                                    request={request}
                                    onDecide={onPhoneDecision}
                                    onOpenProfile={onOpenProfile}
                                />
                            ))}
                            {requests.map(item => (
                                <AdminInboxMatchCard
                                    key={item.matchId}
                                    tone="warning"
                                    eyebrow={[item.groupName, item.roundNumber ? i18n.t('tournament:inbox.roundN', { n: item.roundNumber }) : null]
                                        .filter(Boolean)
                                        .join(' · ') || i18n.t("tournament:inbox.match")}
                                    meta={formatLocalDateTime(item.requestedOn)}
                                    home={{ username: item.homeUsername, avatarUrl: item.homeAvatarUrl, teamName: item.homeTeamName }}
                                    away={{ username: item.awayUsername, avatarUrl: item.awayAvatarUrl, teamName: item.awayTeamName }}
                                    footerIcon={<Hand size={12} />}
                                    footerLabel={i18n.t("tournament:inbox.requestedBy")}
                                    footerName={item.requestedByUsername || i18n.t("tournament:inbox.aPlayer")}
                                    ctaLabel={i18n.t("tournament:inbox.open")}
                                    onClick={() => onSelect(item)}
                                />
                            ))}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
