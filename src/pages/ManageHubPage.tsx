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
    useDocumentTitle(hubTitleName ? `Manage · ${hubTitleName}` : 'Manage Hub');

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
                title: 'File Too Large',
                message: `Maximum allowed image size is ${formatFileSize(MAX_FILE_SIZE)}. Your image is ${formatFileSize(file.size)}.`,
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
                    title: 'Hub Avatar Updated',
                    message: 'Hub profile picture has been updated successfully.',
                });
                queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
                // The hub's avatar rides along on the hub cards and its tournaments.
                queryClient.invalidateQueries({ queryKey: ['hubs'] });
            } else {
                setStatusModal({ type: 'error', title: 'Upload Failed', message: 'Failed to update hub profile picture' });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: 'Upload Failed', message: getErrorMessage(error) });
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
                setStatusModal({ type: 'error', title: 'Error', message: getErrorMessage(text) || 'Failed to update hub.' });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: 'Error', message: getErrorMessage(error) });
        }
    };

    const handleDeleteHub = async () => {
        setIsDeleting(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DELETE_HUB(id), { method: 'DELETE' });
            if (response.ok) {
                setShowDeleteConfirm(false);
                setLeaveOnStatusClose(true);
                setStatusModal({ type: 'success', title: 'Hub Deleted', message: 'The hub has been successfully deleted.' });
                queryClient.invalidateQueries({ queryKey: ['hubs'] });
            } else {
                setStatusModal({ type: 'error', title: 'Error', message: 'Failed to delete hub. Please try again.' });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: 'Error', message: getErrorMessage(error) });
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
                <PageHeader title="Manage Hub" showBack backTo={`/hub/${id}`} />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <div className="w-16 h-16 rounded-3xl bg-amber-500/10 flex items-center justify-center mb-4">
                        <WifiOff size={28} className="text-warning" />
                    </div>
                    <p className="text-sm text-amber-400 text-center font-semibold mb-1">You appear to be offline</p>
                    <p className="text-xs text-slate-600 text-center">This hub will load as soon as the connection is back.</p>
                </div>
            </div>
        );
    }

    if (hubQuery.isPending) {
        return (
            <div>
                <PageHeader title="Manage Hub" showBack backTo={`/hub/${id}`} />
                <div className="flex items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin text-primary" />
                </div>
            </div>
        );
    }

    if (hubQuery.isError || !hub) {
        return (
            <div>
                <PageHeader title="Manage Hub" showBack backTo={`/hub/${id}`} />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-destructive mt-4 text-center font-medium">
                        {hubQuery.error ? getErrorMessage(hubQuery.error) : 'Hub not found'}
                    </p>
                    <Button onClick={() => hubQuery.refetch()} className="mt-6">Retry</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="pb-12">
            <PageHeader title="Manage Hub" showBack backTo={`/hub/${id}`} />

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
                                    aria-label="Change hub avatar"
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
                        <SectionLabel icon={<Users size={15} />} title="Community" color={COLORS.info} />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl overflow-hidden">
                            <MenuItem
                                icon={<UserPlus size={17} />}
                                label="Manage Members"
                                onClick={() => navigate(`/hub/${id}/members`)}
                            />
                            <MenuItem
                                icon={<Trophy size={17} />}
                                label="Create Tournament"
                                onClick={() => setShowCreateTournamentModal(true)}
                                isLast
                            />
                        </div>
                    </section>

                    <section>
                        <SectionLabel icon={<Settings size={15} />} title="Hub Settings" />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl overflow-hidden">
                            {isOwner && (
                                <MenuItem icon={<Pencil size={17} />} label="Edit Hub Info" onClick={() => setShowEditModal(true)} />
                            )}
                            <MenuItem
                                icon={<Share2 size={17} />}
                                label="Manage Socials"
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
                                                <span className="text-[10px] font-black uppercase tracking-wider">Connected</span>
                                            </span>
                                        ) : (
                                            <span className="bg-white/[0.05] border border-white/10 px-2.5 py-1 rounded-full">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Off</span>
                                            </span>
                                        )
                                    }
                                />
                            )}
                            {isOwner && (
                                <MenuItem
                                    icon={<ShieldCheck size={17} />}
                                    label="Verification"
                                    onClick={() => setShowVerificationModal(true)}
                                    isLast
                                    rightElement={
                                        isVerified ? (
                                            <span className="flex flex-row items-center gap-1 bg-sky-500/15 border border-sky-500/30 px-2.5 py-1 rounded-full text-sky-300">
                                                <Check size={11} />
                                                <span className="text-[10px] font-black uppercase tracking-wider">Verified</span>
                                            </span>
                                        ) : verificationStatus === HubVerificationStatus.Pending ? (
                                            <span className="flex flex-row items-center gap-1 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-full text-amber-300">
                                                <Clock size={11} />
                                                <span className="text-[10px] font-black uppercase tracking-wider">Pending</span>
                                            </span>
                                        ) : verificationStatus === HubVerificationStatus.Rejected ? (
                                            <span className="flex flex-row items-center gap-1 bg-red-500/15 border border-red-500/30 px-2.5 py-1 rounded-full text-red-300">
                                                <X size={11} />
                                                <span className="text-[10px] font-black uppercase tracking-wider">Rejected</span>
                                            </span>
                                        ) : null
                                    }
                                />
                            )}
                        </div>
                    </section>

                    {isOwner && (
                        <section>
                            <SectionLabel icon={<LogOut size={15} />} title="Owner Actions" color={COLORS.destructive} />
                            <div className="bg-white/[0.02] border border-white/[0.05] rounded-3xl overflow-hidden">
                                <MenuItem
                                    icon={<Trash2 size={17} />}
                                    label="Delete Hub"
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
                title="Delete Hub"
                message="Are you sure you want to delete this hub? This action is permanent and cannot be undone."
                confirmText="Delete"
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
