import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Bell, Link2, Loader2, MessageCircle, WifiOff } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { SectionLabel } from '../components/ui/SectionLabel';
import { Toggle } from '../components/ui/Toggle';
import { StatusModal } from '../components/modals/StatusModal';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import { cn } from '../lib/utils';
import { hubKeys, useHubDetails } from '../hooks/useHubProfile';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type StatusConfig = { type: 'success' | 'error' | 'info'; title: string; message: string };

const DISCORD_BLURPLE = '#5865F2';

// Mirrors the backend's DiscordNotificationSettings JSON (Hub.DiscordNotificationSettings).
// Missing keys default to ON on both sides.
interface DiscordNotificationSettings {
    registrationOpened: boolean;
    registrationClosed: boolean;
    tournamentStarted: boolean;
    matchApproved: boolean;
    matchReverted: boolean;
    tournamentFinished: boolean;
}

const DEFAULT_DISCORD_SETTINGS: DiscordNotificationSettings = {
    registrationOpened: true,
    registrationClosed: true,
    tournamentStarted: true,
    matchApproved: true,
    matchReverted: true,
    tournamentFinished: true,
};

const DISCORD_EVENTS: { key: keyof DiscordNotificationSettings; label: string; description: string }[] = [
    { key: 'registrationOpened', get label() { return i18n.t("hub:discord.eventRegistrationOpened"); }, get description() { return i18n.t("hub:discord.eventRegistrationOpenedDesc"); } },
    { key: 'registrationClosed', get label() { return i18n.t("hub:discord.eventRegistrationClosed"); }, get description() { return i18n.t("hub:discord.eventRegistrationClosedDesc"); } },
    { key: 'tournamentStarted', get label() { return i18n.t("hub:discord.eventTournamentStarted"); }, get description() { return i18n.t("hub:discord.eventTournamentStartedDesc"); } },
    { key: 'matchApproved', get label() { return i18n.t("hub:discord.eventMatchApproved"); }, get description() { return i18n.t("hub:discord.eventMatchApprovedDesc"); } },
    { key: 'matchReverted', get label() { return i18n.t("hub:discord.eventMatchReverted"); }, get description() { return i18n.t("hub:discord.eventMatchRevertedDesc"); } },
    { key: 'tournamentFinished', get label() { return i18n.t("hub:discord.eventTournamentFinished"); }, get description() { return i18n.t("hub:discord.eventTournamentFinishedDesc"); } },
];

const DISCORD_WEBHOOK_URL_PATTERN = /^https:\/\/(ptb\.|canary\.)?discord(app)?\.com\/api\/webhooks\//i;

function parseDiscordSettings(json?: string | null): DiscordNotificationSettings {
    if (!json) return { ...DEFAULT_DISCORD_SETTINGS };
    try {
        return { ...DEFAULT_DISCORD_SETTINGS, ...JSON.parse(json) };
    } catch {
        return { ...DEFAULT_DISCORD_SETTINGS };
    }
}

/**
 * Web port of gamehubz-mobile/src/screens/ManageHubDiscordScreen.tsx.
 *
 * Deviations from mobile, all deliberate:
 *  - The screen's own fetch becomes the shared `useHubDetails` query. Its result seeds the form
 *    once per hub — a background refetch must not overwrite a webhook the owner is mid-edit.
 *  - Webhook and events sit side by side from lg instead of stacking.
 */
