import type { NotificationSettings, NotificationSource, NotificationSourceKind } from '../types/social';

/**
 * Per-hub / per-tournament mutes, ported from gamehubz-mobile/src/lib/notificationSettings.ts. The
 * server stores them on the user and honours them for push, the inbox and Discord DMs, so a mute set
 * here silences the phone too.
 */

/** Query key shared by Settings → Notifications and the bell on a hub or tournament page. */
export const notificationSettingsKey = (userId: string | undefined) => ['notification-settings', userId] as const;

/** A server without source muting sends neither list; the UI then hides the per-source switches. */
export function supportsSourceMuting(settings: NotificationSettings): boolean {
    return Array.isArray(settings.mutedHubIds) && Array.isArray(settings.mutedTournamentIds);
}

/** Muting a hub covers its tournaments, which then show as muted with no switch of their own. */
export function sourceNotificationState(settings: NotificationSettings, kind: NotificationSourceKind, source: Pick<NotificationSource, 'id' | 'hubId'>) {
    const inheritedMute = kind === 'tournaments' && !!source.hubId && !!settings.mutedHubIds?.includes(source.hubId);
    const ids = kind === 'hubs' ? settings.mutedHubIds : settings.mutedTournamentIds;
    return { enabled: !inheritedMute && !ids?.includes(source.id), inheritedMute };
}

export function setSourceNotifications(settings: NotificationSettings, kind: NotificationSourceKind, id: string, enabled: boolean): NotificationSettings {
    const key = kind === 'hubs' ? 'mutedHubIds' : 'mutedTournamentIds';
    const ids = new Set(settings[key] ?? []);
    if (enabled) ids.delete(id);
    else ids.add(id);
    return { ...settings, [key]: [...ids] };
}
