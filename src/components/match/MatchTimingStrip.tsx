import { useEffect, useMemo, useState } from 'react';
import { Clock, Hourglass } from 'lucide-react';
import { cn, parseUtcDate } from '../../lib/utils';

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
    danger: 'bg-destructive/15 border-destructive/25',
    warning: 'bg-warning/15 border-warning/25',
    calm: 'bg-white/[0.06] border-white/10',
    good: 'bg-primary/15 border-primary/25',
};

const CHIP_TEXT: Record<Tone, string> = {
    danger: 'text-destructive',
    warning: 'text-warning',
    calm: 'text-slate-400',
    good: 'text-primary',
};

// A timestamp we can actually work with, or null for 'TBD' / missing / junk input.
function toDate(value?: string | null): Date | null {
    if (!value || value === 'TBD') return null;
    const d = parseUtcDate(value);
    return isNaN(d.getTime()) ? null : d;
}

const formatClock = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
const formatDay = (d: Date) => d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

const dayDelta = (d: Date, now: number) => {
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTarget = new Date(d);
    startOfTarget.setHours(0, 0, 0, 0);
    return Math.round((startOfTarget.getTime() - startOfToday.getTime()) / 86400000);
};

// How much room is left. Sub-day windows are the ones players actually need to feel, so anything
// under a day reads in hours/minutes and escalates in colour.
function describeRemaining(deadline: Date, now: number): { label: string; tone: Tone } {
    const minutes = Math.floor((deadline.getTime() - now) / 60000);
    if (minutes <= 0) return { label: 'Overdue', tone: 'danger' };
    if (minutes < 60) return { label: `${minutes}m left`, tone: 'danger' };
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return { label: `${hours}h left`, tone: hours < 6 ? 'danger' : 'warning' };
    const days = Math.floor(hours / 24);
    return { label: `${days}d left`, tone: days <= 1 ? 'warning' : 'calm' };
}

// Only worth a chip when the match is close enough to change what you do today.
function describeMatchTime(matchDate: Date, now: number): { label: string; tone: Tone } | null {
    const minutes = Math.floor((matchDate.getTime() - now) / 60000);
    if (minutes <= 0) return null;
    if (minutes < 60) return { label: 'Starting soon', tone: 'good' };
    const delta = dayDelta(matchDate, now);
    if (delta === 0) return { label: 'Today', tone: 'good' };
    if (delta === 1) return { label: 'Tomorrow', tone: 'calm' };
    return null;
}

function TimingChip({ label, tone }: { label: string; tone: Tone }) {
    return (
        <span className={cn('self-start mt-1.5 px-2 py-0.5 rounded-md border inline-block', CHIP_BG[tone])}>
            <span className={cn('text-[9px] font-black uppercase tracking-wider whitespace-nowrap', CHIP_TEXT[tone])}>
                {label}
            </span>
        </span>
    );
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
    const matchDate = useMemo(() => toDate(matchTimeIso), [matchTimeIso]);
    const deadlineDate = useMemo(() => toDate(deadline), [deadline]);

    // Keep the countdown honest while the screen stays open (the modal unmounts on close, so the
    // interval dies with it).
    const [now, setNow] = useState(() => Date.now());
    const hasCountdown = !!deadlineDate || !!matchDate;
    useEffect(() => {
        if (!hasCountdown) return;
        const id = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(id);
    }, [hasCountdown]);

    const remaining = deadlineDate ? describeRemaining(deadlineDate, now) : null;
    const upcoming = matchDate ? describeMatchTime(matchDate, now) : null;

    return (
        <div className={cn('flex flex-row gap-3', className)}>
            {/* Match time */}
            <div className="flex-1 min-w-0 rounded-[20px] bg-white/[0.03] border border-white/[0.06] p-3">
                <div className="flex flex-row items-center gap-1.5">
                    <Clock size={11} className="text-primary shrink-0" />
                    <span className="flex-1 text-[9px] font-black text-primary uppercase tracking-[2px] truncate">
                        Match Time
                    </span>
                </div>
                {matchDate ? (
                    <>
                        <p className="text-[17px] font-black text-white mt-1.5 truncate">{formatClock(matchDate)}</p>
                        <p className="text-[11px] font-bold text-slate-500 mt-0.5 truncate">{formatDay(matchDate)}</p>
                    </>
                ) : (
                    <p className="text-[15px] font-black text-white mt-1.5 line-clamp-2">{matchTimeText || 'TBD'}</p>
                )}
                {upcoming && <TimingChip label={upcoming.label} tone={upcoming.tone} />}
            </div>

            {/* Deadline */}
            <div className="flex-1 min-w-0 rounded-[20px] bg-warning/[0.06] border border-warning/20 p-3">
                <div className="flex flex-row items-center gap-1.5">
                    <Hourglass size={11} className="text-warning shrink-0" />
                    <span className="flex-1 text-[9px] font-black text-warning uppercase tracking-[2px] truncate">
                        Deadline
                    </span>
                </div>
                {deadlineDate ? (
                    <>
                        <p className="text-[17px] font-black text-white mt-1.5 truncate">{formatClock(deadlineDate)}</p>
                        <p className="text-[11px] font-bold text-slate-500 mt-0.5 truncate">{formatDay(deadlineDate)}</p>
                    </>
                ) : (
                    <>
                        <p className="text-[17px] font-black text-slate-600 mt-1.5 truncate">{isLoading ? '—' : 'Not set'}</p>
                        <p className="text-[11px] font-bold text-slate-600 mt-0.5 truncate">
                            {isLoading ? ' ' : 'No round deadline'}
                        </p>
                    </>
                )}
                {remaining && <TimingChip label={remaining.label} tone={remaining.tone} />}
            </div>
        </div>
    );
}
