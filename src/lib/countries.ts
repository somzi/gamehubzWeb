import i18n, { dateLocale } from '../i18n';
import { ENDPOINTS } from './api';
import { RegionType } from '../types/auth';
import type { Country } from '../types/auth';

// The catalog is static on the backend, so fetch once and memoize for the app session.
let cache: Country[] | null = null;
let inFlight: Promise<Country[]> | null = null;

/** Localize ISO country codes without changing the server's registration values. */
export function getCountryName(code?: string | null, fallback = ''): string {
    if (!code || !/^[a-z]{2}$/i.test(code)) return fallback || code || '';
    try {
        return new Intl.DisplayNames([dateLocale()], { type: 'region', fallback: 'none' }).of(code.toUpperCase()) || fallback || code;
    } catch {
        return fallback || code;
    }
}

export async function getCountries(): Promise<Country[]> {
    if (cache) return cache;
    if (inFlight) return inFlight;

    inFlight = (async () => {
        try {
            const res = await fetch(ENDPOINTS.GET_COUNTRIES);
            if (!res.ok) throw new Error(`Country fetch failed: ${res.status}`);
            const data = (await res.json()) as any[];
            cache = data.map(c => ({
                code: c.code ?? c.Code,
                get name() { return getCountryName(c.code ?? c.Code, c.name ?? c.Name); },
                flag: c.flag ?? c.Flag,
                region: (c.region ?? c.Region) as RegionType,
            }));
            return cache;
        } finally {
            inFlight = null;
        }
    })();

    return inFlight;
}

/** Region name for a numeric RegionType — shared by profile screens and pickers. */
export function getRegionName(region?: number | null): string {
    switch (region) {
        case RegionType.NA: return i18n.t("auth:region.northAmerica");
        case RegionType.EUROPE: return i18n.t("auth:region.europe");
        case RegionType.ASIA: return i18n.t("auth:region.asia");
        case RegionType.SA: return i18n.t("auth:region.southAmerica");
        case RegionType.AFRICA: return i18n.t("auth:region.africa");
        case RegionType.OCEANIA: return i18n.t("auth:region.oceania");
        default: return i18n.t("profile:regionGlobal");
    }
}
