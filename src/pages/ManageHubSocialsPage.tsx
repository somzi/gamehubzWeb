import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    AlertCircle,
    Facebook,
    Instagram,
    Link2,
    Loader2,
    MessageCircle,
    Plus,
    PlusCircle,
    Send,
    Share2,
    Trash2,
    WifiOff,
    Youtube,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { SectionLabel } from '../components/ui/SectionLabel';
import { SelectInput } from '../components/ui/SelectInput';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { StatusModal } from '../components/modals/StatusModal';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import { COLORS } from '../lib/theme';
import { hubKeys, useHubDetails } from '../hooks/useHubProfile';
import { SocialType } from '../types/auth';
import type { HubSocialItem } from '../types/hub';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type StatusConfig = { type: 'success' | 'error' | 'info'; title: string; message: string };

/** The platforms a hub can list, in the mobile screen's order. Twitch/Kick are player-only. */
const SOCIAL_TYPE_OPTIONS: { label: string; value: SocialType }[] = [
    { label: 'Instagram', value: SocialType.Instagram },
    { label: 'X (Twitter)', value: SocialType.X },
    { label: 'Facebook', value: SocialType.Facebook },
    { label: 'TikTok', value: SocialType.TikTok },
    { label: 'YouTube', value: SocialType.YouTube },
    { label: 'Discord', value: SocialType.Discord },
    { label: 'Telegram', value: SocialType.Telegram },
];

/** Ionicons logo-* → lucide, with the two lucide has no mark for kept as their glyphs. */
const SOCIAL_ICONS: Record<number, ReactNode> = {
    [SocialType.Instagram]: <Instagram size={18} />,
    [SocialType.X]: <span className="text-base font-semibold leading-none">𝕏</span>,
    [SocialType.Facebook]: <Facebook size={18} />,
    [SocialType.TikTok]: <span className="text-base font-semibold leading-none">♪</span>,
    [SocialType.YouTube]: <Youtube size={18} />,
    [SocialType.Discord]: <MessageCircle size={18} />,
    [SocialType.Telegram]: <Send size={17} />,
};

const getSocialLabel = (type?: number) =>
    SOCIAL_TYPE_OPTIONS.find(opt => opt.value === type)?.label || 'Social';

/**
 * Web port of gamehubz-mobile/src/screens/ManageHubSocialsScreen.tsx.
 *
 * Deviations from mobile, all deliberate:
 *  - The screen's own fetch of GET /api/Hub/{id} becomes the shared `useHubDetails` query, so the
 *    socials shown on the hub profile update the moment one is added or removed here.
 *  - The remove `Alert.alert` becomes a ConfirmationModal; the result alerts stay StatusModals.
 *  - The list and the add form sit side by side from lg instead of stacking forever.
 */
