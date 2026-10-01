import { dateLocale } from '../../../i18n';
import { TournamentRegion } from '../../../types/tournament';
import i18n from '../../../i18n';

/**
 * Constants and pure helpers shared by CreateTournamentModal and EditTournamentModal.
 *
 * Both mobile modals (gamehubz-mobile/src/components/modals/{Create,Edit}TournamentModal.tsx)
 * declare these blocks twice, verbatim. Here they exist once — the two modals only differ in
 * prefill, a handful of locks and the submit call.
 *
 * Option tables carry i18n keys (tournament namespace unless prefixed), not labels — the form
 * resolves them per render so a language switch applies, same as mobile.
 */

export type TournamentFormMode = 'create' | 'edit';

export interface KeyedOption {
    value: string;
    labelKey: string;
}

export const YES_NO_OPTIONS = [
    { value: 'no', labelKey: 'common:no' },
    { value: 'yes', labelKey: 'common:yes' },
] as const;

/** Field chrome, copied from the mobile modals' FIELD_* constants (+ web focus/reset bits). */
export const FIELD_LABEL = 'block text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2';
export const FIELD_INPUT =
    'w-full bg-white/[0.03] px-4 h-12 rounded-2xl text-white border border-white/[0.06] text-sm outline-none focus:border-primary/40 placeholder:text-[#334155] disabled:opacity-50';
export const FIELD_MULTILINE =
    'w-full bg-white/[0.03] p-4 h-24 rounded-2xl text-white border border-white/[0.06] text-sm resize-none outline-none focus:border-primary/40 placeholder:text-[#334155] disabled:opacity-50';
export const FIELD_HINT = 'text-[11px] text-slate-500 mt-2';

export const REGION_OPTIONS: KeyedOption[] = [
    { value: 'global', labelKey: 'scope.global' },
    { value: 'europe', labelKey: 'scope.europe' },
    { value: 'north-america', labelKey: 'scope.northAmerica' },
    { value: 'south-america', labelKey: 'scope.southAmerica' },
    { value: 'asia', labelKey: 'scope.asia' },
    { value: 'africa', labelKey: 'scope.africa' },
    { value: 'oceania', labelKey: 'scope.oceania' },
];

/** Currency codes are the same in every language — plain labels, as on mobile. */
export const PRIZE_CURRENCY_OPTIONS = [
    { value: '1', label: 'EUR' },
    { value: '2', label: 'USD' },
    { value: '3', label: 'StarPass' },
    { value: '4', label: 'FCP' },
];

export const DURATION_UNIT_OPTIONS: KeyedOption[] = [
    { value: 'Minutes', labelKey: 'duration.minutes' },
    { value: 'Hours', labelKey: 'duration.hours' },
    { value: 'Days', labelKey: 'duration.days' },
];

export const TEAM_WIN_CONDITION_OPTIONS: KeyedOption[] = [
    { value: '0', labelKey: 'teamWinCondition.matchWins' },
    { value: '1', labelKey: 'teamWinCondition.aggregateScore' },
];

/**
 * User-facing format groups used by the **create** form only. Single/Double Elimination collapse
 * into one "Bracket" entry — the Single/Double sub-toggle picks between them. The backend still
 * receives the full TournamentFormat (3 = SingleElim, 4 = DoubleElim).
 *
 * The edit form deliberately keeps the mobile behaviour of listing the raw
 * TOURNAMENT_FORMAT_OPTIONS instead, so an existing tournament's format reads as stored.
 */
export const FORMAT_GROUP_OPTIONS = [
    { value: 'league', labelKey: 'formatGroup.league' },
    { value: 'bracket', labelKey: 'formatGroup.bracket' },
    { value: 'groups-bracket', labelKey: 'formatGroup.groupsBracket' },
    { value: 'swiss', labelKey: 'formatGroup.swiss' },
] as const;

export type FormatGroup = typeof FORMAT_GROUP_OPTIONS[number]['value'];

export const REGION_MAPPING: Record<string, number> = {
    'global': TournamentRegion.Global,
    'north-america': TournamentRegion.NorthAmerica,
    'europe': TournamentRegion.Europe,
    'asia': TournamentRegion.Asia,
    'south-america': TournamentRegion.SouthAmerica,
    'africa': TournamentRegion.Africa,
    'oceania': TournamentRegion.Oceania,
};

const REGION_REVERSE_MAPPING: Record<number, string> = Object.entries(REGION_MAPPING).reduce(
    (acc, [key, val]) => ({ ...acc, [val]: key }),
    {},
);

/**
 * Resolve whatever shape the backend returned (number, string-label, or numeric-string) to the
 * kebab-case key the dropdown uses. Returning 'global' silently when the value is unrecognized
 * causes regions to reset to Global on save, so we only fall back when the input is genuinely
 * missing. Ported from `resolveRegionKey` in the mobile edit modal.
 */
export function resolveRegionKey(region: unknown): string {
    if (region === null || region === undefined || region === '') return 'global';

    if (typeof region === 'number') {
        return REGION_REVERSE_MAPPING[region] ?? 'global';
    }

    if (typeof region === 'string') {
        // Numeric string ("2") → use as enum number
        const asNum = Number(region);
        if (!isNaN(asNum) && REGION_REVERSE_MAPPING[asNum] !== undefined) {
            return REGION_REVERSE_MAPPING[asNum];
        }
        // Direct key match: "europe", "north-america"
        const normalized = region.toLowerCase().replace(/[\s_]+/g, '-');
        if (REGION_MAPPING[normalized] !== undefined) return normalized;
    }

    return 'global';
}

/** Round duration, minutes → the value/unit pair the two inputs hold. */
export function minutesToDuration(minutes?: number | null): { value: string; unit: string } {
    if (minutes == null) return { value: '', unit: 'Minutes' };
    if (minutes > 0 && minutes % 1440 === 0) return { value: String(minutes / 1440), unit: 'Days' };
    if (minutes > 0 && minutes % 60 === 0) return { value: String(minutes / 60), unit: 'Hours' };
    return { value: String(minutes), unit: 'Minutes' };
}

/** Round duration, value/unit pair → minutes, or null when the field is empty / not applicable. */
export function durationToMinutes(value: string, unit: string): number | null {
    if (!value) return null;
    const val = parseInt(value);
    if (isNaN(val)) return null;
    if (unit === 'Hours') return val * 60;
    if (unit === 'Days') return val * 1440;
    return val;
}

/**
 * `<input type="datetime-local">` needs a local wall-clock string. Building it from the parts
 * (not toISOString, which is UTC) is what keeps a 20:00 start reading as 20:00 in the organizer's
 * own timezone. This replaces the mobile DateTimePickerModal, whose display value was the same
 * "YYYY-MM-DD HH:mm" shape.
 */
export function toDateTimeLocalValue(value?: string | null): string {
    if (!value) return '';
    const d = new Date(String(value).replace(' ', 'T'));
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The inverse: a local datetime-local string → the UTC ISO the backend stores. */
export function dateTimeLocalToISO(value: string): string | null {
    if (!value) return null;
    const d = new Date(value.replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d.toISOString();
}

/** Human date for the collapsed Schedule summary. */
export function formatScheduleSummaryDate(value: string): string {
    const d = new Date(value.replace(' ', 'T'));
    return isNaN(d.getTime()) ? value : d.toLocaleString(dateLocale());
}
