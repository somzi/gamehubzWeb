import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowDown, Hourglass, Infinity as InfinityIcon, Lock, LockOpen, X } from 'lucide-react';
import { SegmentedToggle } from '../ui/SegmentedToggle';
import { BestOfInput } from '../match/BestOfInput';
import { normalizeBestOf } from '../../lib/series';

/** Round format as the caller's save path receives it. `changed` = only send it when it moved. */
export interface RoundFormatChange {
    bestOf: number | null;
    tiebreakBestOf: number | null;
    changed: boolean;
}

interface RoundScheduleModalProps {
    visible: boolean;
    onClose: () => void;
    onSave: (openAt: string | null, deadline: string | null, format: RoundFormatChange) => void;
    roundNumber: number;
    initialOpenAt?: string | null;
    initialDeadline?: string | null;
    /** Round's own Best-of override. Null = the round follows the tournament default. */
    initialBestOf?: number | null;
    initialTiebreakBestOf?: number | null;
    /** Tournament default, shown on the "Default" chip so the organizer knows what it inherits. */
    tournamentBestOf?: number;
    /** Hides the tiebreak row outside knockout, where a level series is simply a draw. */
    hasKnockout?: boolean;
}

/**
 * Values arrive either as backend UTC ISO ("2026-07-07T02:00:00.000Z") or as the input's local
 * "YYYY-MM-DDTHH:mm" — the space→T swap makes both parseable, with the Z (or its absence) deciding
 * UTC vs local, matching how the save path parses.
 */
