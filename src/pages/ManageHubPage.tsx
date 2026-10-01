import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    AlertCircle,
    Camera,
    Check,
    Clock,
    Loader2,
    LogOut,
    MessageCircle,
    Pencil,
    Settings,
    Share2,
    ShieldCheck,
    Trash2,
    Trophy,
    UserPlus,
    Users,
    WifiOff,
    X,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { MenuItem } from '../components/ui/MenuItem';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { SectionLabel } from '../components/ui/SectionLabel';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { CreateTournamentModal } from '../components/modals/CreateTournamentModal';
import { EditHubModal } from '../components/modals/EditHubModal';
import { RequestVerificationModal } from '../components/modals/RequestVerificationModal';
import { StatusModal } from '../components/modals/StatusModal';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import { MAX_FILE_SIZE, formatFileSize, isFileSizeValid } from '../lib/image';
import { COLORS } from '../lib/theme';
import { hubKeys, useHubDetails, useHubVerificationRequest } from '../hooks/useHubProfile';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { HubVerificationStatus } from '../types/hub';

type StatusConfig = { type: 'success' | 'error' | 'info'; title: string; message: string };

/**
 * Web port of gamehubz-mobile/src/screens/ManageHubScreen.tsx — the hub's admin hub: avatar
 * upload, the identity editor, and the doors to members / socials / Discord / verification.
 *
 * Deviations from mobile, all deliberate:
 *  - The "Create Tournament" row is not here yet: CreateTournamentModal is phase 7c, and a menu
 *    row that opens nothing is worse than no row. It plugs into the Community group below.
 *  - `expo-image-picker` becomes a hidden `<input type="file">`; the mobile permission prompt has
 *    no web counterpart (the file dialog *is* the consent), the size check is unchanged.
 *  - Mobile refetches on every screen focus so the Discord pill is fresh after coming back from
 *    that screen. React Navigation's focus event has no router equivalent, so this invalidates the
 *    hub query when the page mounts, which is the same moment.
 *  - After a delete, mobile shows the success modal and auto-navigates 1.5 s later. Here the
 *    navigation happens when that modal is dismissed — no timer racing the user.
 */
