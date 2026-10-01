import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, DoorClosed, DoorOpen, Loader2, LogOut, Pencil, StopCircle, Trash2, Trophy, WifiOff } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { MenuItem } from '../components/ui/MenuItem';
import { SectionLabel } from '../components/ui/SectionLabel';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { EditTournamentModal } from '../components/modals/EditTournamentModal';
import { StatusModal } from '../components/modals/StatusModal';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import { COLORS } from '../lib/theme';
import { tournamentKeys, useTournamentOverview } from '../hooks/useTournamentDetails';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getTournamentStatusText } from '../types/tournament';

type StatusConfig = { type: 'success' | 'error' | 'info'; title: string; message: string };
type PendingConfirm = {
    title: string;
    message: string;
    confirmText: string;
    run: () => Promise<void>;
};

/**
 * Web port of gamehubz-mobile/src/screens/ManageTournamentScreen.tsx — the organizer's console for
 * one tournament: edit its settings, open/close registration, cancel it, delete it.
 *
 * Deviations from mobile, all deliberate:
 *  - Open/Close Registration also live here. Mobile only offers them on the tournament overview
 *    (this web app has them there too, ported earlier) — the endpoints, copy and status gates are
 *    the same ones, so this is a second door to the same action, not a new behaviour.
 *  - The hand-rolled fetch becomes the shared `useTournamentOverview` query, so the details page
 *    and this screen agree and an edit here repaints both.
 *  - `Alert.alert` confirmations become ConfirmationModal, results StatusModal.
 *  - After a delete, mobile navigates to the tab bar on a 1 s timer; here the navigation happens
 *    when the success modal is dismissed.
 */