const parseValue = (val: string | null): Date | null => {
    if (!val) return null;
    const d = new Date(val.replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d;
};

/**
 * League rounds that wait for the previous round to finish carry DateTime.MaxValue (year 9999) as
 * their open time — a lock sentinel, not a real schedule.
 */
const isLockSentinel = (d: Date | null): boolean => !!d && d.getFullYear() > 9000;

/**
 * `<input type="datetime-local">` needs a local wall-clock string. Building it from the parts (not
 * toISOString, which is UTC) is what keeps a 20:00 deadline reading as 20:00 in the organiser's
 * own timezone.
 */
const toInputValue = (d: Date | null): string => {
    if (!d) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * One round's Best-of override. The leading segment is the inherit case — "Tournament default" for
 * the format, "Same" for the tiebreak — so clearing an override is one click and never needs a
 * separate control.
 */
function BestOfField({ label, value, onChange, inheritLabel, inheritFallback, hint }: {
    label: string;
    /** Null = inherit (tournament default, or "same as the round" for a tiebreak). */
    value: number | null;
    onChange: (v: number | null) => void;
    inheritLabel: string;
    /** Length the field starts on when the organizer switches away from inherit. */
    inheritFallback: number;
    hint: string;
}) {
    const { t } = useTranslation('match');
    return (
        <div>
            <span className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-widest">{label}</span>

            <SegmentedToggle
                label={label}
                options={[
                    { value: 'inherit', label: inheritLabel },
                    { value: 'custom', label: t('round.override') },
                ]}
                value={value == null ? 'inherit' : 'custom'}
                onChange={v => onChange(v === 'inherit' ? null : normalizeBestOf(inheritFallback))}
            />

            {value != null && (
                <div className="mt-3">
                    <BestOfInput value={normalizeBestOf(value)} onChange={onChange} />
                </div>
            )}

            <p className="text-[11px] text-slate-500 mt-2 leading-4">{hint}</p>
        </div>
    );
}

const formatWindow = (ms: number): string => {
    const totalHours = Math.round(ms / 3600000);
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    if (days === 0) return `${hours}h`;
    if (hours === 0) return `${days}d`;
    return `${days}d ${hours}h`;
};

/**
 * Web port of gamehubz-mobile/src/components/modals/RoundScheduleModal.tsx.
 *
 * The mobile version drives two `DateTimePickerModal` sheets; the web uses the browser's own
 * `datetime-local` control instead, so that extra modal has no web counterpart. The emitted value
 * is the same "YYYY-MM-DDTHH:mm" local string the mobile picker produced, which means the caller's
 * save path (`new Date(str.replace(' ', 'T')).toISOString()`) works unchanged.
 */
export function RoundScheduleModal({
    visible,
    onClose,
    onSave,
    roundNumber,
    initialOpenAt,
    initialDeadline,
    initialBestOf = null,
    initialTiebreakBestOf = null,
    tournamentBestOf = 1,
    hasKnockout = false,
}: RoundScheduleModalProps) {
    const { t } = useTranslation('match');
    const { t: tc } = useTranslation('common');
    const { t: tw } = useTranslation('web');
    const [openAt, setOpenAt] = useState<string | null>(initialOpenAt || null);
    const [deadline, setDeadline] = useState<string | null>(initialDeadline || null);
    const [bestOf, setBestOf] = useState<number | null>(initialBestOf ?? null);
    const [tiebreakBestOf, setTiebreakBestOf] = useState<number | null>(initialTiebreakBestOf ?? null);

    useEffect(() => {
        if (visible) {
            setOpenAt(initialOpenAt || null);
            setDeadline(initialDeadline || null);
            setBestOf(initialBestOf ?? null);
            setTiebreakBestOf(initialTiebreakBestOf ?? null);
        }
    }, [visible, initialOpenAt, initialDeadline, initialBestOf, initialTiebreakBestOf]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    const openDate = parseValue(openAt);
    const deadlineDate = parseValue(deadline);
    // The lock sentinel isn't a real open time — leave it out of the window math so a deadline can
    // still be edited on a locked round.
    const openIsLocked = isLockSentinel(openDate);
    const windowMs = openDate && !openIsLocked && deadlineDate
        ? deadlineDate.getTime() - openDate.getTime()
        : null;
    const isInvalid = windowMs !== null && windowMs <= 0;

    // Only send the format when it actually moved — the round-format endpoint refuses a round whose
    // matches are all reported, and an untouched format shouldn't turn a schedule edit into an error.
    const formatChanged = bestOf !== (initialBestOf ?? null)
        || tiebreakBestOf !== (initialTiebreakBestOf ?? null);

    if (!visible) return null;

    const handleSave = () => {
        if (isInvalid) return;
        onSave(openAt, deadline, { bestOf, tiebreakBestOf, changed: formatChanged });
    };

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 px-4 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={tw('round.title', { n: roundNumber })}
        >
            <button type="button" aria-label={tc('close')} className="absolute inset-0 cursor-default" onClick={onClose} />

            <div className="relative bg-background w-full max-w-md rounded-2xl border border-white/10 overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto animate-scale-in">
                <div className="px-6 py-5 border-b border-white/5 bg-card flex flex-row justify-between items-center">
                    <h2 className="text-xl font-bold text-white">{tw('round.title', { n: roundNumber })}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={tc('close')}
                        className="p-2 bg-white/5 rounded-full text-slate-400 hover:text-foreground transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6">
                    <ScheduleField
                        id="round-opens-at"
                        label={t('round.roundOpensAt')}
                        value={openAt}
                        accent="#10B981"
                        emptyIcon={<LockOpen size={16} />}
                        emptyLabel={t('round.roundOpenEmpty')}
                        lockedSentinel={openIsLocked}
                        onChange={setOpenAt}
                        onClear={() => setOpenAt(null)}
                    />

                    <div className="flex flex-col items-center my-2">
                        <span aria-hidden className="w-px h-2.5 bg-white/10" />
                        <span className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center my-1 text-slate-500">
                            <ArrowDown size={14} />
                        </span>
                        <span aria-hidden className="w-px h-2.5 bg-white/10" />
                    </div>

                    <ScheduleField
                        id="round-deadline"
                        label={t('round.roundDeadline')}
                        value={deadline}
                        accent="#ef4444"
                        emptyIcon={<InfinityIcon size={16} />}
                        emptyLabel={t('round.roundDeadlineEmpty')}
                        min={openAt && !openIsLocked ? toInputValue(openDate) : undefined}
                        onChange={setDeadline}
                        onClear={() => setDeadline(null)}
                    />

                    {/* Round format — the same round-level control as the schedule above, so an
                        organizer can make one round a Bo3 without touching the whole tournament. */}
                    <div className="mt-5 pt-5 border-t border-white/5">
                        <BestOfField
                            label={t('round.matchFormat')}
                            value={bestOf}
                            onChange={setBestOf}
                            inheritLabel={t('round.defaultBo', { bo: tournamentBestOf })}
                            inheritFallback={tournamentBestOf}
                            hint={t('round.matchFormatHint')}
                        />

                        {hasKnockout && (
                            <div className="mt-4">
                                <BestOfField
                                    label={t('round.tiebreakFormat')}
                                    value={tiebreakBestOf}
                                    onChange={setTiebreakBestOf}
                                    inheritLabel={t('round.same')}
                                    inheritFallback={normalizeBestOf(bestOf ?? tournamentBestOf)}
                                    hint={t('round.tiebreakHint', { bo: normalizeBestOf(bestOf ?? tournamentBestOf) })}
                                />
                            </div>
                        )}
                    </div>

                    <div className="mt-5 mb-5">
                        {windowMs !== null && !isInvalid && (
                            <div className="flex flex-row items-center justify-center bg-primary/5 border border-primary/15 rounded-xl py-2.5 px-4 gap-1.5">
                                <Hourglass size={15} className="text-primary" />
                                <span className="text-primary font-semibold text-sm">
                                    {tw('round.playersGet', { window: formatWindow(windowMs) })}
                                </span>
                            </div>
                        )}
                        {isInvalid && (
                            <div className="flex flex-row items-center justify-center bg-destructive/10 border border-destructive/20 rounded-xl py-2.5 px-4 gap-1.5">
                                <AlertCircle size={15} className="text-destructive" />
                                <span className="text-destructive font-semibold text-sm">
                                    {t('round.deadlineAfterOpen')}
                                </span>
                            </div>
                        )}
                        {windowMs === null && (
                            <p className="text-center text-slate-500 text-xs">{t('round.localTimezone')}</p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isInvalid}
                        className={`w-full py-4 rounded-2xl flex items-center justify-center font-bold text-lg transition-colors ${isInvalid ? 'bg-white/10 text-slate-500' : 'bg-primary text-background'}`}
                    >
                        {t('round.saveSchedule')}
                    </button>
                </div>
            </div>
        </div>
    );
}

function ScheduleField({
    id,
    label,
    value,
    accent,
    emptyIcon,
    emptyLabel,
    lockedSentinel,
    min,
    onChange,
    onClear,
}: {
    id: string;
    label: string;
    value: string | null;
    accent: string;
    emptyIcon: ReactNode;
    emptyLabel: string;
    lockedSentinel?: boolean;
    min?: string;
    onChange: (value: string | null) => void;
    onClear: () => void;
}) {
    const { t } = useTranslation('match');
    const date = parseValue(value);

    if (date && lockedSentinel) {
        return (
            <div>
                <span className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-widest">{label}</span>
                <div className="flex flex-row items-center gap-2">
                    <div className="flex-1 bg-white/5 rounded-xl border border-white/10 px-4 py-3.5 flex flex-row items-center gap-2">
                        <Lock size={16} className="text-warning shrink-0" />
                        <span className="text-slate-300 font-semibold text-sm">{t('round.lockedOpensAfter')}</span>
                    </div>
                    <button
                        type="button"
                        onClick={onClear}
                        aria-label={`${t('details.clear')} · ${label}`}
                        className="bg-white/10 p-1.5 rounded-full text-slate-400 hover:text-foreground transition-colors"
                    >
                        <X size={14} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div>
            <label htmlFor={id} className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-widest">
                {label}
            </label>
            <div className="flex flex-row items-center gap-2">
                <div className="flex-1 min-w-0 relative">
                    <input
                        id={id}
                        type="datetime-local"
                        value={toInputValue(date)}
                        min={min}
                        onChange={e => onChange(e.target.value || null)}
                        className="w-full bg-white/5 rounded-xl border border-white/10 px-4 py-3.5 text-white font-semibold outline-none focus:border-primary/40 transition-colors [color-scheme:dark]"
                        style={{ accentColor: accent }}
                    />
                    {!date && (
                        <span className="pointer-events-none absolute inset-0 flex flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-background/80 text-slate-500 font-medium text-sm px-4">
                            {emptyIcon}
                            {emptyLabel}
                        </span>
                    )}
                </div>
                {date && (
                    <button
                        type="button"
                        onClick={onClear}
                        aria-label={`${t('details.clear')} · ${label}`}
                        className="bg-white/10 p-1.5 rounded-full text-slate-400 hover:text-foreground transition-colors"
                    >
                        <X size={14} />
                    </button>
                )}
            </div>
        </div>
    );
}