export default function ManageHubDiscordPage() {
    useTranslation();
    useDocumentTitle(i18n.t("hub:discord.title"));
    const { id = '' } = useParams();
    const queryClient = useQueryClient();

    const [isSaving, setIsSaving] = useState(false);
    const [webhookUrl, setWebhookUrl] = useState('');
    const [settings, setSettings] = useState<DiscordNotificationSettings>({ ...DEFAULT_DISCORD_SETTINGS });
    const [webhookUrlError, setWebhookUrlError] = useState<string | null>(null);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);

    const hubQuery = useHubDetails(id);
    const hub = hubQuery.data;

    const seededFor = useRef<string | null>(null);
    useEffect(() => {
        if (!hub || seededFor.current === id) return;
        seededFor.current = id;
        setWebhookUrl(hub.discordWebhookUrl || hub.DiscordWebhookUrl || '');
        setSettings(parseDiscordSettings(hub.discordNotificationSettings ?? hub.DiscordNotificationSettings));
    }, [hub, id]);

    const toggleEvent = (key: keyof DiscordNotificationSettings, value: boolean) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    const handleSave = async () => {
        if (isSaving || !hub) return;

        const trimmed = webhookUrl.trim();
        if (trimmed && !DISCORD_WEBHOOK_URL_PATTERN.test(trimmed)) {
            setWebhookUrlError(i18n.t("hub:discord.webhookMustStartWith"));
            return;
        }
        setWebhookUrlError(null);

        setIsSaving(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.UPDATE_HUB, {
                method: 'POST',
                // UpdateHub unconditionally overwrites name/description/isPublic, so the fetched
                // values are echoed back alongside the Discord fields.
                body: JSON.stringify({
                    id,
                    name: hub.name || hub.Name || '',
                    description: hub.description || hub.Description || '',
                    isPublic: (hub.isPublic ?? hub.IsPublic) !== false,
                    // Empty string = explicit clear (null would mean "not sent" and preserve it)
                    discordWebhookUrl: trimmed,
                    discordNotificationSettings: JSON.stringify(settings),
                }),
            });

            if (response.ok) {
                queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
                setStatusModal({
                    type: 'success',
                    title: i18n.t("hub:discord.settingsSaved"),
                    message: trimmed
                        ? i18n.t("hub:discord.savedOn")
                        : i18n.t("hub:discord.savedOff"),
                });
            } else {
                setStatusModal({
                    type: 'error',
                    title: i18n.t("hub:discord.saveFailed"),
                    message: i18n.t("hub:discord.saveFailedMessage"),
                });
            }
        } catch (error) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(error) });
        } finally {
            setIsSaving(false);
        }
    };

    if (hubQuery.fetchStatus === 'paused' && !hub) {
        return (
            <div>
                <PageHeader title={i18n.t("hub:discord.title")} showBack backTo={`/hub/${id}/manage`} />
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
                <PageHeader title={i18n.t("hub:discord.title")} showBack backTo={`/hub/${id}/manage`} />
                <div className="flex items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin" style={{ color: DISCORD_BLURPLE }} />
                </div>
            </div>
        );
    }

    if (hubQuery.isError || !hub) {
        return (
            <div>
                <PageHeader title={i18n.t("hub:discord.title")} showBack backTo={`/hub/${id}/manage`} />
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
            <PageHeader title={i18n.t("hub:discord.title")} showBack backTo={`/hub/${id}/manage`} />

            <div className="px-6 pt-4 max-w-5xl mx-auto">
                <div className="bg-indigo-500/[0.06] border border-indigo-500/15 rounded-2xl p-5 mb-6">
                    <div className="flex flex-row items-center gap-3">
                        <span
                            className="w-12 h-12 rounded-2xl flex items-center justify-center bg-indigo-500/15 shrink-0"
                            style={{ color: DISCORD_BLURPLE }}
                        >
                            <MessageCircle size={24} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <p className="text-white font-semibold text-base">{i18n.t("hub:discord.hubAnnouncements")}</p>
                            <p className="text-slate-400 text-xs mt-0.5 leading-4">
                                {i18n.t("hub:discord.hubAnnouncementsHint")}{' '}</p>
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2 items-start">
                    <section>
                        <SectionLabel icon={<Link2 size={15} />} title={i18n.t("hub:discord.sectionWebhook")} color={DISCORD_BLURPLE} />
                        <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-4">
                            <label htmlFor="discord-webhook" className="block text-white font-bold text-sm mb-1">
                                {i18n.t("hub:discord.webhookUrl")}{' '}</label>
                            <p className="text-slate-500 text-xs mb-3 leading-4">
                                {i18n.t("web:copy.discordWebhookHelp")}{' '}</p>
                            <input
                                id="discord-webhook"
                                type="url"
                                value={webhookUrl}
                                onChange={e => {
                                    setWebhookUrl(e.target.value);
                                    if (webhookUrlError) setWebhookUrlError(null);
                                }}
                                placeholder="https://discord.com/api/webhooks/..."
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                className={cn(
                                    'w-full bg-white/[0.03] p-3.5 rounded-2xl text-white border text-sm outline-none placeholder:text-[#334155]',
                                    webhookUrlError ? 'border-red-500/50' : 'border-white/[0.06] focus:border-indigo-500/40',
                                )}
                            />
                            {webhookUrlError && <p className="text-red-400 text-xs mt-1.5">{webhookUrlError}</p>}
                            <p className="text-slate-600 text-[11px] mt-2.5">
                                {i18n.t("hub:discord.clearToDisable")}{' '}</p>
                        </div>
                    </section>

                    {webhookUrl.trim().length > 0 && (
                        <section>
                            <SectionLabel icon={<Bell size={15} />} title={i18n.t("hub:discord.sectionEvents")} color={DISCORD_BLURPLE} />
                            <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl px-4 py-1">
                                {DISCORD_EVENTS.map((event, index) => (
                                    <div
                                        key={event.key}
                                        className={cn(
                                            'flex flex-row items-center justify-between py-3 gap-3',
                                            index < DISCORD_EVENTS.length - 1 && 'border-b border-white/5',
                                        )}
                                    >
                                        <div className="flex-1 min-w-0">
                                            <p className="text-white font-semibold text-sm">{event.label}</p>
                                            <p className="text-slate-500 text-xs mt-0.5">{event.description}</p>
                                        </div>
                                        <Toggle
                                            size="sm"
                                            value={settings[event.key]}
                                            onValueChange={value => toggleEvent(event.key, value)}
                                            activeColor={DISCORD_BLURPLE}
                                            label={event.label}
                                        />
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>

                <Button onClick={handleSave} loading={isSaving} className="w-full h-14 rounded-2xl mt-6 lg:max-w-sm">
                    {i18n.t("hub:discord.saveChanges")}{' '}</Button>
            </div>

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
