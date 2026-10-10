import { dateLocale } from '../../i18n';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Calendar, CalendarClock, CheckCheck, CheckCircle2, ChevronRight, Clock, Pencil, Send, X } from 'lucide-react';
import { cn, parseUtcDate } from '../../lib/utils';
import { PlayerAvatar } from '../ui/PlayerAvatar';

interface HourlyAvailabilityPickerProps {
    deadline: string; // ISO String
    opponentName: string;
    opponentAvatarUrl?: string;
    opponentAvailability?: string[];
    initialSlots?: string[];
    onSubmit: (selectedSlots: string[], dateTimeSlots: string[]) => void | Promise<void>;
    onMarkScheduled?: () => void | Promise<void>;
    /**
     * The host asked for the slot editor itself (the locked chat's "Open calendar"), not just this
     * card. Opened once, then handed back through onOpenRequestHandled so a later visit does not
     * open it again.
     */
    openRequested?: boolean;
    onOpenRequestHandled?: () => void;
}

// Generate hours from 00:00 to 23:00
const HOURS = Array.from({ length: 24 }, (_, i) => i);

// Weekday/month names come from Intl in the active language rather than a hardcoded English
// table, so they follow the locale automatically. 'yyyy-MM-dd' stays ISO — it is used as a slot
// key, not shown to the user.
const formatDate = (date: Date, format: string, locale = 'en') => {
    if (format === 'EEE') return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date);
    if (format === 'MMM d') return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date);
    if (format === 'yyyy-MM-dd') {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
    return '';
};

const addDays = (date: Date, days: number) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
};

const buildDateTimeSlots = (slots: Set<string>) => {
    return Array.from(slots).map(slot => {
        const parts = slot.split('-');
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        const day = parseInt(parts[2], 10);
        const hour = parseInt(parts[3], 10);

        // Construct local date and convert to UTC ISO string
        const localDate = new Date(year, month - 1, day, hour, 0, 0);
        return localDate.toISOString();
    });
};

