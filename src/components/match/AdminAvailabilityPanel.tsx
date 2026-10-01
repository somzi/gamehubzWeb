import { dateLocale } from '../../i18n';
import { useMemo, useState } from 'react';
import type { ComponentType, CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Calendar, Check, CheckCircle2, ChevronDown, ChevronUp, Clock, GitCompare, Loader2, X, XCircle } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn, formatDateTimeShort, parseUtcDate } from '../../lib/utils';
import { COLORS } from '../../lib/theme';

/** One side of the fixture, as the organizer projection sends it. */
export interface AdminAvailabilitySide {
    userId?: string | null;
    name?: string | null;
    avatarUrl?: string | null;
    /** UTC ISO hours this side offered. */
    slots?: string[] | null;
    /** Null on matches whose slots predate the timestamp column — "unknown", not "never". */
    submittedOn?: string | null;
    hasSubmitted?: boolean;
}

export interface AdminAvailability {
    matchId?: string;
    confirmedTime?: string | null;
    matchDeadline?: string | null;
    home: AdminAvailabilitySide;
    away: AdminAvailabilitySide;
    /** Hours both sides offered. Empty while one is silent AND when the two simply never met. */
    overlappingSlots?: string[] | null;
}

/** Whether a side answered. The slots are the truth — the timestamp is missing on old rows. */
const answered = (side: AdminAvailabilitySide) =>
    side?.hasSubmitted ?? (side?.slots?.length ?? 0) > 0;

type Verdict = 'scheduled' | 'noOverlap' | 'waitingOne' | 'waitingBoth';

/**
 * Groups a side's hours under their day, so twelve slots read as two lines instead of twelve
 * chips: "Sep 4 · 18:00, 19:00, 20:00". Sorted chronologically, since the picker sends them in
 * selection order.
 */
function groupByDay(slots: string[]): { day: string; hours: string }[] {
    const byDay = new Map<string, { sort: number; day: string; hours: { sort: number; label: string }[] }>();

    for (const iso of slots) {
        const date = parseUtcDate(iso);
        if (isNaN(date.getTime())) continue;

        // Keyed on the LOCAL day: an organizer in another timezone must see the hours where they
        // land on their own clock, not on the UTC calendar day.
        const key = date.toDateString();
        if (!byDay.has(key)) {
            byDay.set(key, {
                sort: new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(),
                day: date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }),
                hours: [],
            });
        }
        byDay.get(key)!.hours.push({
            sort: date.getTime(),
            label: date.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', hour12: false }),
        });
    }

    return [...byDay.values()]
        .sort((a, b) => a.sort - b.sort)
        .map(entry => ({
            day: entry.day,
            hours: entry.hours.sort((a, b) => a.sort - b.sort).map(h => h.label).join(', '),
        }));
}

