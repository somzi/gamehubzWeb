import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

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

/** Ensures UTC date strings from backend (which may lack Z suffix) are parsed as UTC. */
export function parseUtcDate(dateStr: string): Date {
  if (!dateStr) return new Date(dateStr);
  return new Date(dateStr.endsWith('Z') ? dateStr : dateStr + 'Z');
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
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const isToday = d.toDateString() === new Date().toDateString();
  return isToday ? time : `${d.toLocaleDateString()} ${time}`;
}

/**
 * Safely format a backend date string for display. Returns the fallback if the input
 * is missing or unparseable — avoids "Invalid Date" leaking into UI.
 */
export function formatDateSafe(dateStr: string | null | undefined, fallback: string = 'TBD'): string {
  if (!dateStr) return fallback;
  const d = parseUtcDate(dateStr);
  if (isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString();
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

/** Turn a hex colour into rgba() at the given alpha. Passes rgb/rgba strings through. */
export function withAlpha(color: string, alpha: number): string {
  if (color.startsWith('rgba') || color.startsWith('rgb(')) return color;
  const c = color.replace('#', '');
  const full = c.length === 3 ? c.split('').map(x => x + x).join('') : c;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
