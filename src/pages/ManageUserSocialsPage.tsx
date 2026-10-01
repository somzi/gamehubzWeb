import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
    Facebook,
    Instagram,
    Link2,
    Loader2,
    MessageCircle,
    Plus,
    Send,
    Share2,
    Trash2,
    Twitch,
    Unlink,
    Youtube,
} from 'lucide-react';
import { SettingsWorkspace } from '../components/settings/SettingsWorkspace';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { SelectInput } from '../components/ui/SelectInput';
import { Toggle } from '../components/ui/Toggle';
import { EmptyState } from '../components/ui/EmptyState';
import { KickIcon } from '../components/icons/KickIcon';
import { StatusModal } from '../components/modals/StatusModal';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { useAuth } from '../context/AuthContext';
import { ENDPOINTS, authenticatedFetch } from '../lib/api';
import { COLORS } from '../lib/theme';
import { cn } from '../lib/utils';
import { SocialType } from '../types/auth';
import type { UserSocial } from '../types/auth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const DISCORD_BLURPLE = '#5865F2';

type StatusConfig = { type: 'success' | 'error' | 'info'; title: string; message: string };

/**
 * Discord is intentionally not an "add" option — it is connected via the OAuth card above, which
 * yields a real user id (the only thing that produces a working Discord link).
 */
const SOCIAL_TYPE_OPTIONS: { label: string; value: SocialType }[] = [
    { label: 'Instagram', value: SocialType.Instagram },
    { label: 'X (Twitter)', value: SocialType.X },
    { label: 'Facebook', value: SocialType.Facebook },
    { label: 'TikTok', value: SocialType.TikTok },
    { label: 'YouTube', value: SocialType.YouTube },
    { label: 'Telegram', value: SocialType.Telegram },
    { label: 'Twitch', value: SocialType.Twitch },
    { label: 'Kick', value: SocialType.Kick },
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
    [SocialType.Twitch]: <Twitch size={18} />,
    [SocialType.Kick]: <KickIcon size={18} />,
};

/**
 * Web port of gamehubz-mobile/src/screens/ManageUserSocialsScreen.tsx: the Discord bot link
 * (DM notifications) on top, the public social links below.
 *
 * Deviations from mobile, all deliberate:
 *  - The OAuth hand-off opens in a new tab rather than the system browser, and the "user came
 *    back" signal is a `visibilitychange`/`focus` listener instead of AppState — same intent
 *    (refetch the profile so the card flips to "connected"), same guard flag.
 *  - `Alert.alert` on removing a link becomes ConfirmationModal, per the porting rules.
 */