function SideRow({
    side,
    expanded,
    onToggle,
}: {
    side: AdminAvailabilitySide;
    expanded: boolean;
    onToggle: () => void;
}) {
    const { t } = useTranslation('match');
    const { t: tc } = useTranslation('common');

    const slots = side?.slots ?? [];
    const didAnswer = answered(side);
    const days = useMemo(() => (expanded ? groupByDay(slots) : []), [expanded, slots]);
    const name = side?.name || tc('app.tbd');

    return (
        <div className="border-t border-white/[0.06]">
            <button
                type="button"
                onClick={onToggle}
                disabled={!didAnswer}
                aria-expanded={didAnswer ? expanded : undefined}
                className={cn(
                    'w-full flex flex-row items-center px-4 py-3 text-left transition-colors',
                    didAnswer ? 'hover:bg-white/[0.02]' : 'cursor-default',
                )}
            >
                <PlayerAvatar src={side?.avatarUrl || undefined} name={name} size="sm" />

                <span className="flex-1 min-w-0 ml-3">
                    <span className="block text-[13px] font-bold text-white truncate">{name}</span>
                    <span className={cn('block text-[10px] font-bold mt-0.5 truncate', didAnswer ? 'text-slate-400' : 'text-destructive')}>
                        {!didAnswer
                            ? t('adminAvailability.noResponse')
                            : side?.submittedOn
                                ? `${t('adminAvailability.slotsCount', { count: slots.length })} · ${formatDateTimeShort(side.submittedOn)}`
                                // Slots without a stamp are pre-migration rows, not a missing answer.
                                : `${t('adminAvailability.slotsCount', { count: slots.length })} · ${t('adminAvailability.timeUnknown')}`}
                    </span>
                </span>

                <span
                    className={cn(
                        'w-6 h-6 rounded-full flex items-center justify-center ml-2 shrink-0',
                        didAnswer ? 'bg-primary/15 text-primary' : 'bg-destructive/15 text-destructive',
                    )}
                >
                    {didAnswer ? <Check size={13} /> : <X size={13} />}
                </span>

                {didAnswer && (
                    expanded
                        ? <ChevronUp size={14} className="ml-1.5 text-slate-500 shrink-0" />
                        : <ChevronDown size={14} className="ml-1.5 text-slate-500 shrink-0" />
                )}
            </button>

            {expanded && days.length > 0 && (
                <div className="px-4 pb-3 -mt-1">
                    {days.map(entry => (
                        <div key={entry.day} className="flex flex-row mt-1.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 w-14 shrink-0">
                                {entry.day}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-300 flex-1">{entry.hours}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

const VERDICT_META: Record<Verdict, { Icon: ComponentType<{ size?: number; className?: string; style?: CSSProperties }>; color: string; tint: string }> = {
    scheduled: { Icon: CheckCircle2, color: COLORS.primary, tint: 'bg-primary/[0.08]' },
    noOverlap: { Icon: GitCompare, color: COLORS.warning, tint: 'bg-warning/[0.08]' },
    waitingOne: { Icon: AlertCircle, color: COLORS.destructive, tint: 'bg-destructive/[0.07]' },
    waitingBoth: { Icon: Clock, color: COLORS.slate400, tint: 'bg-white/[0.03]' },
};

/**
 * Organizer-only view of who tried to schedule this match. Web port of
 * gamehubz-mobile/src/components/match/AdminAvailabilityPanel.tsx.
 *
 * The players' own picker is caller-relative ("my slots" / "theirs"), which says nothing to someone
 * refereeing the fixture — this names both sides, says when each answered, and separates the two
 * cases that look identical from the outside: one player ignored the match, versus both answered
 * and never shared an hour. The second is nobody's fault and must not be settled as a no-show.
 */
export function AdminAvailabilityPanel({
    availability,
    onClearSchedule,
    isClearingSchedule = false,
}: {
    availability: AdminAvailability;
    /** Organizer-only undo of the confirmed kick-off. Omitted where the action must not be offered. */
    onClearSchedule?: () => void;
    isClearingSchedule?: boolean;
}) {
    const { t } = useTranslation('match');
    const [expandedSide, setExpandedSide] = useState<'home' | 'away' | null>(null);

    const homeAnswered = answered(availability.home);
    const awayAnswered = answered(availability.away);
    const overlap = availability.overlappingSlots ?? [];

    const verdict: Verdict = availability.confirmedTime
        ? 'scheduled'
        : homeAnswered && awayAnswered
            ? 'noOverlap'
            : homeAnswered || awayAnswered
                ? 'waitingOne'
                : 'waitingBoth';

    // Who is being waited on — named, so the organizer doesn't have to re-read the rows.
    const silentName = homeAnswered ? availability.away?.name : availability.home?.name;
    const meta = VERDICT_META[verdict];

    const verdictText =
        verdict === 'scheduled'
            ? t('adminAvailability.scheduledFor', { time: formatDateTimeShort(availability.confirmedTime) })
            : verdict === 'noOverlap'
                ? t('adminAvailability.noOverlap')
                : verdict === 'waitingOne'
                    ? t('adminAvailability.waitingOne', { name: silentName || t('adminAvailability.opponent') })
                    : t('adminAvailability.waitingBoth');

    const verdictHint =
        verdict === 'noOverlap'
            ? t('adminAvailability.noOverlapHint')
            : verdict === 'waitingOne'
                ? t('adminAvailability.waitingOneHint')
                : verdict === 'waitingBoth'
                    ? t('adminAvailability.waitingBothHint')
                    : null;

    return (
        <div className="bg-card rounded-[20px] border border-white/10 overflow-hidden">
            {/* Header */}
            <div className="flex flex-row items-center px-4 py-3">
                <span className="w-9 h-9 rounded-2xl bg-info/15 flex items-center justify-center shrink-0 text-info">
                    <Calendar size={17} />
                </span>
                <div className="flex-1 min-w-0 ml-3">
                    <p className="text-[11px] font-semibold text-info uppercase tracking-[2px]">{t('adminAvailability.title')}</p>
                    <p className="text-[10px] text-slate-500 font-bold mt-0.5 truncate">{t('adminAvailability.subtitle')}</p>
                </div>
                {overlap.length > 0 && (
                    <span className="bg-primary/10 border border-primary/25 rounded-lg px-2 py-1 shrink-0 text-[9px] font-semibold uppercase tracking-wider text-primary">
                        {t('adminAvailability.sharedHours', { count: overlap.length })}
                    </span>
                )}
            </div>

            <SideRow
                side={availability.home}
                expanded={expandedSide === 'home'}
                onToggle={() => setExpandedSide(current => (current === 'home' ? null : 'home'))}
            />
            <SideRow
                side={availability.away}
                expanded={expandedSide === 'away'}
                onToggle={() => setExpandedSide(current => (current === 'away' ? null : 'away'))}
            />

            {/* Verdict — the line that tells the organizer what they are actually looking at. */}
            <div className={cn('flex flex-row items-start px-4 py-3 border-t border-white/[0.06]', meta.tint)}>
                <meta.Icon size={14} className="shrink-0 mt-px" style={{ color: meta.color }} />
                <div className="flex-1 min-w-0 ml-2.5">
                    <p className="text-[11px] font-semibold" style={{ color: meta.color }}>{verdictText}</p>
                    {verdictHint && <p className="text-[10px] text-slate-400 mt-1 leading-4">{verdictHint}</p>}
                </div>
            </div>

            {/* Undo. Only ever on a match that actually has a time — there is nothing to cancel
                otherwise — and only for callers that pass the handler, which is the organizer view. */}
            {onClearSchedule && verdict === 'scheduled' && (
                <div className="px-4 pt-3 pb-4 border-t border-white/[0.06]">
                    <button
                        type="button"
                        onClick={onClearSchedule}
                        disabled={isClearingSchedule}
                        className="w-full flex flex-row items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/[0.09] py-3 text-destructive hover:bg-destructive/[0.14] transition-colors disabled:opacity-60"
                    >
                        {isClearingSchedule ? (
                            <Loader2 size={16} className="animate-spin" />
                        ) : (
                            <>
                                <XCircle size={15} />
                                <span className="ml-2 text-[12px] font-semibold uppercase tracking-wider truncate">
                                    {t('adminAvailability.clearSchedule')}
                                </span>
                            </>
                        )}
                    </button>
                    <p className="text-[10px] text-slate-500 font-semibold mt-2 leading-4 text-center">
                        {t('adminAvailability.clearScheduleHint')}
                    </p>
                </div>
            )}
        </div>
    );
}
