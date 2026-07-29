/**
 * Web stand-in for the mobile app's expo-secure-store.
 *
 * The browser has no keychain, so tokens live in localStorage. That is the standard
 * trade-off for a SPA: it survives a reload and a closed tab (which sessionStorage
 * would not, and users expect "stay logged in"), at the cost of being readable by
 * any script running on the origin — so keep the app free of third-party scripts.
 *
 * The API is deliberately synchronous even though SecureStore's is async: every
 * caller on the mobile side awaits it, and awaiting a sync value is harmless, so
 * ported code keeps working either way.
 */

export const STORAGE_KEYS = {
  accessToken: 'access_token',
  refreshToken: 'refresh_token',
  userMeta: 'user_meta',
} as const;

export function getItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Safari private mode / storage disabled — degrade to an in-memory session.
    return memoryFallback.get(key) ?? null;
  }
}

export function setItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryFallback.set(key, value);
  }
}

export function removeItem(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
  memoryFallback.delete(key);
}

const memoryFallback = new Map<string, string>();
