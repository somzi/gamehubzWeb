import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Info, Loader2, ShieldCheck, X, XCircle } from 'lucide-react';
import { Button } from '../ui/Button';
import { StatusModal } from './StatusModal';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../../lib/api';
import { formatDateSafe } from '../../lib/utils';
import { hubKeys, useHubVerificationRequest } from '../../hooks/useHubProfile';
import { HubVerificationStatus } from '../../types/hub';
import type { HubVerificationRequest } from '../../types/hub';

interface Props {
    visible: boolean;
    hubId: string;
    isAlreadyVerified: boolean;
    onClose: () => void;
    onSubmitted?: () => void;
}

/**
 * Web port of gamehubz-mobile/src/components/modals/RequestVerificationModal.tsx.
 *
 * The mobile modal fetches the current request itself on every open; here that fetch is the
 * shared `useHubVerificationRequest` query, so the pending/rejected pill the manage screen shows
 * and this modal's body always read the same cache entry. `Alert.alert` becomes a StatusModal.
 */
export function RequestVerificationModal({ visible, hubId, isAlreadyVerified, onClose, onSubmitted }: Props) {
    useTranslation();
    const queryClient = useQueryClient();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [reason, setReason] = useState('');
    const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);

    // Mobile skips the fetch entirely for an already-verified hub; so does this.
    const requestQuery = useHubVerificationRequest(hubId, visible && !isAlreadyVerified);
    const request = isAlreadyVerified ? null : requestQuery.data ?? null;

    useEffect(() => {
        if (visible) setReason('');
    }, [visible, hubId, isAlreadyVerified]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isSubmitting) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, isSubmitting, onClose]);

    if (!visible) return null;

    const canSubmit = !isAlreadyVerified && (!request || request.status === HubVerificationStatus.Rejected);
    const isPending = request?.status === HubVerificationStatus.Pending;
    const isLoading = !isAlreadyVerified && requestQuery.isPending;

    const handleSubmit = async () => {
        if (!reason.trim()) {
            setErrorModal({
                title: i18n.t("hub:verification.reasonRequired"),
                message: i18n.t("hub:verification.reasonRequiredMessage"),
            });
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.REQUEST_HUB_VERIFICATION(hubId), {
                method: 'POST',
                body: JSON.stringify({ reason: reason.trim() }),
            });

            if (response.ok) {
                const data = await response.json();
                const raw = (data?.result || data) as Record<string, unknown>;
                const created: HubVerificationRequest = {
                    id: (raw?.id || raw?.Id) as string | undefined,
                    hubId: (raw?.hubId || raw?.HubId) as string | undefined,
                    reason: (raw?.reason || raw?.Reason) as string | undefined,
                    status: (raw?.status ?? raw?.Status) as HubVerificationRequest['status'],
                    createdOn: (raw?.createdOn || raw?.CreatedOn) as string | undefined,
                };
                queryClient.setQueryData(hubKeys.verification(hubId), created);
                setReason('');
                onSubmitted?.();
            } else {
                const text = await response.text();
                setErrorModal({ title: i18n.t("common:error"), message: getErrorMessage(text) || i18n.t("hub:verification.submitFailed") });
            }
        } catch (error) {
            setErrorModal({ title: i18n.t("common:error"), message: getErrorMessage(error) });
        } finally {
            setIsSubmitting(false);
        }
    };

    const renderBody = () => {
        if (isAlreadyVerified) {
            return (
                <div className="flex flex-col items-center py-6">
                    <span className="w-14 h-14 rounded-full bg-sky-500 flex items-center justify-center mb-3 text-white">
                        <Check size={32} />
                    </span>
                    <p className="text-white font-semibold text-base">{i18n.t("hub:verification.isVerified")}</p>
                    <p className="text-slate-500 text-xs mt-1 text-center">
                        {i18n.t("hub:verification.isVerifiedHint")}{' '}</p>
                </div>
            );
        }

        if (isLoading) {
            return (
                <div className="flex items-center justify-center py-10">
                    <Loader2 size={32} className="animate-spin text-[#818CF8]" />
                </div>
            );
        }

        if (isPending) {
            return (
                <div>
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 mb-4 flex flex-row items-center gap-3">
                        <span className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-warning shrink-0">
                            <Clock size={20} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <p className="text-amber-400 font-semibold text-sm">{i18n.t("hub:verification.pendingReview")}</p>
                            <p className="text-amber-300/70 text-xs mt-0.5">
                                {i18n.t("web:copy.submitted")}{' '}{request?.createdOn ? formatDateSafe(request.createdOn, '') : ''}
                            </p>
                        </div>
                    </div>

                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">{i18n.t("hub:verification.yourSubmission")}</p>
                    <div className="bg-card border border-white/5 rounded-xl p-3">
                        <p className="text-slate-300 text-sm leading-5 whitespace-pre-line">{request?.reason}</p>
                    </div>
                </div>
            );
        }

        return (
            <div>
                {request?.status === HubVerificationStatus.Rejected && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 mb-4 flex flex-row items-center gap-3">
                        <span className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center text-destructive shrink-0">
                            <XCircle size={20} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <p className="text-red-400 font-semibold text-sm">{i18n.t("hub:verification.previousRejected")}</p>
                            <p className="text-red-300/70 text-xs mt-0.5">{i18n.t("hub:verification.previousRejectedHint")}</p>
                        </div>
                    </div>
                )}

                <label htmlFor="verification-reason" className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    {i18n.t("hub:verification.whyVerify")}{' '}</label>
                <textarea
                    id="verification-reason"
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    placeholder={i18n.t("hub:verification.reasonPlaceholder")}
                    rows={6}
                    maxLength={2000}
                    className="w-full bg-card border border-white/5 rounded-xl px-3 py-3 text-white text-sm min-h-[140px] resize-none outline-none focus:border-sky-500/40 placeholder:text-slate-600"
                />
                <p className="text-[10px] text-slate-600 mt-1.5 text-right">{reason.length}/2000</p>

                <div className="bg-indigo-500/[0.06] border border-indigo-500/20 rounded-xl p-3 mt-3 flex flex-row gap-2.5">
                    <Info size={16} className="text-[#818CF8] shrink-0 mt-0.5" />
                    <p className="text-slate-400 text-xs flex-1 leading-4">
                        {i18n.t("hub:verification.humanReview")}{' '}</p>
                </div>
            </div>
        );
    };

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-5 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={i18n.t("hub:verification.title")}
        >
            <button
                type="button"
                aria-label={i18n.t("common:close")}
                className="absolute inset-0 cursor-default"
                onClick={isSubmitting ? undefined : onClose}
            />

            <div className="relative bg-card rounded-2xl w-full max-w-md border border-white/5 overflow-hidden shadow-2xl animate-scale-in">
                <div className="flex flex-row items-center justify-between px-5 pt-5 pb-3">
                    <div className="flex flex-row items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl bg-sky-500/15 flex items-center justify-center text-[#0EA5E9]">
                            <ShieldCheck size={18} />
                        </span>
                        <h2 className="text-white font-semibold text-base">{i18n.t("hub:verification.title")}</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={i18n.t("common:close")}
                        className="text-slate-500 hover:text-foreground transition-colors"
                    >
                        <X size={22} />
                    </button>
                </div>

                <div className="px-5 max-h-[460px] overflow-y-auto">{renderBody()}</div>

                {canSubmit ? (
                    <div className="flex flex-row px-5 py-4 border-t border-white/5 gap-2.5">
                        <Button variant="secondary" onClick={onClose} className="flex-1" disabled={isSubmitting}>
                            {i18n.t("common:cancel")}{' '}</Button>
                        <Button onClick={handleSubmit} className="flex-1" disabled={isSubmitting || !reason.trim()}>
                            {isSubmitting ? i18n.t("hub:verification.submitting") : i18n.t("hub:verification.submitRequest")}
                        </Button>
                    </div>
                ) : (
                    <div className="px-5 py-4 border-t border-white/5">
                        <Button variant="secondary" onClick={onClose} className="w-full">
                            {i18n.t("common:close")}{' '}</Button>
                    </div>
                )}
            </div>

            <StatusModal
                visible={!!errorModal}
                onClose={() => setErrorModal(null)}
                type="error"
                title={errorModal?.title ?? ''}
                message={errorModal?.message ?? ''}
                buttonText={i18n.t("hub:list.gotIt")}
            />
        </div>
    );
}
