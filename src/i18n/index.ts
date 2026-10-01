// Ported from gamehubz-mobile/src/i18n/index.ts. The locale JSON files under ./locales are a
// verbatim copy of the mobile ones — re-sync them (never re-translate here) when mobile changes,
// so both clients show the same copy for the same key.
//
// Differences from mobile: the choice lives in localStorage instead of AsyncStorage, and since a
// localStorage read is synchronous the stored language is applied before the first render — no
// I18nGate / i18nReady promise needed. Browsers ship Intl.PluralRules, so no polyfill either.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en';
import es from './locales/es';
import pt from './locales/pt';
import pl from './locales/pl';
import sr from './locales/sr';
import ru from './locales/ru';
import uk from './locales/uk';
// Web-only copy (a refresh button standing in for pull-to-refresh, the web version string, …).
// Kept out of ./locales so those stay a byte-for-byte copy of the mobile files.
import webEn from './web/en.json';
import webEs from './web/es.json';
import webPT from './web/pt.json';
import webPL from './web/pl.json';
import webSR from './web/sr.json';
import webRU from './web/ru.json';
import webUK from './web/uk.json';
import { getItem, setItem } from '../lib/storage';

/** Key under which the user's explicit language choice is persisted. */
export const STORAGE_KEY_LANGUAGE = 'app_language';

export type LanguageCode = 'en' | 'es' | 'pt' | 'pl' | 'sr' | 'ru' | 'uk';

export interface LanguageOption {
    code: LanguageCode;
    /** Shown in the picker — always written in the language itself, never translated. */
    label: string;
    flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
    { code: 'en', label: 'English', flag: '🇬🇧' },
    { code: 'es', label: 'Español', flag: '🇪🇸' },
    // The resource set is written in Brazilian Portuguese, so the flag and label say so
    // rather than implying a pt-PT translation we don't have. 'pt-PT' still resolves here.
    { code: 'pt', label: 'Português (BR)', flag: '🇧🇷' },
    { code: 'pl', label: 'Polski', flag: '🇵🇱' },
    // Written in Latin script, ekavian.
    { code: 'sr', label: 'Srpski', flag: '🇷🇸' },
    { code: 'ru', label: 'Русский', flag: '🇷🇺' },
    { code: 'uk', label: 'Українська', flag: '🇺🇦' },
];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

// Namespaces are split per feature area (same files as mobile). The list is derived from the
// English barrel, so adding a namespace never touches this file.
type Resources = Record<string, Record<string, unknown>>;

/**
 * Applies the web's wording overrides on top of the mobile copy. A handful of mobile strings name a
 * touch gesture ("Tap to add", "Long press to copy", "Pull to refresh"); the web keeps calling the
 * same keys as the mobile screens it was ported from, and the override swaps in "Click …" instead.
 * Keys are "namespace:dotted.path", listed under `overrides` in ./web/<lang>.json.
 */
function withWebOverrides(base: Resources, web: { overrides?: Record<string, string> }): Resources {
    const merged: Resources = JSON.parse(JSON.stringify(base));
    for (const [fullKey, value] of Object.entries(web.overrides ?? {})) {
        const [ns, path] = fullKey.split(':');
        const parts = path.split('.');
        let node = merged[ns] as Record<string, unknown> | undefined;
        for (const part of parts.slice(0, -1)) {
            node = node?.[part] as Record<string, unknown> | undefined;
        }
        // Only replace a key that exists: an override for a key mobile dropped should not quietly
        // resurrect it.
        if (node && parts[parts.length - 1] in node) node[parts[parts.length - 1]] = value;
    }
    return merged;
}

const resources = {
    pt: { ...withWebOverrides(pt, webPT), web: webPT },
    pl: { ...withWebOverrides(pl, webPL), web: webPL },
    sr: { ...withWebOverrides(sr, webSR), web: webSR },
    ru: { ...withWebOverrides(ru, webRU), web: webRU },
    uk: { ...withWebOverrides(uk, webUK), web: webUK },
    en: { ...withWebOverrides(en, webEn), web: webEn },
    es: { ...withWebOverrides(es, webEs), web: webEs },
};

const namespaces = Object.keys(resources.en);

export function isSupportedLanguage(value: unknown): value is LanguageCode {
    return typeof value === 'string' && SUPPORTED_LANGUAGES.some(l => l.code === value);
}

/**
 * The stored choice, or English. Deliberately NOT navigator.language — same reasoning as mobile:
 * the client syncs its language to the profile on every login, so a guess would silently turn the
 * account's push notifications and e-mails Spanish too. Spanish is something you choose.
 */
function readStoredLanguage(): LanguageCode {
    const stored = getItem(STORAGE_KEY_LANGUAGE);
    return isSupportedLanguage(stored) ? stored : DEFAULT_LANGUAGE;
}

i18n.use(initReactI18next).init({
    resources,
    lng: readStoredLanguage(),
    fallbackLng: DEFAULT_LANGUAGE,
    defaultNS: 'common',
    ns: namespaces,
    // A key missing from `es` falls back to the `en` value rather than rendering the key itself.
    fallbackNS: false,
    returnNull: false,
    interpolation: {
        // React already escapes text nodes; i18next escaping on top would double-encode
        // apostrophes and accented characters.
        escapeValue: false,
    },
    react: {
        useSuspense: false,
    },
});

// Keeps <html lang> in step so the browser's spellcheck, hyphenation and screen readers follow.
const applyDocumentLanguage = (lng: string) => {
    if (typeof document !== 'undefined') document.documentElement.lang = lng;
};
applyDocumentLanguage(i18n.language);
i18n.on('languageChanged', applyDocumentLanguage);

/** Current language, always narrowed to a supported code. */
export function getCurrentLanguage(): LanguageCode {
    return isSupportedLanguage(i18n.language) ? i18n.language : DEFAULT_LANGUAGE;
}

/** Language for the API `Language` header. */
export function getRequestLanguage(): LanguageCode {
    return getCurrentLanguage();
}

/** Switches language and persists the choice. */
export async function setLanguage(code: LanguageCode): Promise<void> {
    await i18n.changeLanguage(code);
    setItem(STORAGE_KEY_LANGUAGE, code);
}

export default i18n;

/** Serbian UI uses Latin script, matching mobile. */
export function dateLocale(): string {
    const language = getCurrentLanguage();
    return language === 'sr' ? 'sr-Latn' : language;
}