export default function ManageHubPage() {
    useTranslation();
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showCreateTournamentModal, setShowCreateTournamentModal] = useState(false);
    const [showVerificationModal, setShowVerificationModal] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);
    // Set once the hub is gone, so dismissing the success modal leaves for the hubs list.
    const [leaveOnStatusClose, setLeaveOnStatusClose] = useState(false);

    const hubQuery = useHubDetails(id);
    const hub = hubQuery.data;

    const hubTitleName = hub?.name || hub?.Name;
    useDocumentTitle(hubTitleName ? i18n.t("web:copy.manageNamed", { name: hubTitleName }) : i18n.t("hub:manage.title"));

    const isOwner = !!(hub?.isUserOwner || hub?.IsUserOwner);
    const hubName = hub?.name || hub?.Name || 'Hub';
    const hubAvatarUrl = hub?.avatarUrl || hub?.AvatarUrl || hub?.logoUrl;
    const discordWebhookUrl = hub?.discordWebhookUrl || hub?.DiscordWebhookUrl;
    const isVerified = !!(hub?.isVerified || hub?.IsVerified);

    const verificationQuery = useHubVerificationRequest(id, isOwner && !isVerified);
    const verificationStatus = verificationQuery.data?.status ?? null;

    useEffect(() => {
        if (id) queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
    }, [id, queryClient]);

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // Reset immediately so picking the same file twice still fires a change event.
        event.target.value = '';
        if (!file) return;

        if (!isFileSizeValid(file)) {
            setStatusModal({
                type: 'error',
                title: i18n.t("hub:manage.fileTooLarge"),
                message: i18n.t("hub:manage.fileTooLargeMessage", { max: formatFileSize(MAX_FILE_SIZE), actual: formatFileSize(file.size) }),
            });
            return;
        }

        setIsUploadingAvatar(true);
        try {
            const formData = new FormData();
            formData.append('avatar', file, file.name);

            const response = await authenticatedFetch(ENDPOINTS.UPLOAD_HUB_AVATAR(id), {
                method: 'POST',
                body: formData,
            });

            if (response.ok) {
                setStatusModal({
                    type: 'success',
                    title: i18n.t("hub:manage.avatarUpdated"),
                    message: i18n.t("hub:manage.avatarUpdatedMessage"),
                });
                queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
                // The hub's avatar rides along on the hub cards and its tournaments.
                queryClient.invalidateQueries({ queryKey: ['hubs'] });
            } else {
                setStatusModal({ type: 'error', title: i18n.t("hub:manage.uploadFailed"), message: i18n.t("hub:manage.uploadFailedMessage") });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: i18n.t("hub:manage.uploadFailed"), message: getErrorMessage(error) });
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const handleUpdateHub = async (name: string, description: string, isPublic: boolean) => {
        try {
            const response = await authenticatedFetch(ENDPOINTS.UPDATE_HUB, {
                method: 'POST',
                // Discord fields deliberately omitted (= null on the backend, which preserves
                // them) — they're managed on the Discord Integration screen.
                body: JSON.stringify({ id, name, description, isPublic }),
            });

            if (response.ok) {
                queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
                queryClient.invalidateQueries({ queryKey: ['hubs'] });
            } else {
                const text = await response.text();
                setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(text) || i18n.t("hub:manage.updateHubFailed") });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(error) });
        }
    };

    const handleDeleteHub = async () => {
        setIsDeleting(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DELETE_HUB(id), { method: 'DELETE' });
            if (response.ok) {
                setShowDeleteConfirm(false);
                setLeaveOnStatusClose(true);
                setStatusModal({ type: 'success', title: i18n.t("hub:manage.hubDeleted"), message: i18n.t("hub:manage.hubDeletedMessage") });
                queryClient.invalidateQueries({ queryKey: ['hubs'] });
            } else {
                setStatusModal({ type: 'error', title: i18n.t("common:error"), message: 'Failed to delete hub. Please try again.' });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(error) });
        } finally {
            setIsDeleting(false);
        }
    };

    const closeStatusModal = () => {
        setStatusModal(null);
        if (leaveOnStatusClose) {
            setLeaveOnStatusClose(false);
            navigate('/hubs', { replace: true });
        }
    };

    // react-query parks a query in fetchStatus 'paused' — not 'error' — when it can't reach the
    // network at all. Checked before isPending, or this renders a spinner that never resolves.
    if (hubQuery.fetchStatus === 'paused' && !hub) {
        return (
            <div>
                <PageHeader title={i18n.t("hub:manage.title")} showBack backTo={`/hub/${id}`} />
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

    if (hubQuery.isPending) {
        return (
            <div>
                <PageHeader title={i18n.t("hub:manage.title")} showBack backTo={`/hub/${id}`} />
                <div className="flex items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin text-primary" />
                </div>
            </div>
        );
    }

    if (hubQuery.isError || !hub) {
        return (
            <div>
                <PageHeader title={i18n.t("hub:manage.title")} showBack backTo={`/hub/${id}`} />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-destructive mt-4 text-center font-medium">
                        {hubQuery.error ? getErrorMessage(hubQuery.error) : i18n.t("hub:profile.hubNotFound")}
                    </p>
                    <Button onClick={() => hubQuery.refetch()} className="mt-6">{i18n.t("common:retry")}</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="pb-12">
            <PageHeader title={i18n.t("hub:manage.title")} showBack backTo={`/hub/${id}`} />

            <div className="px-6 max-w-5xl mx-auto">
                {/* Hub identity + avatar upload */}
                <div className="flex flex-col items-center py-6 mb-2">
                    <div className="relative">
                        <PlayerAvatar name={hubName} src={hubAvatarUrl} size="xl" className="w-20 h-20" />
                        {isOwner && (
                            <>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileChange}
                                    className="hidden"
                                    aria-hidden
                                    tabIndex={-1}
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={isUploadingAvatar}
                                    aria-label={i18n.t("web:copy.changeHubAvatar")}
                                    className="absolute -bottom-1 -right-1 bg-primary w-8 h-8 rounded-full flex items-center justify-center border-2 border-background text-white shadow-sm disabled:opacity-70"
                                >
                                    {isUploadingAvatar ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                                </button>
                            </>
                        )}
                    </div>
                    <p className="text-xl font-bold text-white text-center mt-3">{hubName}</p>
                </div>

                {/* Management menu — grouped cards. Two columns from lg, where one long column
                    would leave most of the viewport empty. */}
                <div className="grid gap-5 lg:grid-cols-2 items-start">
                    <section>
                        <SectionLabel icon={<Users size={15} />} title={i18n.t("hub:manage.sectionCommunity")} color={COLORS.info} />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl overflow-hidden">
                            <MenuItem
                                icon={<UserPlus size={17} />}
                                label={i18n.t("hub:manage.manageMembers")}
                                onClick={() => navigate(`/hub/${id}/members`)}
                            />
                            <MenuItem
                                icon={<Trophy size={17} />}
                                label={i18n.t("hub:manage.createTournament")}
                                onClick={() => setShowCreateTournamentModal(true)}
                                isLast
                            />
                        </div>
                    </section>

                    <section>
                        <SectionLabel icon={<Settings size={15} />} title={i18n.t("hub:manage.sectionSettings")} />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl overflow-hidden">
                            {isOwner && (
                                <MenuItem icon={<Pencil size={17} />} label={i18n.t("hub:manage.editHubInfo")} onClick={() => setShowEditModal(true)} />
                            )}
                            <MenuItem
                                icon={<Share2 size={17} />}
                                label={i18n.t("hub:manage.manageSocials")}
                                onClick={() => navigate(`/hub/${id}/socials`)}
                                isLast={!isOwner}
                            />
                            {isOwner && (
                                <MenuItem
                                    icon={<MessageCircle size={17} />}
                                    label="Discord"
                                    onClick={() => navigate(`/hub/${id}/discord`)}
                                    rightElement={
                                        discordWebhookUrl ? (
                                            <span className="flex flex-row items-center gap-1 bg-indigo-500/15 border border-indigo-500/30 px-2.5 py-1 rounded-full text-indigo-300">
                                                <Check size={11} />
                                                <span className="text-[10px] font-semibold uppercase tracking-wider">{i18n.t("hub:manage.connected")}</span>
                                            </span>
                                        ) : (
                                            <span className="bg-white/[0.05] border border-white/10 px-2.5 py-1 rounded-full">
                                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{i18n.t("hub:manage.off")}</span>
                                            </span>
                                        )
                                    }
                                />
                            )}
                            {isOwner && (
                                <MenuItem
                                    icon={<ShieldCheck size={17} />}
                                    label={i18n.t("hub:manage.verification")}
                                    onClick={() => setShowVerificationModal(true)}
                                    isLast
                                    rightElement={
                                        isVerified ? (
                                            <span className="flex flex-row items-center gap-1 bg-sky-500/15 border border-sky-500/30 px-2.5 py-1 rounded-full text-sky-300">
                                                <Check size={11} />
                                                <span className="text-[10px] font-semibold uppercase tracking-wider">{i18n.t("hub:manage.verified")}</span>
                                            </span>
                                        ) : verificationStatus === HubVerificationStatus.Pending ? (
                                            <span className="flex flex-row items-center gap-1 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-full text-amber-300">
                                                <Clock size={11} />
                                                <span className="text-[10px] font-semibold uppercase tracking-wider">{i18n.t("hub:manage.pending")}</span>
                                            </span>
                                        ) : verificationStatus === HubVerificationStatus.Rejected ? (
                                            <span className="flex flex-row items-center gap-1 bg-red-500/15 border border-red-500/30 px-2.5 py-1 rounded-full text-red-300">
                                                <X size={11} />
                                                <span className="text-[10px] font-semibold uppercase tracking-wider">{i18n.t("hub:manage.rejected")}</span>
                                            </span>
                                        ) : null
                                    }
                                />
                            )}
                        </div>
                    </section>

                    {isOwner && (
                        <section>
                            <SectionLabel icon={<LogOut size={15} />} title={i18n.t("hub:manage.sectionOwnerActions")} color={COLORS.destructive} />
                            <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl overflow-hidden">
                                <MenuItem
                                    icon={<Trash2 size={17} />}
                                    label={i18n.t("hub:manage.deleteHub")}
                                    onClick={() => setShowDeleteConfirm(true)}
                                    destructive
                                    showChevron={false}
                                    isLast
                                />
                            </div>
                        </section>
                    )}
                </div>
            </div>

            <EditHubModal
                visible={showEditModal}
                initialName={hub.name || hub.Name || ''}
                initialDescription={hub.description || hub.Description || ''}
                initialIsPublic={(hub.isPublic ?? hub.IsPublic) !== false}
                onClose={() => setShowEditModal(false)}
                onSave={handleUpdateHub}
            />

            <CreateTournamentModal
                visible={showCreateTournamentModal}
                onClose={() => setShowCreateTournamentModal(false)}
                hubId={id}
            />

            <RequestVerificationModal
                visible={showVerificationModal}
                hubId={id}
                isAlreadyVerified={isVerified}
                onClose={() => setShowVerificationModal(false)}
                onSubmitted={() => queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) })}
            />

            <ConfirmationModal
                visible={showDeleteConfirm}
                onClose={() => setShowDeleteConfirm(false)}
                onConfirm={handleDeleteHub}
                title={i18n.t("hub:manage.deleteHub")}
                message={i18n.t("hub:manage.deleteHubMessage")}
                confirmText={i18n.t("common:delete")}
                isDestructive
                isLoading={isDeleting}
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
