import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { SettingsWorkspace } from '../components/settings/SettingsWorkspace';
import { ProfileSettingsForm } from './UpdateProfilePage';
import { Toggle } from '../components/ui/Toggle';
import { SegmentedToggle } from '../components/ui/SegmentedToggle';
import { useThemeMode } from '../lib/themeMode';
import type { ThemeMode } from '../lib/themeMode';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { StatusModal } from '../components/modals/StatusModal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/useLanguage';
import { authenticatedFetch, ENDPOINTS } from '../lib/api';
import type { NotificationSettings } from '../types/social';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type StatusConfig = { type: 'success' | 'error' | 'info'; title: string; message: string };
type Confirm = 'logout' | 'delete' | null;

export default function SettingsPage() {
    const { t } = useTranslation('settings');
    const { t: tc } = useTranslation('common');
    const { t: tw } = useTranslation('web');
    useDocumentTitle(t('title'));
    const [params] = useSearchParams();
    const section = params.get('section') || 'profile';
    const { logout, deleteAccount } = useAuth();
    const { options, language, change } = useLanguage();
    const [themeMode, setThemeMode] = useThemeMode();

    const [confirm, setConfirm] = useState<Confirm>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);
    const [notificationError, setNotificationError] = useState(false);
    const [notificationLoading, setNotificationLoading] = useState(true);
    const [notificationRetry, setNotificationRetry] = useState(0);

    // Load real preferences; do not guess a toggle state while the request is pending.
    const [notificationSettings, setNotificationSettings] = useState<NotificationSettings | null>(null);
    const [isSavingNotifications, setIsSavingNotifications] = useState(false);

    useEffect(() => {
        let cancelled = false;
        setNotificationLoading(true);
        setNotificationError(false);
        (async () => {
            try {
                const response = await authenticatedFetch(ENDPOINTS.NOTIFICATION_SETTINGS);
                if (!response.ok) throw new Error(tc('unexpectedError'));
                const data = (await response.json()) as NotificationSettings;
                if (!cancelled) setNotificationSettings(data);
            } catch { if (!cancelled) setNotificationError(true); }
            finally { if (!cancelled) setNotificationLoading(false); }
        })();
        return () => { cancelled = true; };
    }, [notificationRetry]);

    const handleToggleModeratedChats = async (enabled: boolean) => {
        if (isSavingNotifications || !notificationSettings) return;
        const previous = notificationSettings;
        setNotificationSettings({ ...previous, moderatedChatNotifications: enabled });
        setIsSavingNotifications(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.NOTIFICATION_SETTINGS, {
                method: 'PUT',
                body: JSON.stringify({ ...previous, moderatedChatNotifications: enabled }),
            });
            if (!response.ok) throw new Error(t('notifications.saveFailedTitle'));
        } catch {
            setNotificationSettings(previous);
            setStatusModal({ type: 'error', title: t('notifications.saveFailedTitle'), message: t('notifications.saveFailedMessage') });
        } finally { setIsSavingNotifications(false); }
    };

    const handleDeleteAccount = async () => {
        setIsDeleting(true);
        try {
            const success = await deleteAccount();
            setConfirm(null);
            setStatusModal(success
                ? { type: 'success', title: t('deleteSuccess.title'), message: t('deleteSuccess.message') }
                : { type: 'error', title: t('deleteFailed.title'), message: t('deleteFailed.message') });
        } finally { setIsDeleting(false); }
    };

    return (
        <SettingsWorkspace>
            {![ 'notifications', 'preferences', 'support', 'account' ].includes(section) && <ProfileSettingsForm />}
            {section === 'notifications' && <section className="max-w-3xl">
                <h2 className="text-2xl font-medium tracking-tight text-ink">{t('notifications.title')}</h2>
                {notificationLoading ? <div className="py-12"><Loader2 size={20} className="animate-spin text-primary" /></div> : notificationError ? <div role="alert" className="py-10"><p className="mb-4 text-sm text-ink-3">{tc('unexpectedError')}</p><button type="button" className="desktop-secondary-button" onClick={() => setNotificationRetry(value => value + 1)}>{tc('retry')}</button></div> : notificationSettings && <>
                    <div className="mt-8 flex items-center justify-between gap-8 border-y border-ink/10 py-6">
                        <div><h3 className="font-medium text-ink">{t('notifications.moderatedChats')}</h3><p className="mt-2 max-w-lg text-sm leading-6 text-ink-3">{t('notifications.moderatedChatsHint')}</p></div>
                        <Toggle value={notificationSettings.moderatedChatNotifications} onValueChange={handleToggleModeratedChats} disabled={isSavingNotifications} label={t('notifications.moderatedChats')} />
                    </div><p className="mt-4 text-xs leading-5 text-ink-4">{tw('copy.matchMuteHint')}</p>
                </>}
            </section>}
            {section === 'preferences' && <section className="max-w-3xl">
                <h2 className="text-2xl font-medium tracking-tight text-ink">{t('sections.preferences')}</h2>
                <div className="mt-8 grid items-center gap-5 border-y border-ink/10 py-6 sm:grid-cols-[minmax(0,1fr)_240px]">
                    <div><label htmlFor="settings-language" className="font-medium text-ink">{t('language')}</label><p className="mt-2 text-sm text-ink-3">{tw('redesign.languageHint')}</p></div>
                    <select id="settings-language" value={language} onChange={event => { const option = options.find(option => option.code === event.target.value); if (option) void change(option.code); }} className="h-11 w-full rounded-lg border border-ink/15 bg-card px-3 text-sm text-ink">{options.map(option => <option key={option.code} value={option.code}>{option.label}</option>)}</select>
                </div>
                <div className="grid items-center gap-5 border-b border-ink/10 py-6 sm:grid-cols-[minmax(0,1fr)_240px]">
                    <div><p className="font-medium text-ink">{tw('theme.label')}</p><p className="mt-2 text-sm text-ink-3">{tw('theme.hint')}</p></div>
                    <SegmentedToggle label={tw('theme.label')} value={themeMode} onChange={value => setThemeMode(value as ThemeMode)} options={[{ value: 'light', label: tw('theme.light') }, { value: 'dark', label: tw('theme.dark') }]} />
                </div>
            </section>}
            {section === 'support' && <section className="max-w-3xl">
                <h2 className="text-2xl font-medium tracking-tight text-ink">{t('sections.support')}</h2>
                <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10">{[
                    { to: '/help', name: t('helpCenter'), hint: tw('redesign.helpHint') },
                    { to: '/contact', name: t('contactUs'), hint: tw('redesign.contactHint') },
                    { to: '/about', name: t('aboutUs'), hint: tw('redesign.aboutHint') },
                ].map(link => <Link key={link.to} to={link.to} className="group flex items-center justify-between gap-4 py-5"><div><h3 className="font-medium text-ink group-hover:text-primary">{link.name}</h3><p className="mt-2 text-sm text-ink-3">{link.hint}</p></div><ArrowUpRight size={17} className="text-ink-4" /></Link>)}</div>
            </section>}
            {section === 'account' && <section className="max-w-3xl">
                <h2 className="text-2xl font-medium tracking-tight text-ink">{t('sections.accountActions')}</h2>
                <div className="mt-8 flex flex-wrap items-center justify-between gap-5 border-y border-ink/10 py-6"><p className="text-sm text-ink-3">{tw('redesign.logoutHint')}</p><button type="button" onClick={() => setConfirm('logout')} className="desktop-secondary-button">{t('logOut')}</button></div>
                <div className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-lg border border-destructive/25 p-5"><div><h3 className="font-medium text-destructive">{t('deleteAccount')}</h3><p className="mt-2 max-w-lg text-sm leading-6 text-ink-3">{tw('redesign.deleteHint')}</p></div><button type="button" onClick={() => setConfirm('delete')} className="rounded-lg border border-destructive/30 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10">{t('deleteAccount')}</button></div>
            </section>}

            <ConfirmationModal
                visible={confirm === 'logout'}
                onClose={() => setConfirm(null)}
                onConfirm={() => { setConfirm(null); logout(); }}
                title={t('logOutConfirm.title')}
                message={t('logOutConfirm.message')}
                confirmText={t('logOut')}
                isDestructive
            />

            <ConfirmationModal
                visible={confirm === 'delete'}
                onClose={() => setConfirm(null)}
                onConfirm={handleDeleteAccount}
                title={t('deleteConfirm.title')}
                message={t('deleteConfirm.message')}
                confirmText={tc('delete')}
                isDestructive
                isLoading={isDeleting}
            />

            <StatusModal
                visible={!!statusModal}
                onClose={() => setStatusModal(null)}
                type={statusModal?.type}
                title={statusModal?.title ?? ''}
                message={statusModal?.message ?? ''}
            />
        </SettingsWorkspace>
    );
}
