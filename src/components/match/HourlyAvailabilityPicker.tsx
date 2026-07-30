import { useEffect, useMemo, useState } from 'react';
import { Calendar, CalendarClock, CheckCheck, CheckCircle2, ChevronRight, Clock, Pencil, Send, X } from 'lucide-react';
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
}

// Generate hours from 00:00 to 23:00
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const formatDate = (date: Date, format: string) => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    if (format === 'EEE') return days[date.getDay()];
    if (format === 'MMM d') return `${months[date.getMonth()]} ${date.getDate()}`;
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
}: HourlyAvailabilityPickerProps) {
    const initialKeys = useMemo(
        () => new Set((initialSlots || []).map(toSlotKey).filter(Boolean)),
        [initialSlots],
    );

    // Committed selection (what was sent to the server)
    const [selectedSlots, setSelectedSlots] = useState<Set<string>>(initialKeys);
    // Working selection used only inside the picker overlay
    const [draftSlots, setDraftSlots] = useState<Set<string>>(initialKeys);
    const [pickerVisible, setPickerVisible] = useState(false);
    const [selectedDateIndex, setSelectedDateIndex] = useState(0);

    const hasSubmitted = selectedSlots.size > 0;

    const deadlineDate = useMemo(() => {
        if (!deadline || deadline === 'TBD') return null;
        const d = parseUtcDate(deadline);
        return isNaN(d.getTime()) ? null : d;
    }, [deadline]);

    const displayDeadline = useMemo(() => {
        if (!deadlineDate) return deadline;
        return deadlineDate.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) +
            ', ' +
            deadlineDate.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
    }, [deadlineDate, deadline]);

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
                label: formatDate(date, 'EEE'),
                fullLabel: formatDate(date, 'MMM d'),
                key: formatDate(date, 'yyyy-MM-dd'),
            });
        }
        return availableDays;
    }, [deadlineDate]);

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
        setSelectedSlots(committed);
        setPickerVisible(false);
        await onSubmit(Array.from(committed), dateTimeSlots);
    };

    const formatHour = (hour: number) => `${hour.toString().padStart(2, '0')}:00`;

    const isOpponentAvailable = (dayKey: string, hour: number) => processedOpponentKeys.has(`${dayKey}-${hour}`);

    if (days.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-8 bg-slate-900/40 rounded-3xl border border-slate-800/20">
                <Clock size={48} className="text-slate-600" />
                <p className="text-slate-400 font-bold text-center mt-4">
                    Availability selection is closed (Deadline Passed).
                </p>
            </div>
        );
    }

    const draftMutualCount = Array.from(draftSlots).filter(s => processedOpponentKeys.has(s)).length;

    return (
        <div>
            {/* Opponent — who this match is against, prominent at the top */}
            <div className="bg-slate-800/40 rounded-2xl p-3 border border-white/5 mb-3 flex flex-row items-center gap-3">
                <span className="rounded-full p-0.5 bg-indigo-500/25 shrink-0">
                    <PlayerAvatar src={opponentAvatarUrl} name={opponentName} size="md" />
                </span>
                <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-black text-indigo-300/70 uppercase tracking-[2px]">Opponent</p>
                    <p className="text-[17px] font-black text-white mt-0.5 truncate">{opponentName}</p>
                </div>
                <span className="bg-white/[0.05] border border-white/[0.08] rounded-xl px-2.5 py-1.5 shrink-0">
                    <span className="text-[11px] font-black italic text-slate-300 tracking-wider">VS</span>
                </span>
            </div>

            {/* Deadline */}
            <div className="bg-slate-800/40 rounded-2xl p-3.5 border border-white/5 mb-4 flex flex-row items-center gap-3">
                <span className="w-9 h-9 shrink-0 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                    <Calendar size={16} style={{ color: '#FBBF24' }} />
                </span>
                <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-[2px]">Deadline</p>
                    <p className="text-sm text-slate-200 font-bold mt-0.5">{displayDeadline}</p>
                </div>
            </div>

            {hasSubmitted ? (
                /* ───────── Submitted summary ───────── */
                <div className="rounded-[24px] bg-emerald-500/[0.07] border border-emerald-500/20 p-5 flex flex-col items-center">
                    <span className="w-14 h-14 rounded-2xl bg-emerald-500/15 flex items-center justify-center mb-3 text-primary">
                        <CheckCheck size={28} />
                    </span>
                    <p className="text-white font-black text-base uppercase tracking-tight w-full text-center truncate">
                        Availability Sent
                    </p>
                    <p className="text-xs text-slate-400 mt-1 text-center">Waiting for {opponentName} to confirm</p>

                    {/* Mini stats */}
                    <div className="flex flex-row gap-2.5 mt-4 w-full">
                        <div className="flex-1 bg-white/[0.03] border border-white/[0.06] rounded-2xl py-3 flex flex-col items-center">
                            <span className="text-2xl font-black text-indigo-300">{selectedSlots.size}</span>
                            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">Slots</span>
                        </div>
                        <div className="flex-1 bg-white/[0.03] border border-white/[0.06] rounded-2xl py-3 flex flex-col items-center">
                            <span className="text-2xl font-black text-emerald-400">{mutualCount}</span>
                            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">Mutual</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openPicker}
                        className="mt-4 w-full h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex flex-row items-center justify-center gap-2 hover:bg-white/[0.08] transition-colors"
                    >
                        <Pencil size={16} className="text-slate-400" />
                        <span className="text-xs font-black text-slate-300 uppercase tracking-widest">Edit Slots</span>
                    </button>

                    {/* Even after availability is sent, let the user break the "waiting for opponent"
                        lock if they already agreed on a time outside the app. */}
                    {onMarkScheduled && (
                        <>
                            <div className="flex flex-row items-center w-full my-3">
                                <span className="flex-1 h-px bg-white/[0.06]" />
                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-[3px] px-3">OR</span>
                                <span className="flex-1 h-px bg-white/[0.06]" />
                            </div>

                            <button
                                type="button"
                                onClick={onMarkScheduled}
                                className="w-full rounded-2xl bg-emerald-500/[0.08] border border-emerald-500/20 flex flex-row items-center px-4 py-3.5 gap-3 text-left hover:bg-emerald-500/[0.12] transition-colors"
                            >
                                <span className="w-9 h-9 shrink-0 rounded-xl bg-emerald-500/[0.12] border border-emerald-500/20 flex items-center justify-center text-primary">
                                    <CheckCircle2 size={18} />
                                </span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-[13px] font-black text-white leading-tight">
                                        Already agreed on a time?
                                    </span>
                                    <span className="block text-[11px] text-slate-400 mt-0.5">
                                        Schedule now without waiting and report directly
                                    </span>
                                </span>
                                <ChevronRight size={16} className="text-slate-500 shrink-0" />
                            </button>
                        </>
                    )}
                </div>
            ) : (
                /* ───────── Choice cards ───────── */
                <>
                    <p className="text-[11px] font-black text-slate-500 uppercase tracking-[2px] mb-3 ml-1">
                        How do you want to schedule?
                    </p>

                    {/* Already agreed outside app */}
                    {onMarkScheduled && (
                        <button
                            type="button"
                            onClick={onMarkScheduled}
                            className="w-full rounded-[22px] border border-white/[0.07] bg-white/[0.03] flex flex-row items-center px-4 py-4 gap-3.5 text-left transition-transform active:scale-[0.99] hover:bg-white/[0.06]"
                        >
                            <span className="w-11 h-11 shrink-0 rounded-2xl bg-emerald-500/[0.12] border border-emerald-500/20 flex items-center justify-center text-primary">
                                <CheckCircle2 size={22} />
                            </span>
                            <span className="flex-1 min-w-0">
                                <span className="block text-[15px] font-black text-white leading-tight">
                                    Already agreed on a time?
                                </span>
                                <span className="block text-[12px] text-slate-400 mt-0.5">
                                    Skip scheduling and report directly
                                </span>
                            </span>
                            <ChevronRight size={16} className="text-slate-500 shrink-0" />
                        </button>
                    )}

                    {/* OR divider */}
                    {onMarkScheduled && (
                        <div className="flex flex-row items-center my-3.5">
                            <span className="flex-1 h-px bg-white/[0.06]" />
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[3px] px-3">OR</span>
                            <span className="flex-1 h-px bg-white/[0.06]" />
                        </div>
                    )}

                    {/* Set availability in app — primary action that opens the picker */}
                    <button
                        type="button"
                        onClick={openPicker}
                        className="w-full rounded-[22px] border border-indigo-400/25 bg-indigo-500/[0.12] flex flex-row items-center px-4 py-4 gap-3.5 text-left transition-transform active:scale-[0.99] hover:bg-indigo-500/[0.18]"
                        style={{ boxShadow: '0 6px 16px rgba(99,102,241,0.22)' }}
                    >
                        <span className="w-11 h-11 shrink-0 rounded-2xl bg-indigo-500/25 border border-indigo-400/30 flex items-center justify-center" style={{ color: '#A5B4FC' }}>
                            <CalendarClock size={22} />
                        </span>
                        <span className="flex-1 min-w-0">
                            <span className="block text-[15px] font-black text-white leading-tight">Set your availability</span>
                            <span className="block text-[12px] text-slate-300/80 mt-0.5 truncate">
                                Pick times you can play vs {opponentName}
                            </span>
                        </span>
                        <span className="w-7 h-7 shrink-0 rounded-full bg-indigo-500/30 flex items-center justify-center" style={{ color: '#C7D2FE' }}>
                            <ChevronRight size={15} />
                        </span>
                    </button>
                </>
            )}

            {/* ───────── Time picker overlay ───────── */}
            {pickerVisible && (
                <div
                    className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/70 animate-fade-in"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Set availability"
                >
                    <button
                        type="button"
                        aria-label="Close"
                        className="absolute inset-0 cursor-default"
                        onClick={() => setPickerVisible(false)}
                    />

                    <div className="relative bg-background-deep w-full sm:max-w-xl max-h-[90vh] rounded-t-[32px] sm:rounded-[32px] border-t sm:border border-white/[0.08] overflow-y-auto animate-slide-up px-5 pt-3 pb-5">
                        {/* Drag handle — phone sheet affordance only */}
                        <span aria-hidden className="block w-10 h-1 bg-white/15 rounded-full mx-auto mb-4 sm:hidden" />

                        {/* Header */}
                        <div className="flex flex-row items-start justify-between mb-3 gap-3">
                            <div className="flex-1 min-w-0">
                                <h3 className="text-xl font-black text-white tracking-tight">Set availability</h3>
                                <p className="text-[12px] text-slate-500 mt-0.5">Click the hours you're free to play</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPickerVisible(false)}
                                aria-label="Close"
                                className="w-10 h-10 shrink-0 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-slate-400 hover:text-foreground transition-colors"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Opponent banner */}
                        <div className="flex flex-row items-center gap-3 bg-indigo-500/[0.08] border border-indigo-400/20 rounded-2xl px-3 py-2.5 mb-4">
                            <PlayerAvatar src={opponentAvatarUrl} name={opponentName} size="md" className="border-indigo-400/40" />
                            <div className="flex-1 min-w-0">
                                <p className="text-[9px] font-black text-indigo-300/70 uppercase tracking-[2px]">
                                    You're scheduling against
                                </p>
                                <p className="text-[16px] font-black text-white truncate">{opponentName}</p>
                            </div>
                            <span className="bg-white/[0.06] border border-white/[0.1] rounded-xl px-2.5 py-1.5 shrink-0">
                                <span className="text-[11px] font-black italic text-slate-300 tracking-wider">VS</span>
                            </span>
                        </div>

                        {/* Date tabs */}
                        <div className="flex flex-row gap-2 overflow-x-auto pb-1">
                            {days.map((day, index) => {
                                const isSelected = selectedDateIndex === index;
                                const hasSelectedSlots = Array.from(draftSlots).some(s => s.startsWith(day.key));
                                const hasOpponentSlots = Array.from(processedOpponentKeys).some(s => s.startsWith(day.key));

                                return (
                                    <button
                                        key={day.key}
                                        type="button"
                                        onClick={() => setSelectedDateIndex(index)}
                                        className={cn(
                                            'relative shrink-0 px-4 py-2.5 rounded-2xl flex flex-col items-center min-w-[74px] border transition-colors',
                                            isSelected
                                                ? 'bg-indigo-600 border-indigo-400/40'
                                                : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]',
                                        )}
                                    >
                                        <span className={cn('text-[11px] font-black uppercase tracking-tight', isSelected ? 'text-white' : 'text-slate-400')}>
                                            {day.label}
                                        </span>
                                        <span className={cn('text-[10px] mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                                            {day.fullLabel}
                                        </span>
                                        <span className="absolute top-1 right-1 flex flex-row gap-0.5">
                                            {!isSelected && hasSelectedSlots && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                                            {!isSelected && hasOpponentSlots && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Hourly grid */}
                        <div className="bg-slate-900/40 rounded-2xl border border-white/5 p-2.5 mt-3">
                            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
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
                                            className={cn(
                                                'relative h-12 rounded-xl flex items-center justify-center',
                                                isInactive
                                                    ? 'bg-white/[0.02] border border-white/[0.04] opacity-40'
                                                    : isMutual
                                                        ? 'bg-emerald-500/20 border border-emerald-500/40'
                                                        : isSelected
                                                            ? 'bg-indigo-600/80 border border-indigo-400/40'
                                                            : opponentAvail
                                                                ? 'bg-amber-500/15 border border-amber-500/25'
                                                                : 'bg-white/[0.04] border border-white/[0.08]',
                                            )}
                                        >
                                            {isMutual ? (
                                                <>
                                                    <span className="flex flex-col items-center justify-center text-primary">
                                                        <CheckCheck size={14} />
                                                        <span className="text-[9px] text-emerald-300 uppercase font-black tracking-tighter -mt-0.5">
                                                            Mutual
                                                        </span>
                                                    </span>
                                                    <span aria-hidden className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                                </>
                                            ) : (
                                                <span className="flex flex-row items-center justify-center gap-1">
                                                    {opponentAvail && !isSelected && (
                                                        <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-0.5" />
                                                    )}
                                                    <span
                                                        className={cn(
                                                            'text-sm',
                                                            isInactive ? 'text-slate-600 font-normal'
                                                                : isSelected ? 'text-white font-black'
                                                                    : opponentAvail ? 'text-amber-300 font-black'
                                                                        : 'text-slate-400 font-bold',
                                                        )}
                                                    >
                                                        {formatHour(hour)}
                                                    </span>
                                                    {isSelected && <CheckCircle2 size={12} style={{ color: '#c7d2fe' }} />}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Legend */}
                        <div className="bg-white/[0.03] rounded-xl px-4 py-2 flex flex-row items-center justify-center gap-4 flex-wrap mt-3">
                            <span className="flex flex-row items-center gap-1.5">
                                <span aria-hidden className="w-2.5 h-2.5 rounded-sm bg-indigo-600/80 border border-indigo-400/30" />
                                <span className="text-[10px] text-slate-400 font-medium uppercase tracking-tight">Your Choice</span>
                            </span>
                            <span className="flex flex-row items-center gap-1.5">
                                <span aria-hidden className="w-2.5 h-2.5 rounded-sm bg-amber-500/15 border border-amber-500/20" />
                                <span className="text-[10px] text-slate-400 font-medium uppercase tracking-tight">Opponent</span>
                            </span>
                            <span className="flex flex-row items-center gap-1.5">
                                <span aria-hidden className="w-2.5 h-2.5 rounded-sm bg-emerald-500/20 border border-emerald-500/30" />
                                <span className="text-[10px] text-slate-400 font-medium uppercase tracking-tight">Mutual Slot</span>
                            </span>
                        </div>

                        {/* Confirm */}
                        <button
                            type="button"
                            onClick={handleConfirm}
                            disabled={draftSlots.size === 0}
                            className={cn(
                                'w-full h-14 rounded-2xl flex flex-row items-center justify-center gap-2 mt-3',
                                draftSlots.size > 0 ? 'bg-indigo-600' : 'bg-white/[0.04] border border-white/[0.06]',
                            )}
                            style={draftSlots.size > 0 ? { boxShadow: '0 4px 12px rgba(99,102,241,0.4)' } : undefined}
                        >
                            <Send size={18} className={draftSlots.size > 0 ? 'text-white' : 'text-slate-600'} />
                            <span
                                className={cn(
                                    'font-black text-base uppercase tracking-wider truncate',
                                    draftSlots.size > 0 ? 'text-white' : 'text-slate-600',
                                )}
                            >
                                {draftMutualCount > 0
                                    ? `Confirm (${draftSlots.size} · ${draftMutualCount} mutual)`
                                    : `Confirm Availability (${draftSlots.size})`}
                            </span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