export default function ManageHubSocialsPage() {
    useTranslation();
    useDocumentTitle(i18n.t("web:copy.hubSocials"));
    const { id = '' } = useParams();
    const queryClient = useQueryClient();

    const [newSocialType, setNewSocialType] = useState<SocialType | undefined>(undefined);
    const [newSocialUsername, setNewSocialUsername] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isRemoving, setIsRemoving] = useState(false);
    const [pendingRemoval, setPendingRemoval] = useState<HubSocialItem | null>(null);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);

    const hubQuery = useHubDetails(id);
    const hubSocials: HubSocialItem[] = hubQuery.data?.hubSocials || hubQuery.data?.HubSocials || [];

    const handleAddSocial = async () => {
        if (!newSocialType) {
            setStatusModal({ type: 'error', title: i18n.t("socials:missingPlatform"), message: i18n.t("socials:missingPlatformMessage") });
            return;
        }
        if (!newSocialUsername.trim()) {
            setStatusModal({ type: 'error', title: i18n.t("socials:missingUsername"), message: i18n.t("socials:missingUsernameMessage") });
            return;
        }
        if (hubSocials.some(s => (s.socialType ?? s.SocialType ?? s.type) === newSocialType)) {
            setStatusModal({ type: 'error', title: i18n.t("socials:platformExists"), message: i18n.t("socials:platformExistsHub") });
            return;
        }

        setIsSaving(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.HUB_SOCIAL, {
                method: 'POST',
                body: JSON.stringify({
                    id: null,
                    username: newSocialUsername.trim(),
                    type: newSocialType,
                    hubId: id,
                }),
            });

            if (response.ok) {
                setNewSocialType(undefined);
                setNewSocialUsername('');
                await queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
                setStatusModal({ type: 'success', title: i18n.t("common:success"), message: i18n.t("socials:addedSuccess") });
            } else {
                setStatusModal({ type: 'error', title: i18n.t("socials:failed"), message: i18n.t("socials:addFailed") });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(error) });
        } finally {
            setIsSaving(false);
        }
    };

    const handleConfirmRemove = async () => {
        const social = pendingRemoval;
        const socialId = social?.id || social?.Id;
        if (!socialId) return;

        setIsRemoving(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DELETE_HUB_SOCIAL(socialId), { method: 'DELETE' });
            if (response.ok) {
                await queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
                setPendingRemoval(null);
            } else {
                setStatusModal({ type: 'error', title: i18n.t("socials:failed"), message: i18n.t("socials:removeFailed") });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(error) });
        } finally {
            setIsRemoving(false);
        }
    };

    if (hubQuery.fetchStatus === 'paused' && !hubQuery.data) {
        return (
            <div>
                <PageHeader title={i18n.t("socials:manageHubSocials")} showBack backTo={`/hub/${id}/manage`} />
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
                <PageHeader title={i18n.t("socials:manageHubSocials")} showBack backTo={`/hub/${id}/manage`} />
                <div className="flex items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin text-primary" />
                </div>
            </div>
        );
    }

    if (hubQuery.isError) {
        return (
            <div>
                <PageHeader title={i18n.t("socials:manageHubSocials")} showBack backTo={`/hub/${id}/manage`} />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-destructive mt-4 text-center font-medium">{getErrorMessage(hubQuery.error)}</p>
                    <Button onClick={() => hubQuery.refetch()} className="mt-6">{i18n.t("common:retry")}</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="pb-12">
            <PageHeader title={i18n.t("socials:manageHubSocials")} showBack backTo={`/hub/${id}/manage`} />

            <div className="px-4 py-6 max-w-5xl mx-auto grid gap-6 lg:grid-cols-2 items-start">
                <section>
                    <SectionLabel icon={<Share2 size={15} />} title={i18n.t("socials:socialAccounts")} color={COLORS.warning} />

                    {hubSocials.length > 0 ? (
                        <div className="flex flex-col gap-3">
                            {hubSocials.map((social, index) => {
                                const socialType = social.socialType ?? social.SocialType ?? social.type;
                                const username = social.username || social.Username;
                                return (
                                    <div
                                        key={social.id || social.Id || socialType || index}
                                        className="flex flex-row items-center justify-between gap-3 p-4 bg-card rounded-2xl border border-white/[0.06]"
                                    >
                                        <div className="flex flex-row items-center gap-3 min-w-0">
                                            <span className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center border border-warning/20 text-warning shrink-0">
                                                {(socialType !== undefined && SOCIAL_ICONS[socialType]) || <Link2 size={18} />}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-white truncate">{getSocialLabel(socialType)}</p>
                                                <p className="text-xs text-slate-500 truncate">@{username}</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setPendingRemoval(social)}
                                            aria-label={i18n.t("web:copy.removeNamed", { name: getSocialLabel(socialType) })}
                                            className="w-9 h-9 shrink-0 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20 text-destructive hover:bg-red-500/15 transition-colors"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <EmptyState
                            icon={<Share2 size={26} />}
                            color={COLORS.warning}
                            title={i18n.t("socials:noAccountsYet")}
                            description={i18n.t("socials:addHubLinksHint")}
                        />
                    )}
                </section>

                <section>
                    <SectionLabel icon={<PlusCircle size={15} />} title={i18n.t("socials:addAccount")} />
                    <div className="p-4 bg-card rounded-2xl border border-white/[0.06]">
                        <SelectInput
                            placeholder={i18n.t("match:stream.selectPlatform")}
                            options={SOCIAL_TYPE_OPTIONS}
                            value={newSocialType}
                            onSelect={setNewSocialType}
                            className="mb-3"
                        />

                        {newSocialType && (
                            <div className="mb-3">
                                <Input
                                    placeholder={i18n.t("socials:usernameHandle")}
                                    value={newSocialUsername}
                                    onChange={e => setNewSocialUsername(e.target.value)}
                                />
                            </div>
                        )}

                        <Button
                            onClick={handleAddSocial}
                            variant="outline"
                            size="sm"
                            disabled={!newSocialType || !newSocialUsername}
                            loading={isSaving}
                            className="w-full"
                        >
                            <span className="flex flex-row items-center gap-2">
                                <Plus size={16} />
                                {i18n.t("socials:addAccount")}{' '}</span>
                        </Button>
                    </div>
                </section>
            </div>

            <ConfirmationModal
                visible={!!pendingRemoval}
                onClose={() => setPendingRemoval(null)}
                onConfirm={handleConfirmRemove}
                title={i18n.t("socials:removeTitle")}
                message={i18n.t("socials:removeHubMessage", { platform: getSocialLabel(
                    pendingRemoval?.socialType ?? pendingRemoval?.SocialType ?? pendingRemoval?.type,
                ) })}
                confirmText={i18n.t("common:remove")}
                isDestructive
                isLoading={isRemoving}
            />

            <StatusModal
                visible={!!statusModal}
                onClose={() => setStatusModal(null)}
                type={statusModal?.type}
                title={statusModal?.title ?? ''}
                message={statusModal?.message ?? ''}
            />
        </div>
    );
}
