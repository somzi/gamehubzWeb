import i18n, { dateLocale } from '../i18n';
import { parseUtcDate } from './utils';

/**
 * Timestamp formatting shared by the chat list and the conversation view.
 * Ported from the helpers at the bottom of gamehubz-mobile's SocialScreen / DirectChatScreen.
 *
 * Everything goes through `parseUtcDate` so a backend timestamp renders in the reader's own
 * timezone — the same instant reads 15:00 in RS and 18:30 in IN.
 */

/** Compact, chat-app style: today → time, yesterday → "Yesterday", within a week → weekday, older → "27 Jun". */
export function formatChatTime(iso: string): string {
    const d = parseUtcDate(iso);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayMs = 86400000;
    const t = d.getTime();
    if (t >= startOfToday) return d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
    if (t >= startOfToday - dayMs) return i18n.t("match:chat.yesterday");
    if (t >= startOfToday - 6 * dayMs) return d.toLocaleDateString(dateLocale(), { weekday: 'short' });
    return d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' });
}

/** Clock time on a single message bubble. */
export function formatMessageTime(iso: string): string {
    try {
        return parseUtcDate(iso).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
    } catch {
        return '';
    }
}

/** Label for the date separator between message groups. */
export function formatDayLabel(iso: string): string {
    try {
        const d = parseUtcDate(iso);
        const now = new Date();
        const diffDays = Math.floor(
            (new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000,
        );
        if (diffDays === 0) return i18n.t("match:chat.today");
        if (diffDays === 1) return i18n.t("match:chat.yesterday");
        return d.toLocaleDateString();
    } catch {
        return '';
    }
}

export function sameDay(a: string, b: string): boolean {
    try {
        return parseUtcDate(a).toDateString() === parseUtcDate(b).toDateString();
    } catch {
        return false;
    }
}

/** "Friends since Mar 2026". */
export function monthYear(iso?: string): string {
    if (!iso) return '';
    return parseUtcDate(iso).toLocaleDateString(dateLocale(), { month: 'short', year: 'numeric' });
}