export default function ManageUserSocialsPage() {
    useTranslation();
    useDocumentTitle(i18n.t("hub:manage.manageSocials"));
    const { user, saveUserSocial, deleteUserSocial, refreshUser } = useAuth();

    const [newSocialType, setNewSocialType] = useState<SocialType | undefined>(undefined);
    const [newSocialUsername, setNewSocialUsername] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [removingId, setRemovingId] = useState<string | null>(null);
    const [pendingRemove, setPendingRemove] = useState<UserSocial | null>(null);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);

    // Discord bot link (OAuth runs in another tab; the backend does the whole exchange)
    const [isConnectingDiscord, setIsConnectingDiscord] = useState(false);
    const [isTogglingDm, setIsTogglingDm] = useState(false);
    const [isTogglingShow, setIsTogglingShow] = useState(false);
    const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);
    const [isDisconnecting, setIsDisconnecting] = useState(false);
    const awaitingDiscordLink = useRef(false);

    // When the user comes back from the OAuth tab mid-link, the callback has already stored the
    // link server-side — refetch the profile so the card flips to "connected".
    useEffect(() => {
        const onBack = () => {
            if (document.visibilityState !== 'visible') return;
            if (!awaitingDiscordLink.current) return;
            awaitingDiscordLink.current = false;
            refreshUser();
        };
        document.addEventListener('visibilitychange', onBack);
        window.addEventListener('focus', onBack);
        return () => {
            document.removeEventListener('visibilitychange', onBack);
            window.removeEventListener('focus', onBack);
        };
    }, [refreshUser]);

    const showDiscordError = useCallback((message: string) => {
        setStatusModal({ type: 'error', title: 'Discord', message });
    }, []);

    const handleConnectDiscord = async () => {
        if (isConnectingDiscord) return;
        setIsConnectingDiscord(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DISCORD_LINK_START);
            if (!response.ok) throw new Error(`DISCORD_LINK_START failed: ${response.status}`);
            const data = await response.json();
            const authorizeUrl = data.authorizeUrl || data.result?.authorizeUrl;
            if (!authorizeUrl) throw new Error('No authorize URL in response');

            awaitingDiscordLink.current = true;
            window.open(authorizeUrl, '_blank', 'noopener,noreferrer');
        } catch (error) {
            console.error('Error starting Discord link:', error);
            awaitingDiscordLink.current = false;
            showDiscordError(i18n.t("socials:startFailed"));
        } finally {
            setIsConnectingDiscord(false);
        }
    };

    const handleToggleDiscordDm = async (enabled: boolean) => {
        if (isTogglingDm) return;
        setIsTogglingDm(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DISCORD_DM_ENABLED, {
                method: 'PUT',
                body: JSON.stringify({ enabled }),
            });
            if (!response.ok) throw new Error(`DISCORD_DM_ENABLED failed: ${response.status}`);
            await refreshUser();
        } catch (error) {
            console.error('Error toggling Discord DMs:', error);
            showDiscordError(i18n.t("socials:dmUpdateFailed"));
        } finally {
            setIsTogglingDm(false);
        }
    };

    const handleToggleShowOnProfile = async (show: boolean) => {
        if (isTogglingShow) return;
        setIsTogglingShow(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DISCORD_SHOW_ON_PROFILE, {
                method: 'PUT',
                body: JSON.stringify({ show }),
            });
            if (!response.ok) throw new Error(`DISCORD_SHOW_ON_PROFILE failed: ${response.status}`);
            await refreshUser();
        } catch (error) {
            console.error('Error toggling Discord profile visibility:', error);
            showDiscordError(i18n.t("socials:visibilityUpdateFailed"));
        } finally {
            setIsTogglingShow(false);
        }
    };

    const handleDisconnectDiscord = async () => {
        if (isDisconnecting) return;
        setIsDisconnecting(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DISCORD_UNLINK, { method: 'DELETE' });
            if (!response.ok) throw new Error(`DISCORD_UNLINK failed: ${response.status}`);
            await refreshUser();
            setShowDisconnectConfirm(false);
        } catch (error) {
            console.error('Error disconnecting Discord:', error);
            showDiscordError(i18n.t("socials:unlinkFailed"));
        } finally {
            setIsDisconnecting(false);
        }
    };

    /** Legacy manual Discord entries may still exist, so its label stays resolvable. */
    const getSocialLabel = (type?: SocialType) => {
        if (type === SocialType.Discord) return 'Discord';
        return SOCIAL_TYPE_OPTIONS.find(opt => opt.value === type)?.label || 'Social';
    };

    const handleAddSocial = async () => {
        if (isSaving) return;
        if (!newSocialType) {
            setStatusModal({ type: 'error', title: i18n.t("socials:missingPlatform"), message: i18n.t("socials:missingPlatformMessage") });
            return;
        }
        if (!newSocialUsername.trim()) {
            setStatusModal({ type: 'error', title: i18n.t("socials:missingUsername"), message: i18n.t("socials:missingUsernameMessage") });
            return;
        }
        if (user?.userSocials?.some(s => s.socialType === newSocialType)) {
            setStatusModal({ type: 'error', title: i18n.t("socials:platformExists"), message: i18n.t("socials:platformExistsUser") });
            return;
        }

        setIsSaving(true);
        try {
            const success = await saveUserSocial({ socialType: newSocialType, username: newSocialUsername.trim() });
            if (success) {
                setNewSocialType(undefined);
                setNewSocialUsername('');
            } else {
                setStatusModal({ type: 'error', title: i18n.t("socials:failed"), message: i18n.t("socials:addFailed") });
            }
        } finally {
            setIsSaving(false);
        }
    };

    const handleConfirmRemove = async () => {
        const social = pendingRemove;
        setPendingRemove(null);
        if (!social?.id) return;
        setRemovingId(social.id);
        try {
            const success = await deleteUserSocial(social.id);
            if (!success) {
                setStatusModal({ type: 'error', title: i18n.t("socials:failed"), message: i18n.t("socials:removeFailed") });
            }
        } finally {
            setRemovingId(null);
        }
    };

    const socials = user?.userSocials || [];
    const isDiscordConnected = !!user?.discordUsername;

    return (
        <SettingsWorkspace>

            <div className="max-w-3xl">
                <h2 className="mb-8 text-2xl font-medium tracking-tight text-white">{i18n.t("settings:manageSocials")}</h2>
                {/* ─── Discord bot link — DM notifications, separate from the public links below ─── */}
                <section className="mb-6">
                    <h3 className="mb-4 text-base font-medium text-slate-200">Discord</h3>
                    <div className="border-b border-white/10 pb-7">
                        <div className="flex flex-row items-center gap-3">
                            <span
                                className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center border"
                                style={{
                                    backgroundColor: 'rgba(88,101,242,0.1)',
                                    borderColor: 'rgba(88,101,242,0.2)',
                                    color: DISCORD_BLURPLE,
                                }}
                            >
                                <MessageCircle size={18} />
                            </span>
                            <div className="flex-1 min-w-0">
                                {isDiscordConnected ? (
                                    <>
                                        <p className="text-sm font-bold text-white">{i18n.t("socials:discordConnected")}</p>
                                        <p className="text-xs text-slate-500 truncate">@{user?.discordUsername}</p>
                                    </>
                                ) : (
                                    <>
                                        <p className="text-sm font-bold text-white">{i18n.t("socials:connectDiscord")}</p>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            {i18n.t("socials:connectDiscordHint")}{' '}</p>
                                    </>
                                )}
                            </div>
                            {isDiscordConnected && (
                                <button
                                    type="button"
                                    onClick={() => setShowDisconnectConfirm(true)}
                                    disabled={isDisconnecting}
                                    aria-label={i18n.t("socials:disconnectDiscord")}
                                    className={cn(
                                        'w-9 h-9 shrink-0 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20 text-destructive',
                                        isDisconnecting && 'opacity-50',
                                    )}
                                >
                                    <Unlink size={16} />
                                </button>
                            )}
                        </div>

                        {isDiscordConnected ? (
                            <>
                                <div className="flex flex-row items-center justify-between mt-4 pt-4 border-t border-white/5">
                                    <div className="flex-1 pr-3">
                                        <p className="text-sm font-bold text-white">{i18n.t("socials:dmNotifications")}</p>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            {i18n.t("socials:dmNotificationsHint")}{' '}</p>
                                    </div>
                                    <Toggle
                                        size="sm"
                                        value={user?.discordDmEnabled !== false}
                                        onValueChange={handleToggleDiscordDm}
                                        disabled={isTogglingDm}
                                        activeColor={DISCORD_BLURPLE}
                                        label={i18n.t("socials:dmNotifications")}
                                    />
                                </div>
                                <div className="flex flex-row items-center justify-between mt-3 pt-3 border-t border-white/5">
                                    <div className="flex-1 pr-3">
                                        <p className="text-sm font-bold text-white">{i18n.t("socials:showOnProfile")}</p>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            {i18n.t("socials:showOnProfileHint")}{' '}</p>
                                    </div>
                                    <Toggle
                                        size="sm"
                                        value={user?.discordShowOnProfile !== false}
                                        onValueChange={handleToggleShowOnProfile}
                                        disabled={isTogglingShow}
                                        activeColor={DISCORD_BLURPLE}
                                        label={i18n.t("web:copy.showDiscord")}
                                    />
                                </div>
                            </>
                        ) : (
                            <div className="mt-3">
                                <Button
                                    onClick={handleConnectDiscord}
                                    variant="outline"
                                    size="sm"
                                    disabled={isConnectingDiscord}
                                    loading={isConnectingDiscord}
                                    className="gap-2"
                                >
                                    <MessageCircle size={16} />
                                    <span className="text-white font-bold">{i18n.t("socials:connectDiscord")}</span>
                                </Button>
                            </div>
                        )}
                    </div>
                </section>

                {/* ─── Connected Accounts ─── */}
                <section className="mb-6">
                    <h3 className="mb-4 text-base font-medium text-slate-200">{i18n.t("socials:connectedAccounts")}</h3>

                    {socials.length > 0 ? (
                        <div className="divide-y divide-white/10 border-y border-white/10">
                            {socials.map(social => (
                                <div
                                    key={social.socialType ?? social.id}
                                    className="flex items-center justify-between gap-5 py-4"
                                >
                                    <div className="flex flex-row items-center gap-3 min-w-0">
                                        <span className="w-10 h-10 shrink-0 rounded-xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 text-indigo-400">
                                            {SOCIAL_ICONS[social.socialType as number] ?? <Link2 size={18} />}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-white">{getSocialLabel(social.socialType)}</p>
                                            <p className="text-xs text-slate-500 truncate">@{social.username}</p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setPendingRemove(social)}
                                        disabled={removingId === social.id}
                                        aria-label={i18n.t("web:copy.removeNamed", { name: getSocialLabel(social.socialType) })}
                                        className={cn(
                                            'w-9 h-9 shrink-0 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20 text-destructive',
                                            removingId === social.id && 'opacity-50',
                                        )}
                                    >
                                        {removingId === social.id
                                            ? <Loader2 size={16} className="animate-spin" />
                                            : <Trash2 size={16} />}
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <EmptyState
                            icon={<Share2 size={26} />}
                            color={COLORS.info}
                            title={i18n.t("socials:noAccountsYet")}
                            description={i18n.t("socials:addYourLinksHint")}
                        />
                    )}
                </section>

                {/* ─── Add New Account ─── */}
                <section className="mb-8">
                    <h3 className="mb-4 text-base font-medium text-slate-200">{i18n.t("socials:addAccount")}</h3>
                    <div className="border-b border-white/10 pb-7">
                        <SelectInput
                            placeholder={i18n.t("match:stream.selectPlatform")}
                            options={SOCIAL_TYPE_OPTIONS}
                            value={newSocialType}
                            onSelect={setNewSocialType}
                            className="mb-3"
                        />

                        {newSocialType !== undefined && (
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
                            disabled={newSocialType === undefined || !newSocialUsername || isSaving}
                            loading={isSaving}
                            className="gap-2"
                        >
                            <Plus size={16} />
                            <span className="text-white font-bold">{i18n.t("socials:addAccount")}</span>
                        </Button>
                    </div>
                </section>
            </div>

            <StatusModal
                visible={!!statusModal}
                onClose={() => setStatusModal(null)}
                type={statusModal?.type}
                title={statusModal?.title ?? ''}
                message={statusModal?.message ?? ''}
            />

            <ConfirmationModal
                visible={!!pendingRemove}
                onClose={() => setPendingRemove(null)}
                onConfirm={handleConfirmRemove}
                title={i18n.t("socials:removeTitle")}
                message={i18n.t("socials:removeUserMessage", { platform: getSocialLabel(pendingRemove?.socialType) })}
                confirmText={i18n.t("common:remove")}
                isDestructive
            />

            <ConfirmationModal
                visible={showDisconnectConfirm}
                onClose={() => setShowDisconnectConfirm(false)}
                onConfirm={handleDisconnectDiscord}
                title={i18n.t("socials:disconnectDiscord")}
                message={i18n.t("web:copy.disconnectDiscord", { name: user?.discordUsername || '' })}
                confirmText={i18n.t("socials:disconnect")}
                cancelText={i18n.t("common:cancel")}
                isDestructive
                isLoading={isDisconnecting}
            />
        </SettingsWorkspace>
    );
}
