import { dateLocale } from '../i18n';
import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import i18n from '../i18n';

/** Merge conditional class names, letting later Tailwind classes win over earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "Marko Markovic" → "MM"; used for avatar fallbacks. */
export function initials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// ─── Date & currency helpers, ported from gamehubz-mobile/src/lib/utils.ts ───
// Every toLocale*String call passes i18n.language, as mobile does, so dates follow the in-app
// language choice rather than the browser's.

/** Ensures UTC date strings from backend (which may lack Z suffix) are parsed as UTC. */
export function parseUtcDate(dateStr: string): Date {
  if (!dateStr) return new Date(dateStr);
  return new Date(dateStr.endsWith('Z') ? dateStr : dateStr + 'Z');
}

/**
 * "23 Aug 2026, 10:01" — full date plus a 24h clock for a backend UTC timestamp. Assembled from
 * the two parts on purpose: toLocaleString() joins them with the locale's own connector
 * ("23 Aug 2026 at 10:01"). Pass a newline separator to stack the clock under the date.
 */
export function formatDateTimeShort(dateStr?: string | null, separator = ', '): string {
  if (!dateStr) return '';
  const d = parseUtcDate(dateStr);
  if (isNaN(d.getTime())) return '';
  const day = d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
  const time = d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${day}${separator}${time}`;
}

/**
 * Exact local time for a backend UTC timestamp — never "x ago". Shows just the clock
 * time for today's items and prefixes the date for older ones, so the same instant
 * reads e.g. 15:00 in RS and 18:30 in IN.
 */
export function formatLocalDateTime(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = parseUtcDate(dateStr);
  if (isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
  const isToday = d.toDateString() === new Date().toDateString();
  return isToday ? time : `${d.toLocaleDateString(dateLocale())} ${time}`;
}

/**
 * Schedule picker values are dual-format: the backend sends UTC ISO ("…Z"), while the picker
 * emits a local wall-clock string ("YYYY-MM-DD HH:mm", no zone). Both must render as the local
 * wall-clock time the user picked, so parse directly (NOT via parseUtcDate, which would wrongly
 * force the picker's local string to UTC) and read with local getters. Split into date + time so
 * the UI can lay them out.
 */
export function formatSchedulePickerValue(value?: string | null): { date: string; time: string } | null {
  if (!value) return null;
  const d = new Date(String(value).replace(' ', 'T'));
  if (isNaN(d.getTime())) return null;
  return {
    date: d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' }),
    time: d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', hour12: false }),
  };
}

/**
 * Safely format a backend date string for display. Returns the fallback if the input
 * is missing or unparseable — avoids "Invalid Date" leaking into UI.
 */
export function formatDateSafe(dateStr: string | null | undefined, fallback?: string): string {
  // Display-only fallback. Callers that rely on 'TBD' as a *sentinel* pass it explicitly.
  const shown = fallback ?? i18n.t('common:app.tbd');
  if (!dateStr) return shown;
  const d = parseUtcDate(dateStr);
  if (isNaN(d.getTime())) return shown;
  return d.toLocaleDateString(dateLocale());
}

/**
 * Backend PrizeCurrency enum: 1=EUR, 2=USD, 3=StarPass, 4=FCP.
 * Accepts both the number and the label string for resilience to backend shape changes.
 */
export function getCurrencySymbol(currency?: number | string | null): string {
  if (typeof currency === 'string') {
    const lower = currency.toLowerCase();
    if (lower === 'eur') return '€';
    if (lower === 'usd' || lower === 'dollar') return '$';
    if (lower === 'starpass') return 'SP';
    if (lower === 'fcp') return 'FCP';
  }
  switch (currency) {
    case 1: return '€';
    case 2: return '$';
    case 3: return 'SP';
    case 4: return 'FCP';
    default: return '€';
  }
}

/** Full label form of the prize currency (e.g. for verbose prize-pool readouts). */
export function getCurrencyLabel(currency?: number | string | null): string {
  if (typeof currency === 'string') {
    const lower = currency.toLowerCase();
    if (lower === 'eur') return 'EUR';
    if (lower === 'usd' || lower === 'dollar') return 'USD';
    if (lower === 'starpass') return 'StarPass';
    if (lower === 'fcp') return 'FCP';
  }
  switch (currency) {
    case 1: return 'EUR';
    case 2: return 'USD';
    case 3: return 'StarPass';
    case 4: return 'FCP';
    default: return 'EUR';
  }
}

/**
 * Give a colour an alpha. Theme colours (`rgb(var(--primary))`) become `rgb(var(--primary) / a)`,
 * hex becomes rgba(); other rgb/rgba strings pass through unchanged.
 */
export function withAlpha(color: string, alpha: number): string {
  const themed = /^rgb\(var\((--[\w-]+)\)\)$/.exec(color);
  if (themed) return `rgb(var(${themed[1]}) / ${alpha})`;
  if (color.startsWith('rgba') || color.startsWith('rgb(')) return color;
  const c = color.replace('#', '');
  const full = c.length === 3 ? c.split('').map(x => x + x).join('') : c;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
