import { useSyncExternalStore } from 'react';
import { getItem, setItem } from './storage';

/**
 * Light / navy-dark appearance. The choice lives in localStorage and is applied as
 * <html data-theme="dark">; index.html runs the same read inline before the bundle loads, so a
 * dark-theme user never sees a light frame first. Light is the default.
 */
export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'theme_mode';
const listeners = new Set<() => void>();

export function getThemeMode(): ThemeMode {
    return getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
}

export function applyThemeMode(mode: ThemeMode = getThemeMode()): void {
    const root = document.documentElement;
    if (mode === 'dark') root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#0A1428' : '#F2F4F3');
}

export function setThemeMode(mode: ThemeMode): void {
    setItem(STORAGE_KEY, mode);
    applyThemeMode(mode);
    listeners.forEach(listener => listener());
}

/** Current mode plus a setter; every subscriber re-renders when any of them changes it. */
export function useThemeMode(): [ThemeMode, (mode: ThemeMode) => void] {
    const mode = useSyncExternalStore(
        listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
        getThemeMode,
        () => 'light' as ThemeMode,
    );
    return [mode, setThemeMode];
}