export default function ManageTournamentPage() {
    useTranslation();
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const [showEditModal, setShowEditModal] = useState(false);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);
    const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
    const [isConfirming, setIsConfirming] = useState(false);
    const [isRegistrationBusy, setIsRegistrationBusy] = useState(false);
    const [leaveOnStatusClose, setLeaveOnStatusClose] = useState(false);

    const overviewQuery = useTournamentOverview(id);
    const tournament = overviewQuery.data;
    const status = Number(tournament?.status);

    useDocumentTitle(tournament?.name ? i18n.t("web:copy.manageNamed", { name: tournament.name }) : i18n.t("tournament:form.manageTournament"));

    const refreshTournament = () => {
        queryClient.invalidateQueries({ queryKey: tournamentKeys.overview(id) });
        queryClient.invalidateQueries({ queryKey: tournamentKeys.structure(id) });
        queryClient.invalidateQueries({ queryKey: ['tournaments'] });
        queryClient.invalidateQueries({ queryKey: ['hub-tournaments'] });
    };

    const handleCloseRegistration = async () => {
        setIsRegistrationBusy(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.CLOSE_REGISTRATION(id), { method: 'POST' });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            setStatusModal({ type: 'success', title: i18n.t("common:success"), message: i18n.t("tournament:details.registrationClosed") });
            refreshTournament();
        } catch (err) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(err) });
        } finally {
            setIsRegistrationBusy(false);
        }
    };

    const handleOpenRegistration = async () => {
        setIsRegistrationBusy(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.OPEN_REGISTRATION(id), { method: 'POST' });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            setStatusModal({ type: 'success', title: i18n.t("common:success"), message: i18n.t("tournament:details.registrationOpened") });
            refreshTournament();
        } catch (err) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(err) });
        } finally {
            setIsRegistrationBusy(false);
        }
    };

    const promptCancelTournament = () =>
        setConfirm({
            title: i18n.t("tournament:manage.cancelTitle"),
            message: i18n.t("tournament:manage.cancelMessage"),
            confirmText: i18n.t("tournament:manage.yesCancel"),
            run: async () => {
                try {
                    const response = await authenticatedFetch(ENDPOINTS.CANCEL_TOURNAMENT(id), { method: 'POST' });
                    if (!response.ok) {
                        const text = await response.text().catch(() => 'No response body');
                        throw new Error(`Failed to cancel tournament: ${text}`);
                    }
                    setStatusModal({ type: 'success', title: i18n.t("common:success"), message: i18n.t("tournament:manage.cancelled") });
                    refreshTournament();
                } catch (err) {
                    setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(err) || 'Failed to cancel tournament' });
                }
            },
        });

    const promptDeleteTournament = () =>
        setConfirm({
            title: i18n.t("tournament:manage.deleteTitle"),
            message: i18n.t("tournament:manage.deleteMessage"),
            confirmText: i18n.t("tournament:manage.yesDelete"),
            run: async () => {
                try {
                    const response = await authenticatedFetch(ENDPOINTS.HARD_DELETE_TOURNAMENT(id), { method: 'DELETE' });
                    if (!response.ok) {
                        const text = await response.text().catch(() => 'No response body');
                        throw new Error(`Failed to delete tournament: ${text}`);
                    }
                    setLeaveOnStatusClose(true);
                    setStatusModal({ type: 'success', title: i18n.t("common:success"), message: i18n.t("tournament:manage.deleted") });
                    queryClient.invalidateQueries({ queryKey: ['tournaments'] });
                    queryClient.invalidateQueries({ queryKey: ['hub-tournaments'] });
                } catch (err) {
                    setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(err) || 'Failed to delete tournament' });
                }
            },
        });

    const runConfirm = async () => {
        if (!confirm) return;
        setIsConfirming(true);
        try {
            await confirm.run();
        } finally {
            setIsConfirming(false);
            setConfirm(null);
        }
    };

    const closeStatusModal = () => {
        setStatusModal(null);
        if (leaveOnStatusClose) {
            setLeaveOnStatusClose(false);
            navigate('/tournaments', { replace: true });
        }
    };

    // react-query parks a query in fetchStatus 'paused' — not 'error' — when it can't reach the
    // network at all. Checked before isPending, or this renders a spinner that never resolves.
    if (overviewQuery.fetchStatus === 'paused' && !tournament) {
        return (
            <div>
                <PageHeader title={i18n.t("tournament:form.manageTournament")} showBack backTo={`/tournament/${id}`} />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mb-4">
                        <WifiOff size={28} className="text-warning" />
                    </div>
                    <p className="text-sm text-amber-400 text-center font-semibold mb-1">{i18n.t("web:offline.title")}</p>
                    <p className="text-xs text-slate-600 text-center">{i18n.t("web:copy.offlineHint")}</p>
                </div>
            </div>
        );
    }

    if (overviewQuery.isPending) {
        return (
            <div>
                <PageHeader title={i18n.t("tournament:form.manageTournament")} showBack backTo={`/tournament/${id}`} />
                <div className="flex items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin text-primary" />
                </div>
            </div>
        );
    }

    // A failed load locks the screen down to an error message, so the destructive actions can't be
    // fired against an id that doesn't exist any more.
    if (overviewQuery.isError || !tournament) {
        return (
            <div>
                <PageHeader title={i18n.t("tournament:form.manageTournament")} showBack backTo={`/tournament/${id}`} />
                <div className="flex flex-col items-center justify-center py-24 px-8">
                    <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center border border-red-500/20 mb-4">
                        <AlertCircle size={32} className="text-destructive" />
                    </div>
                    <p className="text-white font-semibold text-lg text-center">{i18n.t("tournament:manage.cantLoad")}</p>
                    <p className="text-slate-400 text-sm text-center mt-2 font-medium">
                        {overviewQuery.error ? getErrorMessage(overviewQuery.error) : i18n.t("tournament:details.tournamentNotFound")}
                    </p>
                    <div className="flex flex-row gap-3 mt-6">
                        <Button onClick={() => overviewQuery.refetch()}>{i18n.t("common:retry")}</Button>
                        <Button variant="outline" onClick={() => navigate(-1)}>{i18n.t("tournament:manage.goBack")}</Button>
                    </div>
                </div>
            </div>
        );
    }

    const canCancel = status === 3;
    const canDelete = status === 0 || status === 1 || status === 2;
    const canCloseRegistration = status === 0 || status === 1;
    const canOpenRegistration = status === 2;

    return (
        <div className="pb-12">
            <PageHeader title={i18n.t("tournament:form.manageTournament")} showBack backTo={`/tournament/${id}`} />

            <div className="px-6 max-w-5xl mx-auto">
                <div className="flex flex-col items-center py-8 mb-2">
                    <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 mb-4 text-primary">
                        <Trophy size={40} />
                    </div>
                    <h2 className="text-2xl font-semibold text-white text-center">{tournament.name}</h2>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px] mt-2">
                        {getTournamentStatusText(status)}
                    </p>
                </div>

                <div className="grid gap-5 lg:grid-cols-2 items-start">
                    <section>
                        <SectionLabel icon={<Trophy size={15} />} title={i18n.t("tournament:details.headerTournament")} />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl overflow-hidden">
                            <MenuItem
                                icon={<Pencil size={17} />}
                                label={i18n.t("tournament:manage.editInfo")}
                                onClick={() => setShowEditModal(true)}
                                isLast
                            />
                        </div>
                    </section>

                    {(canCloseRegistration || canOpenRegistration) && (
                        <section>
                            <SectionLabel icon={<DoorOpen size={15} />} title={i18n.t("web:copy.registration")} color={COLORS.info} />
                            <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl overflow-hidden">
                                {canCloseRegistration && (
                                    <MenuItem
                                        icon={<DoorClosed size={17} />}
                                        label={i18n.t("tournament:details.closeRegistration")}
                                        onClick={handleCloseRegistration}
                                        showChevron={false}
                                        disabled={isRegistrationBusy}
                                        isLast
                                    />
                                )}
                                {canOpenRegistration && (
                                    <MenuItem
                                        icon={<DoorOpen size={17} />}
                                        label={i18n.t("tournament:details.openRegistration")}
                                        onClick={handleOpenRegistration}
                                        showChevron={false}
                                        disabled={isRegistrationBusy}
                                        isLast
                                    />
                                )}
                            </div>
                        </section>
                    )}

                    {(canCancel || canDelete) && (
                        <section>
                            <SectionLabel icon={<LogOut size={15} />} title={i18n.t("tournament:manage.sectionAdminActions")} color={COLORS.destructive} />
                            <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl overflow-hidden">
                                {canCancel && (
                                    <MenuItem
                                        icon={<StopCircle size={17} />}
                                        label={i18n.t("tournament:manage.cancelTitle")}
                                        onClick={promptCancelTournament}
                                        destructive
                                        showChevron={false}
                                        isLast
                                    />
                                )}
                                {canDelete && (
                                    <MenuItem
                                        icon={<Trash2 size={17} />}
                                        label={i18n.t("tournament:manage.deleteTitle")}
                                        onClick={promptDeleteTournament}
                                        destructive
                                        showChevron={false}
                                        isLast
                                    />
                                )}
                            </div>
                        </section>
                    )}
                </div>
            </div>

            <EditTournamentModal
                visible={showEditModal}
                tournament={tournament as unknown as Record<string, any>}
                onClose={() => setShowEditModal(false)}
                onSaveSuccess={() => {
                    setShowEditModal(false);
                    refreshTournament();
                }}
            />

            <ConfirmationModal
                visible={!!confirm}
                onClose={() => setConfirm(null)}
                onConfirm={runConfirm}
                title={confirm?.title ?? ''}
                message={confirm?.message ?? ''}
                confirmText={confirm?.confirmText}
                cancelText={i18n.t("common:no")}
                isDestructive
                isLoading={isConfirming}
            />

            <StatusModal
                visible={!!statusModal}
                onClose={closeStatusModal}
                type={statusModal?.type}
                title={statusModal?.title ?? ''}
                message={statusModal?.message ?? ''}
            />
        </div>
    );
}
