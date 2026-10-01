import { dateLocale } from '../../i18n';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Hourglass } from 'lucide-react';
import { cn, parseUtcDate } from '../../lib/utils';
import { COLORS } from '../../lib/theme';

interface MatchTimingStripProps {
    /** Agreed match time as a raw backend timestamp — preferred, it renders as clock + date. */
    matchTimeIso?: string | null;
    /** Already-localized match time, used when the host only has a display string. */
    matchTimeText?: string | null;
    /** Round deadline as a raw backend timestamp. 'TBD' / empty renders the "not set" state. */
    deadline?: string | null;
    /**
     * While the host is still loading the match, the deadline shows placeholders instead of
     * claiming "Not set" — otherwise every open flashes a wrong answer for a frame.
     */
    isLoading?: boolean;
    className?: string;
}

type Tone = 'danger' | 'warning' | 'calm' | 'good';

const CHIP_BG: Record<Tone, string> = {
    danger: 'bg-destructive/[0.08] border-transparent',
    warning: 'bg-warning/[0.1] border-transparent',
    calm: 'bg-ink/[0.06] border-transparent',
    good: 'bg-primary/[0.08] border-transparent',
};

const CHIP_TEXT: Record<Tone, string> = {
    danger: 'text-destructive',
    warning: 'text-warning',
    calm: 'text-ink-3',
    good: 'text-primary',
};

const TONE_ICON: Record<Tone, string> = {
    danger: COLORS.destructive,
    warning: COLORS.warning,
    calm: COLORS.slate400,
    good: COLORS.primary,
};

// A timestamp we can actually work with, or null for 'TBD' / missing / junk input.
function toDate(value?: string | null): Date | null {
    if (!value || value === 'TBD') return null;
    const d = parseUtcDate(value);
    return isNaN(d.getTime()) ? null : d;
}

const formatClock = (d: Date) => d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', hour12: false });
const formatDay = (d: Date) => d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

// Day + clock on one line, for places too tight for the two-line strip.
const formatShortStamp = (d: Date) =>
    `${d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })}, ${formatClock(d)}`;

const dayDelta = (d: Date, now: number) => {
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTarget = new Date(d);
    startOfTarget.setHours(0, 0, 0, 0);
    return Math.round((startOfTarget.getTime() - startOfToday.getTime()) / 86400000);
};

type TFn = (key: string, opts?: Record<string, unknown>) => string;

// How much room is left. Sub-day windows are the ones players actually need to feel, so anything
// under a day reads in hours/minutes and escalates in colour.
function describeRemaining(deadline: Date, now: number, tr: TFn): { label: string; tone: Tone } {
    const minutes = Math.floor((deadline.getTime() - now) / 60000);
    if (minutes <= 0) return { label: tr('timing.overdue'), tone: 'danger' };
    if (minutes < 60) return { label: tr('timing.minutesLeft', { count: minutes }), tone: 'danger' };
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return { label: tr('timing.hoursLeft', { count: hours }), tone: hours < 6 ? 'danger' : 'warning' };
    const days = Math.floor(hours / 24);
    return { label: tr('timing.daysLeft', { count: days }), tone: days <= 1 ? 'warning' : 'calm' };
}

// Only worth a chip when the match is close enough to change what you do today.
function describeMatchTime(matchDate: Date, now: number, tr: TFn): { label: string; tone: Tone } | null {
    const minutes = Math.floor((matchDate.getTime() - now) / 60000);
    if (minutes <= 0) return null;
    if (minutes < 60) return { label: tr('timing.startingSoon'), tone: 'good' };
    const delta = dayDelta(matchDate, now);
    if (delta === 0) return { label: tr('timing.today'), tone: 'good' };
    if (delta === 1) return { label: tr('timing.tomorrow'), tone: 'calm' };
    return null;
}

function TimingChip({ label, tone }: { label: string; tone: Tone }) {
    return (
        <span className={cn('mt-2 px-2 py-0.5 rounded-md border inline-block', CHIP_BG[tone])}>
            <span className={cn('text-xs font-semibold whitespace-nowrap', CHIP_TEXT[tone])}>
                {label}
            </span>
        </span>
    );
}

/** Ticks once a minute while there is a countdown to keep honest. */
function useMinuteClock(active: boolean): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!active) return;
        const id = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(id);
    }, [active]);
    return now;
}

/**
 * Side-by-side "when is it / when is it due" header for a match. Web port of
 * gamehubz-mobile/src/components/match/MatchTimingStrip.tsx.
 */
