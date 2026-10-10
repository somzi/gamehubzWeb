import { useCallback, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authenticatedFetch, ENDPOINTS } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { notificationSettingsKey, setSourceNotifications, sourceNotificationState, supportsSourceMuting } from '../lib/notificationSettings';
import type { NotificationSettings, NotificationSourceKind } from '../types/social';

/**
 * The signed-in user's notification switches, read and written through one query cache entry so
 * Settings → Notifications and the bell on a hub or tournament page always agree.
 *
 * Writes are optimistic: the switch moves on the click, and a failure puts the previous settings
 * back and raises `saveFailed`.
 */
export function useNotificationSettings({ enabled = true, staleTime = 30_000 }: { enabled?: boolean; staleTime?: number } = {}) {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const settingsKey = notificationSettingsKey(user?.id);
    const [isSaving, setIsSaving] = useState(false);
    // Closes the same-frame double-click window before React disables the switches.
    const savingRef = useRef(false);
    const [saveFailed, setSaveFailed] = useState(false);

    const query = useQuery({
        queryKey: settingsKey,
        queryFn: async ({ signal }): Promise<NotificationSettings> => {
            const response = await authenticatedFetch(ENDPOINTS.NOTIFICATION_SETTINGS, { signal });
            if (!response.ok) throw new Error(`NOTIFICATION_SETTINGS failed: ${response.status}`);
            return response.json();
        },
        enabled: !!user?.id && enabled,
        staleTime,
    });

    const save = useCallback(async (update: (current: NotificationSettings) => NotificationSettings) => {
        const previous = queryClient.getQueryData<NotificationSettings>(settingsKey);
        if (savingRef.current || !previous) return;
        savingRef.current = true;
        setIsSaving(true);
        const next = update(previous);
        await queryClient.cancelQueries({ queryKey: settingsKey });
        queryClient.setQueryData(settingsKey, next);
        try {
            const response = await authenticatedFetch(ENDPOINTS.NOTIFICATION_SETTINGS, {
                method: 'PUT', body: JSON.stringify(next),
            });
            if (!response.ok) throw new Error(`NOTIFICATION_SETTINGS failed: ${response.status}`);
            const saved: NotificationSettings = await response.json();
            // An older server can answer 200 while ignoring fields it does not know.
            if (supportsSourceMuting(next) && !supportsSourceMuting(saved)) throw new Error('NOTIFICATION_SETTINGS failed: source muting unavailable');
            queryClient.setQueryData(settingsKey, saved);
        } catch (error) {
            console.error('[useNotificationSettings] Error updating notification settings:', error);
            queryClient.setQueryData(settingsKey, previous);
            setSaveFailed(true);
        } finally {
            savingRef.current = false;
            setIsSaving(false);
        }
        // settingsKey is rebuilt every render; its contents only change with the user.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [queryClient, user?.id]);

    return { query, settings: query.data, save, isSaving, saveFailed, dismissSaveFailed: () => setSaveFailed(false) };
}

/**
 * One hub's or tournament's switch, for the bell beside Share on its page. `state` stays null until
 * the server answers — and on a server without source muting — so the caller renders nothing rather
 * than a bell in the wrong position. Ported from gamehubz-mobile/src/hooks/useSourceNotifications.ts.
 */
export function useSourceNotifications(kind: NotificationSourceKind, id: string | undefined, hubId?: string | null) {
    const { settings, save, isSaving, saveFailed, dismissSaveFailed } = useNotificationSettings({ enabled: !!id });

    const state = settings && id && supportsSourceMuting(settings)
        ? sourceNotificationState(settings, kind, { id, hubId: hubId ?? null })
        : null;

    const setEnabled = useCallback((enabled: boolean) => {
        if (id) void save(current => setSourceNotifications(current, kind, id, enabled));
    }, [save, kind, id]);

    // A tournament silenced by its hub only comes back by turning the hub on again.
    const enableHub = useCallback(() => {
        if (hubId) void save(current => setSourceNotifications(current, 'hubs', hubId, true));
    }, [save, hubId]);

    return { state, isSaving, setEnabled, enableHub, saveFailed, dismissSaveFailed };
}
