import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, Hand, Loader2 } from 'lucide-react';
import { authenticatedFetch, ENDPOINTS, getErrorMessage } from '../../lib/api';
import { ConfirmationModal } from '../modals/ConfirmationModal';

/**
 * getErrorMessage swallows everything into "An unexpected error occurred" when there is no usable
 * text — for this surface we prefer a domain-specific fallback in that case.
 */
function extractErrorMessage(err: unknown, fallback: string): string {
    const parsed = getErrorMessage(err);
    if (!parsed || parsed === 'An unexpected error occurred') return fallback;
    return parsed;
}

interface AdminHelpSectionProps {
    matchId: string;
    /** Current flag state from the match details payload. */
    requested: boolean;
    /** True when the open request was raised by the logged-in user. */
    requestedByMe?: boolean;
    /** Participants get the "Request Admin Help" entry point. */
    isParticipant: boolean;
    /** Hub owner / hub admin / platform admin — gets the "Mark Resolved" action. */
    canResolve: boolean;
    /** Called after a successful request / resolve so the host can refresh its data. */
    onChanged?: () => void;
}

/**
 * "Request Admin Help" escalation for a match. Web port of
 * gamehubz-mobile/src/components/match/AdminHelpSection.tsx.
 *
 * - Participant, no open request  → amber call-to-action card (confirm dialog → POST).
 * - Open request                  → amber status banner; admins also get a green "Mark Resolved".
 * - Spectator, no open request    → renders nothing.
 */
export function AdminHelpSection({
    matchId,
    requested,
    requestedByMe = false,
    isParticipant,
    canResolve,
    onChanged,
}: AdminHelpSectionProps) {
    useTranslation();
    // Local mirror so the card flips to "requested" instantly after the POST, before the parent
    // refetches the match details.
    const [localRequested, setLocalRequested] = useState(requested);
    const [localByMe, setLocalByMe] = useState(requestedByMe);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isResolving, setIsResolving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showConfirm, setShowConfirm] = useState(false);

    useEffect(() => {
        setLocalRequested(requested);
        setLocalByMe(requestedByMe);
    }, [requested, requestedByMe, matchId]);

    const submitRequest = async () => {
        if (!matchId || isSubmitting) return;
        setIsSubmitting(true);
        setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.REQUEST_MATCH_ADMIN_HELP(matchId), {
                method: 'POST',
            });
            if (!response.ok) {
                const text = await response.text().catch(() => '');
                throw new Error(text || i18n.t("match:adminHelp.notifyFailed"));
            }
            setLocalRequested(true);
            setLocalByMe(true);
            setShowConfirm(false);
            if (onChanged) onChanged();
        } catch (err: any) {
            // Prefer the server's message so users see "Only match participants…" etc.
            setError(extractErrorMessage(err, i18n.t("match:adminHelp.notifyFailedHint")));
            setShowConfirm(false);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResolve = async () => {
        if (!matchId || isResolving) return;
        setIsResolving(true);
        setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.RESOLVE_MATCH_ADMIN_HELP(matchId), {
                method: 'POST',
            });
            if (!response.ok) {
                const text = await response.text().catch(() => '');
                throw new Error(text || i18n.t("match:adminHelp.resolveFailed"));
            }
            setLocalRequested(false);
            setLocalByMe(false);
            if (onChanged) onChanged();
        } catch (err: any) {
            setError(extractErrorMessage(err, i18n.t("match:adminHelp.resolveFailedHint")));
        } finally {
            setIsResolving(false);
        }
    };

    if (!localRequested && !isParticipant) return null;

    if (!localRequested) {
        return (
            <div>
                <button
                    type="button"
                    onClick={() => { setError(null); setShowConfirm(true); }}
                    disabled={isSubmitting}
                    className="w-full bg-warning/[0.06] rounded-[20px] border border-warning/20 p-4 flex flex-row items-center gap-3 text-left hover:bg-warning/[0.1] transition-colors disabled:opacity-60"
                >
                    <span className="w-10 h-10 shrink-0 rounded-2xl bg-warning/15 flex items-center justify-center text-warning">
                        {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Hand size={18} />}
                    </span>
                    <span className="flex-1 min-w-0">
                        <span className="block text-[11px] font-semibold text-warning uppercase tracking-[2px]">{i18n.t("match:adminHelp.needHelp")}</span>
                        <span className="block text-[11px] text-slate-400 mt-0.5">
                            {i18n.t("match:adminHelp.needHelpHint")}{' '}</span>
                    </span>
                    <ChevronRight size={16} className="text-warning shrink-0" />
                </button>
                {error && <p className="text-red-400 text-[11px] font-medium text-center mt-2">{error}</p>}
                <ConfirmationModal
                    visible={showConfirm}
                    onClose={() => setShowConfirm(false)}
                    onConfirm={submitRequest}
                    title={i18n.t("match:adminHelp.requestTitle")}
                    message={i18n.t("match:adminHelp.requestMessage")}
                    confirmText={i18n.t("match:adminHelp.notifyAdmins")}
                    isDestructive={false}
                    isLoading={isSubmitting}
                />
            </div>
        );
    }

    return (
        <div className="bg-warning/[0.08] rounded-[20px] border border-warning/25 p-4">
            <div className="flex flex-row items-center gap-3">
                <span className="w-10 h-10 shrink-0 rounded-2xl bg-warning/15 flex items-center justify-center text-warning">
                    <AlertCircle size={20} />
                </span>
                <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-warning uppercase tracking-[2px]">{i18n.t("match:adminHelp.helpRequested")}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                        {canResolve
                            ? i18n.t("match:adminHelp.adminView")
                            : localByMe
                                ? i18n.t("match:adminHelp.requesterView")
                                : i18n.t("match:adminHelp.otherView")}
                    </p>
                </div>
            </div>
            {canResolve && (
                <button
                    type="button"
                    onClick={handleResolve}
                    disabled={isResolving}
                    className="mt-3 w-full bg-primary rounded-2xl py-3 flex flex-row items-center justify-center gap-2 text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-60"
                >
                    {isResolving ? (
                        <Loader2 size={16} className="animate-spin" />
                    ) : (
                        <>
                            <CheckCircle2 size={16} />
                            <span className="text-xs font-semibold uppercase tracking-wider">{i18n.t("match:details.markResolved")}</span>
                        </>
                    )}
                </button>
            )}
            {error && <p className="text-red-400 text-[11px] font-medium text-center mt-2">{error}</p>}
        </div>
    );
}