/** ISO timestamp → the local `yyyy-MM-dd-H` slot key the grid is indexed by. */
const toSlotKey = (iso: string): string => {
    if (!iso) return '';
    const date = parseUtcDate(iso);
    if (isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}-${date.getHours()}`;
};

/**
 * Web port of gamehubz-mobile/src/components/match/HourlyAvailabilityPicker.tsx.
 *
 * Same two-stage flow: choice cards (or a submitted summary) inline, and the hour grid inside a
 * picker overlay. The RN bottom-sheet Modal becomes a bottom-anchored dialog on phones and a
 * centred one from `sm` up; the 4-per-row hour grid gets more columns when there's width for them.
 */
export function HourlyAvailabilityPicker({
    deadline,
    opponentName,
    opponentAvatarUrl,
    opponentAvailability = [],
    initialSlots = [],
    onSubmit,
    onMarkScheduled,
    openRequested = false,
    onOpenRequestHandled,
}: HourlyAvailabilityPickerProps) {
    const { t, i18n } = useTranslation('match');
    const { t: tw } = useTranslation('web');
    const initialKeys = useMemo(
        () => new Set((initialSlots || []).map(toSlotKey).filter(Boolean)),
        [initialSlots],
    );

    // Committed selection (what was sent to the server)
    const [selectedSlots, setSelectedSlots] = useState<Set<string>>(initialKeys);
    // Working selection used only inside the picker overlay
    const [draftSlots, setDraftSlots] = useState<Set<string>>(initialKeys);
    const [pickerVisible, setPickerVisible] = useState(false);
    /** Set when the server rejected the submit — the selection has been rolled back. */
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [selectedDateIndex, setSelectedDateIndex] = useState(0);

    const hasSubmitted = selectedSlots.size > 0;

    const deadlineDate = useMemo(() => {
        if (!deadline || deadline === 'TBD') return null;
        const d = parseUtcDate(deadline);
        return isNaN(d.getTime()) ? null : d;
    }, [deadline]);

    const displayDeadline = useMemo(() => {
        if (!deadlineDate) return deadline;
        return deadlineDate.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) +
            ', ' +
            deadlineDate.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', hour12: false });
    }, [deadlineDate, deadline, i18n.language]);

    useEffect(() => {
        setSelectedSlots(initialKeys);
        setDraftSlots(initialKeys);
    }, [initialKeys]);

    const processedOpponentKeys = useMemo(
        () => new Set((opponentAvailability || []).map(toSlotKey).filter(Boolean)),
        [opponentAvailability],
    );

    const days = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const availableDays = [];
        for (let i = 0; i < 7; i++) {
            const date = addDays(today, i);
            if (deadlineDate && date > deadlineDate) break;
            availableDays.push({
                date,
                label: formatDate(date, 'EEE', dateLocale()),
                fullLabel: formatDate(date, 'MMM d', dateLocale()),
                key: formatDate(date, 'yyyy-MM-dd'),
            });
        }
        return availableDays;
    }, [deadlineDate, i18n.language]);

    const selectedDay = days[selectedDateIndex] || days[0];

    // Mutual count across the committed selection (shown in the summary).
    const mutualCount = useMemo(
        () => Array.from(selectedSlots).filter(s => processedOpponentKeys.has(s)).length,
        [selectedSlots, processedOpponentKeys],
    );

    useEffect(() => {
        if (!pickerVisible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setPickerVisible(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [pickerVisible]);

    const openPicker = () => {
        setDraftSlots(new Set(selectedSlots));
        setSelectedDateIndex(0);
        setPickerVisible(true);
    };

    useEffect(() => {
        if (!openRequested) return;
        onOpenRequestHandled?.();
        // Nothing to pick once the deadline has passed; the closed card says so on its own.
        if (days.length > 0) openPicker();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openRequested]);

    const toggleDraftSlot = (dayKey: string, hour: number) => {
        const slotDate = new Date(dayKey);
        slotDate.setHours(hour, 0, 0, 0);
        const isExpired = deadlineDate && slotDate.getTime() > deadlineDate.getTime();
        const isPast = slotDate.getTime() < new Date().getTime();
        if (isExpired || isPast) return;

        const slotId = `${dayKey}-${hour}`;
        setDraftSlots(prev => {
            const next = new Set(prev);
            if (next.has(slotId)) next.delete(slotId);
            else next.add(slotId);
            return next;
        });
    };

    const handleConfirm = async () => {
        if (draftSlots.size === 0) return;
        const committed = new Set(draftSlots);
        const dateTimeSlots = buildDateTimeSlots(committed);

        // Flip to the summary straight away — the round-trip is otherwise a visible stall — but
        // remember what was on screen first. A rejected submit used to keep the optimistic
        // "Availability sent" forever while the server had stored nothing, so the player believed
        // they had answered and the organizer saw them as silent.
        const previous = selectedSlots;
        setSelectedSlots(committed);
        setPickerVisible(false);
        setSubmitError(null);

        try {
            await onSubmit(Array.from(committed), dateTimeSlots);
        } catch (error: any) {
            console.error('[HourlyAvailabilityPicker] Submit failed:', error);
            setSelectedSlots(previous);
            setSubmitError(error?.message || t('schedule.submitFailed'));
        }
    };

    const formatHour = (hour: number) => `${hour.toString().padStart(2, '0')}:00`;

    const isOpponentAvailable = (dayKey: string, hour: number) => processedOpponentKeys.has(`${dayKey}-${hour}`);

    if (days.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-8 bg-background-deep rounded-xl border border-ink/10/20">
                <Clock size={48} className="text-ink-5" />
                <p className="text-ink-3 font-bold text-center mt-4">
                    {t('schedule.closedDeadlinePassed')}
                </p>
            </div>
        );
    }

    const draftMutualCount = Array.from(draftSlots).filter(s => processedOpponentKeys.has(s)).length;

    return (
        <div>
            {/* Opponent — who this match is against, prominent at the top */}
            <div className="bg-background-deep rounded-xl p-3 border border-ink/5 mb-3 flex flex-row items-center gap-3">
                <span className="rounded-full p-0.5 bg-indigo-500/25 shrink-0">
                    <PlayerAvatar src={opponentAvatarUrl} name={opponentName} size="md" />
                </span>
                <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-info/70">{t('schedule.opponent')}</p>
                    <p className="text-[17px] font-semibold text-ink mt-0.5 truncate">{opponentName}</p>
                </div>
                <span className="bg-ink/[0.05] border border-ink/[0.08] rounded-xl px-2.5 py-1.5 shrink-0">
                    <span className="text-[11px] font-semibold italic text-ink-2 tracking-wider">VS</span>
                </span>
            </div>

            {/* Deadline */}
            <div className="bg-background-deep rounded-xl p-3.5 border border-ink/5 mb-4 flex flex-row items-center gap-3">
                <span className="w-9 h-9 shrink-0 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                    <Calendar size={16} style={{ color: 'rgb(var(--warning))' }} />
                </span>
                <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-ink-4">{t('schedule.deadline')}</p>
                    <p className="text-sm text-ink-2 font-bold mt-0.5">{displayDeadline}</p>
                </div>
            </div>

            {submitError && (
                <div className="mb-3 rounded-xl bg-destructive/[0.08] border border-destructive/25 px-4 py-3 flex flex-row items-center gap-2.5">
                    <AlertCircle size={16} className="text-destructive shrink-0" />
                    <p className="flex-1 text-[11px] font-bold text-destructive">{submitError}</p>
                </div>
            )}

            {hasSubmitted ? (
                /* ───────── Submitted summary ───────── */
                <div className="rounded-xl bg-emerald-500/[0.07] border border-emerald-500/20 p-5 flex flex-col items-center">
                    <span className="w-14 h-14 rounded-xl bg-emerald-500/15 flex items-center justify-center mb-3 text-primary">
                        <CheckCheck size={28} />
                    </span>
                    <p className="text-ink font-semibold text-base uppercase tracking-tight w-full text-center truncate">
                        {t('schedule.availabilitySent')}
                    </p>
                    <p className="text-xs text-ink-3 mt-1 text-center">{tw('schedule.waitingForConfirm', { name: opponentName })}</p>

                    {/* Mini stats */}
                    <div className="flex flex-row gap-2.5 mt-4 w-full">
                        <div className="flex-1 bg-ink/[0.03] border border-ink/[0.06] rounded-xl py-3 flex flex-col items-center">
                            <span className="text-2xl font-semibold text-info">{selectedSlots.size}</span>
                            <span className="text-xs font-semibold text-ink-4 mt-0.5">{t('schedule.slots')}</span>
                        </div>
                        <div className="flex-1 bg-ink/[0.03] border border-ink/[0.06] rounded-xl py-3 flex flex-col items-center">
                            <span className="text-2xl font-semibold text-primary">{mutualCount}</span>
                            <span className="text-xs font-semibold text-ink-4 mt-0.5">{t('schedule.mutual')}</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openPicker}
                        className="mt-4 w-full h-12 rounded-xl bg-ink/[0.04] border border-ink/[0.08] flex flex-row items-center justify-center gap-2 hover:bg-ink/[0.08] transition-colors"
                    >
                        <Pencil size={16} className="text-ink-3" />
                        <span className="text-xs font-semibold text-ink-2">{t('schedule.editSlots')}</span>
                    </button>

                    {/* Even after availability is sent, let the user break the "waiting for opponent"
                        lock if they already agreed on a time outside the app. */}
                    {onMarkScheduled && (
                        <>
                            <div className="flex flex-row items-center w-full my-3">
                                <span className="flex-1 h-px bg-ink/[0.06]" />
                                <span className="text-xs font-semibold text-ink-4 px-3">{t('common:or')}</span>
                                <span className="flex-1 h-px bg-ink/[0.06]" />
                            </div>

                            <button
                                type="button"
                                onClick={onMarkScheduled}
                                className="w-full rounded-xl bg-emerald-500/[0.08] border border-emerald-500/20 flex flex-row items-center px-4 py-3.5 gap-3 text-left hover:bg-emerald-500/[0.12] transition-colors"
                            >
                                <span className="w-9 h-9 shrink-0 rounded-xl bg-emerald-500/[0.12] border border-emerald-500/20 flex items-center justify-center text-primary">
                                    <CheckCircle2 size={18} />
                                </span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-[13px] font-semibold text-ink leading-tight">
                                        {t('schedule.alreadyAgreed')}
                                    </span>
                                    <span className="block text-[11px] text-ink-3 mt-0.5">
                                        {t('schedule.scheduleNowHint')}
                                    </span>
                                </span>
                                <ChevronRight size={16} className="text-ink-4 shrink-0" />
                            </button>
                        </>
                    )}
                </div>
            ) : (
                /* ───────── Choice cards ───────── */
                <>
                    <p className="text-xs font-semibold text-ink-4 mb-3 ml-1">
                        {t('schedule.howToSchedule')}
                    </p>

                    {/* Already agreed outside app */}
                    {onMarkScheduled && (
                        <button
                            type="button"
                            onClick={onMarkScheduled}
                            className="w-full rounded-xl border border-ink/[0.07] bg-ink/[0.03] flex flex-row items-center px-4 py-4 gap-3.5 text-left transition-transform active:scale-[0.99] hover:bg-ink/[0.06]"
                        >
                            <span className="w-11 h-11 shrink-0 rounded-xl bg-emerald-500/[0.12] border border-emerald-500/20 flex items-center justify-center text-primary">
                                <CheckCircle2 size={22} />
                            </span>
                            <span className="flex-1 min-w-0">
                                <span className="block text-[15px] font-semibold text-ink leading-tight">
                                    {t('schedule.alreadyAgreed')}
                                </span>
                                <span className="block text-[12px] text-ink-3 mt-0.5">
                                    {t('schedule.skipSchedulingHint')}
                                </span>
                            </span>
                            <ChevronRight size={16} className="text-ink-4 shrink-0" />
                        </button>
                    )}

                    {/* OR divider */}
                    {onMarkScheduled && (
                        <div className="flex flex-row items-center my-3.5">
                            <span className="flex-1 h-px bg-ink/[0.06]" />
                            <span className="text-xs font-semibold text-ink-4 px-3">{t('common:or')}</span>
                            <span className="flex-1 h-px bg-ink/[0.06]" />
                        </div>
                    )}

                    {/* Set availability in app — primary action that opens the picker */}
                    <button
                        type="button"
                        onClick={openPicker}
                        className="w-full rounded-xl border border-indigo-400/25 bg-indigo-500/[0.12] flex flex-row items-center px-4 py-4 gap-3.5 text-left transition-transform active:scale-[0.99] hover:bg-indigo-500/[0.18]"
                        style={{ boxShadow: '0 6px 16px rgba(74,84,214,0.22)' }}
                    >
                        <span className="w-11 h-11 shrink-0 rounded-xl bg-indigo-500/25 border border-indigo-400/30 flex items-center justify-center" style={{ color: 'rgb(var(--info))' }}>
                            <CalendarClock size={22} />
                        </span>
                        <span className="flex-1 min-w-0">
                            <span className="block text-[15px] font-semibold text-ink leading-tight">{t('schedule.setYourAvailability')}</span>
                            <span className="block text-[12px] text-ink-2/80 mt-0.5 truncate">
                                {tw('schedule.pickTimesVs', { name: opponentName })}
                            </span>
                        </span>
                        <span className="w-7 h-7 shrink-0 rounded-full bg-indigo-500/30 flex items-center justify-center" style={{ color: 'rgb(var(--info))' }}>
                            <ChevronRight size={15} />
                        </span>
                    </button>
                </>
            )}

            {/* ───────── Time picker overlay ───────── */}
            {pickerVisible && (
                <div
                    className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-pine/40 backdrop-blur-[3px] animate-fade-in"
                    role="dialog"
                    aria-modal="true"
                    aria-label={t('schedule.setAvailability')}
                >
                    <button
                        type="button"
                        aria-label={t('common:close')}
                        className="absolute inset-0 cursor-default"
                        onClick={() => setPickerVisible(false)}
                    />

                    {/* Wide enough on desktop for the whole week in one row and the day's 24 hours in
                        three rows of eight, so nothing inside has to scroll. */}
                    <div className="relative bg-card w-full sm:max-w-[760px] max-h-[92vh] rounded-t-xl sm:rounded-xl border-t sm:border border-ink/10 shadow-float overflow-y-auto animate-slide-up px-5 pt-3 pb-5 sm:px-7 sm:pt-6 sm:pb-6">
                        {/* Drag handle — phone sheet affordance only */}
                        <span aria-hidden className="block w-10 h-1 bg-ink/15 rounded-full mx-auto mb-4 sm:hidden" />

                        {/* Header: title and who it's against on the left, close on the right */}
                        <div className="flex flex-row items-start justify-between gap-4 mb-5">
                            <div className="flex min-w-0 items-center gap-3">
                                <PlayerAvatar src={opponentAvatarUrl} name={opponentName} size="md" />
                                <div className="min-w-0">
                                    <h3 className="text-xl font-semibold text-ink">{t('schedule.setAvailability')}</h3>
                                    <p className="mt-0.5 truncate text-sm text-ink-3">{t('schedule.schedulingAgainst')} <span className="font-semibold text-ink">{opponentName}</span></p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPickerVisible(false)}
                                aria-label={t('common:close')}
                                className="web-icon-button"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Date tabs: a scrolling strip on a phone, the full week in one row from sm */}
                        <div className="no-scrollbar flex flex-row gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-7 sm:overflow-visible sm:pb-0">
                            {days.map((day, index) => {
                                const isSelected = selectedDateIndex === index;
                                const hasSelectedSlots = Array.from(draftSlots).some(s => s.startsWith(day.key));
                                const hasOpponentSlots = Array.from(processedOpponentKeys).some(s => s.startsWith(day.key));

                                return (
                                    <button
                                        key={day.key}
                                        type="button"
                                        onClick={() => setSelectedDateIndex(index)}
                                        aria-pressed={isSelected}
                                        className={cn(
                                            'relative shrink-0 min-w-[74px] px-2 py-2.5 rounded-lg flex flex-col items-center border transition-colors sm:min-w-0',
                                            isSelected
                                                ? 'bg-primary/[0.08] border-primary/60'
                                                : 'bg-card border-ink/10 hover:border-ink/25 hover:bg-card-elevated',
                                        )}
                                    >
                                        <span className={cn('text-sm font-semibold capitalize', isSelected ? 'text-ink' : 'text-ink-2')}>
                                            {day.label}
                                        </span>
                                        <span className={cn('text-xs mt-0.5', isSelected ? 'text-primary' : 'text-ink-4')}>
                                            {day.fullLabel}
                                        </span>
                                        <span className="absolute top-1.5 right-1.5 flex flex-row gap-0.5">
                                            {!isSelected && hasSelectedSlots && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                                            {!isSelected && hasOpponentSlots && <span className="w-1.5 h-1.5 rounded-full bg-warning" />}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Hourly grid */}
                        <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
                            {HOURS.map(hour => {
                                const dayKey = selectedDay.key;
                                const slotId = `${dayKey}-${hour}`;
                                const isSelected = draftSlots.has(slotId);
                                const opponentAvail = isOpponentAvailable(dayKey, hour);
                                const isMutual = isSelected && opponentAvail;

                                const slotDate = new Date(selectedDay.date);
                                slotDate.setHours(hour, 0, 0, 0);
                                const isAfterDeadline = deadlineDate && slotDate.getTime() > deadlineDate.getTime();
                                const isPast = slotDate.getTime() < new Date().getTime();
                                const isDisabled = !!isAfterDeadline || isPast;
                                const isInactive = isDisabled && !isSelected && !opponentAvail;

                                return (
                                    <button
                                        key={slotId}
                                        type="button"
                                        onClick={() => toggleDraftSlot(dayKey, hour)}
                                        disabled={isDisabled}
                                        aria-pressed={isSelected}
                                        className={cn(
                                            'relative h-11 rounded-lg flex items-center justify-center border transition-colors',
                                            isInactive
                                                ? 'border-transparent bg-ink/[0.025]'
                                                : isMutual
                                                    ? 'border-pine bg-pine'
                                                    : isSelected
                                                        ? 'border-primary bg-primary'
                                                        : opponentAvail
                                                            ? 'border-warning/40 bg-warning/[0.1] hover:bg-warning/[0.16]'
                                                            : 'border-ink/10 bg-card hover:border-primary/50 hover:bg-primary/[0.05]',
                                        )}
                                    >
                                        {isMutual ? (
                                            <span className="flex items-center gap-1.5 text-mint">
                                                <CheckCheck size={14} />
                                                <span className="font-figure text-[15px] font-semibold tabular-nums">{formatHour(hour)}</span>
                                            </span>
                                        ) : (
                                            <span
                                                className={cn(
                                                    'font-figure text-[15px] tabular-nums',
                                                    isInactive ? 'text-ink-5 font-medium'
                                                        : isSelected ? 'text-primary-foreground font-semibold'
                                                            : opponentAvail ? 'text-warning font-semibold'
                                                                : 'text-ink-2 font-semibold',
                                                )}
                                            >
                                                {formatHour(hour)}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Legend */}
                        <div className="mt-4 flex flex-row flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-3">
                            <span className="flex flex-row items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm bg-primary" />{t('schedule.yourChoice')}</span>
                            <span className="flex flex-row items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm border border-warning/40 bg-warning/[0.15]" />{t('schedule.opponent')}</span>
                            <span className="flex flex-row items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm bg-pine" />{t('schedule.mutualSlot')}</span>
                        </div>

                        {/* Confirm */}
                        <button
                            type="button"
                            onClick={handleConfirm}
                            disabled={draftSlots.size === 0}
                            className={cn(
                                'w-full h-12 rounded-lg flex flex-row items-center justify-center gap-2 mt-5 transition-colors',
                                draftSlots.size > 0 ? 'bg-primary hover:bg-primary-bright' : 'bg-ink/[0.04] border border-ink/[0.08] cursor-not-allowed',
                            )}
                        >
                            <Send size={17} className={draftSlots.size > 0 ? 'text-primary-foreground' : 'text-ink-5'} />
                            <span
                                className={cn(
                                    'font-semibold text-[15px] truncate',
                                    draftSlots.size > 0 ? 'text-primary-foreground' : 'text-ink-5',
                                )}
                            >
                                {draftMutualCount > 0
                                    ? t('schedule.confirmWithMutual', { count: draftSlots.size, mutual: draftMutualCount })
                                    : t('schedule.confirmAvailability', { count: draftSlots.size })}
                            </span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
