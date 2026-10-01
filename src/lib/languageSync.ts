import { apiClient, ENDPOINTS } from './api';
import { getItem, setItem, STORAGE_KEYS } from './storage';
import { getRequestLanguage } from '../i18n';

/**
 * Ported from gamehubz-mobile/src/lib/languageSync.ts.
 *
 * Marker for the last language the server confirmed. Cleared on logout, so the next account in
 * this browser syncs its own choice instead of inheriting the previous user's "already synced" state.
 */
export const STORAGE_KEY_LAST_SYNCED_LANGUAGE = 'last_synced_language';

/**
 * Pushes the in-app language choice to the user's profile.
 *
 * The `Language` request header covers anything rendered inside a request, but push notifications
 * and e-mails are read later by someone who is not the caller — those are written from the stored
 * profile language, which is what this call sets.
 *
 * Fire-and-forget: a failed sync only means notifications stay in the previous language until the
 * next attempt, which is never worth surfacing or blocking the switch the user just made.
 *
 * Does nothing while signed out — the picker is reachable from the register page, there is no
 * profile to write to yet, and the unauthenticated POST would 401 into a refresh that ends in a
 * spurious logout. Registration stamps the language from the request header anyway.
 *
 * @param force skip the unchanged-since-last-sync short-circuit (used right after login, where the
 *              local marker can be stale relative to the account).
 */
export async function syncLanguageWithServer(force = false): Promise<void> {
    const language = getRequestLanguage();

    try {
        if (!getItem(STORAGE_KEYS.accessToken)) return;

        if (!force && getItem(STORAGE_KEY_LAST_SYNCED_LANGUAGE) === language) return;

        await apiClient.post(ENDPOINTS.SET_LANGUAGE, { language });
        setItem(STORAGE_KEY_LAST_SYNCED_LANGUAGE, language);
    } catch {
        // Non-fatal — retried on the next switch or the next login.
    }
}