export function MatchTimingStrip({
    matchTimeIso,
    matchTimeText,
    deadline,
    isLoading = false,
    className,
}: MatchTimingStripProps) {
    const { t } = useTranslation('match');
    const matchDate = useMemo(() => toDate(matchTimeIso), [matchTimeIso]);
    const deadlineDate = useMemo(() => toDate(deadline), [deadline]);

    // Keep the countdown honest while the screen stays open (the modal unmounts on close, so the
    // interval dies with it).
    const now = useMinuteClock(!!deadlineDate || !!matchDate);

    const remaining = deadlineDate ? describeRemaining(deadlineDate, now, t) : null;
    const upcoming = matchDate ? describeMatchTime(matchDate, now, t) : null;

    return (
        <div className={cn('grid grid-cols-2 divide-x divide-ink/[0.08] rounded-xl border border-ink/10 bg-card shadow-panel', className)}>
            {/* Match time */}
            <div className="min-w-0 px-5 py-4">
                <p className="flex items-center gap-1.5 text-[13px] text-ink-3"><Clock size={13} className="shrink-0 text-primary" />{t('timing.matchTime')}</p>
                {matchDate ? (
                    <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5">
                        <span className="stat-figure text-[34px] text-ink">{formatClock(matchDate)}</span>
                        <span className="text-[13px] text-ink-4">{formatDay(matchDate)}</span>
                    </p>
                ) : (
                    <p className="mt-2 text-[15px] font-semibold text-ink line-clamp-2">{matchTimeText || t('common:app.tbd')}</p>
                )}
                {upcoming && <TimingChip label={upcoming.label} tone={upcoming.tone} />}
            </div>

            {/* Deadline */}
            <div className="min-w-0 px-5 py-4">
                <p className="flex items-center gap-1.5 text-[13px] text-ink-3"><Hourglass size={13} className="shrink-0 text-warning" />{t('timing.deadline')}</p>
                {deadlineDate ? (
                    <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5">
                        <span className="stat-figure text-[34px] text-ink">{formatClock(deadlineDate)}</span>
                        <span className="text-[13px] text-ink-4">{formatDay(deadlineDate)}</span>
                    </p>
                ) : (
                    <>
                        <p className="mt-2 text-[15px] font-semibold text-ink-5 truncate">{isLoading ? '—' : t('timing.notSet')}</p>
                        <p className="mt-0.5 text-xs text-ink-5 truncate">{isLoading ? ' ' : t('timing.noRoundDeadline')}</p>
                    </>
                )}
                {remaining && <TimingChip label={remaining.label} tone={remaining.tone} />}
            </div>
        </div>
    );
}

/**
 * One-line "when is this due" bar for a collapsed match card.
 *
 * The full strip only lives inside the match modal, so a player scrolling Home had no way to tell
 * which of their open matches was about to run out of time without opening each one. Renders
 * nothing when the round carries no deadline, so cards without one look untouched.
 */
export function MatchDeadlineBar({
    deadline,
    className,
    variant = 'default',
    showLabel = false,
}: {
    deadline?: string | null;
    className?: string;
    variant?: 'default' | 'inline';
    showLabel?: boolean;
}) {
    const { t } = useTranslation('match');
    const deadlineDate = useMemo(() => toDate(deadline), [deadline]);

    // Same 60s tick as the strip: the label is measured in minutes at its finest.
    const now = useMinuteClock(!!deadlineDate);

    if (!deadlineDate) return null;

    const remaining = describeRemaining(deadlineDate, now, t);

    if (variant === 'inline') return <div className={cn('space-y-1 text-xs', className)}>
        <p className="text-ink-4">{showLabel && <span>{t('timing.deadline')} · </span>}{formatShortStamp(deadlineDate)}</p>
        <p style={{ color: TONE_ICON[remaining.tone] }}>{remaining.label}</p>
    </div>;

    return (
        <div className={cn('flex flex-row items-center gap-1.5 min-w-0', className)}>
            <Hourglass size={11} className="shrink-0" style={{ color: TONE_ICON[remaining.tone] }} />
            <span className="shrink-0 text-xs font-semibold text-ink-4">
                {t('timing.deadline')}
            </span>
            <span className="flex-1 min-w-0 text-[11px] font-bold text-ink-2 truncate">
                {formatShortStamp(deadlineDate)}
            </span>
            <span className={cn('shrink-0 px-2 py-0.5 rounded-md border', CHIP_BG[remaining.tone])}>
                <span className={cn('text-xs font-semibold whitespace-nowrap', CHIP_TEXT[remaining.tone])}>
                    {remaining.label}
                </span>
            </span>
        </div>
    );
}
