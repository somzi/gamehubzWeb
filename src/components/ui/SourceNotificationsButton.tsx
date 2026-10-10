import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, BellOff } from 'lucide-react';
import { ActionSheetModal } from '../modals/ActionSheetModal';
import type { ActionSheetAction } from '../modals/ActionSheetModal';
import { StatusModal } from '../modals/StatusModal';
import { PlayerAvatar } from './PlayerAvatar';
import { useSourceNotifications } from '../../hooks/useNotificationSettings';
import { cn } from '../../lib/utils';
import type { NotificationSourceKind } from '../../types/social';

interface SourceNotificationsButtonProps {
    kind: NotificationSourceKind;
    id: string;
    name: string;
    avatarUrl?: string | null;
    /** A tournament's hub: muting the hub silences the tournament too. */
    hubId?: string | null;
    hubName?: string | null;
    /**
     * The viewer gets this source's notifications (member, player, organiser). Without it the bell
     * only shows while the source is muted, so a mute is never stranded where it can't be undone.
     */
    involved: boolean;
}

/**
 * The toolbar bell beside Share on a hub or tournament: the same switch as that source's row in
 * Settings → Notifications, one click away from the thing it silences. Web port of
 * gamehubz-mobile/src/components/ui/SourceNotificationsButton.tsx.
 */
export function SourceNotificationsButton({ kind, id, name, avatarUrl, hubId, hubName, involved }: SourceNotificationsButtonProps) {
    const { t } = useTranslation('settings');
    const { state, isSaving, setEnabled, enableHub, saveFailed, dismissSaveFailed } = useSourceNotifications(kind, id, hubId);
    const [sheetOpen, setSheetOpen] = useState(false);

    const muted = !!state && !state.enabled;
    const visible = !!state && (involved || muted);

    const actions: ActionSheetAction[] = state?.inheritedMute
        ? [
            { label: t('notifications.mutedWithHub'), icon: <BellOff size={17} className="text-warning" />, selected: true, onClick: () => {} },
            { label: t('notifications.turnOnForHub'), icon: <Bell size={17} className="text-primary" />, onClick: enableHub },
        ]
        : [
            { label: t('notifications.receiving'), icon: <Bell size={17} className="text-primary" />, selected: !muted, onClick: () => { if (muted) setEnabled(true); } },
            { label: t('notifications.muted'), icon: <BellOff size={17} className="text-warning" />, selected: muted, onClick: () => { if (!muted) setEnabled(false); } },
        ];

    const label = `${t('notifications.sourceLabel', { name })}: ${t(muted ? 'notifications.muted' : 'notifications.receiving')}`;

    return (
        <>
            {visible && (
                <button
                    type="button"
                    onClick={() => setSheetOpen(true)}
                    disabled={isSaving}
                    aria-label={label}
                    title={label}
                    className={cn('web-icon-button disabled:opacity-50', muted && 'border-warning/30 bg-warning/10 text-warning hover:border-warning/40 hover:text-warning')}
                >
                    {muted ? <BellOff size={16} /> : <Bell size={16} />}
                </button>
            )}
            <ActionSheetModal
                visible={sheetOpen}
                onClose={() => setSheetOpen(false)}
                title={t('notifications.title')}
                subtitle={name}
                header={<PlayerAvatar src={avatarUrl ?? undefined} name={kind === 'tournaments' ? (hubName || name) : name} size="md" className="rounded-xl" />}
                actions={actions}
            />
            <StatusModal
                visible={saveFailed}
                onClose={dismissSaveFailed}
                type="error"
                title={t('notifications.saveFailedTitle')}
                message={t('notifications.saveFailedMessage')}
            />
        </>
    );
}
