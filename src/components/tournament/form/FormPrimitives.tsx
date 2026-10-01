import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { FIELD_HINT, FIELD_LABEL } from './tournamentFormShared';

/**
 * The field chrome the two tournament modals use. It is deliberately *not* `components/ui/
 * SelectInput` — that one is the 56px-tall page-level control with its own label styling, and
 * mixing two field heights inside one dense form looks broken. This mirrors the mobile modals'
 * own `renderSelectField` + `renderOptionsModal` pair: a 48px field with a chevron, opening an
 * anchored dropdown (the web idiom) instead of a centred options sheet.
 */

/** Label + control + optional hint, the wrapper every field in the form sits in. */
export function Field({
    label,
    hint,
    htmlFor,
    children,
    className,
}: {
    label?: string;
    hint?: ReactNode;
    htmlFor?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('min-w-0', className)}>
            {label && (
                htmlFor
                    ? <label htmlFor={htmlFor} className={FIELD_LABEL}>{label}</label>
                    : <span className={FIELD_LABEL}>{label}</span>
            )}
            {children}
            {hint ? <p className={FIELD_HINT}>{hint}</p> : null}
        </div>
    );
}

interface FormSelectProps {
    label?: string;
    options: ReadonlyArray<{ value: string; label: string }>;
    value: string;
    onSelect: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
    isLoading?: boolean;
    /** Locked fields render flat: no chevron, no dropdown (the mobile `locked` flag). */
    locked?: boolean;
    hint?: ReactNode;
    className?: string;
}

export function FormSelect({
    label,
    options,
    value,
    onSelect,
    placeholder,
    disabled = false,
    isLoading = false,
    locked = false,
    hint,
    className,
}: FormSelectProps) {
    const { t } = useTranslation('tournament');
    const [open, setOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const labelId = useId();

    // Close on outside click and on Escape — but stop the Escape there, or it also closes the
    // whole tournament modal behind this dropdown.
    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: MouseEvent) => {
            if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKey, true);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKey, true);
        };
    }, [open]);

    const selected = options.find(o => o.value === value);
    const isInert = disabled || locked || isLoading;

    return (
        <div className={cn('min-w-0 relative', className)} ref={wrapperRef}>
            {label && <span id={labelId} className={FIELD_LABEL}>{label}</span>}

            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                disabled={isInert}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-labelledby={label ? labelId : undefined}
                className={cn(
                    'w-full bg-white/[0.03] px-4 h-12 rounded-2xl border border-white/[0.06] flex flex-row justify-between items-center gap-2 text-left transition-colors',
                    !isInert && 'hover:border-white/[0.12]',
                    isInert && 'opacity-50',
                )}
            >
                {isLoading ? (
                    <Loader2 size={16} className="animate-spin text-primary" />
                ) : (
                    <span className={cn('text-sm truncate', selected ? 'text-white' : 'text-slate-500')}>
                        {selected ? selected.label : (placeholder ?? t('form.select'))}
                    </span>
                )}
                {!isLoading && !locked && <ChevronDown size={16} className="text-slate-500 shrink-0" />}
            </button>

            {hint ? <p className={FIELD_HINT}>{hint}</p> : null}

            {open && (
                <div
                    role="listbox"
                    aria-labelledby={label ? labelId : undefined}
                    className="absolute z-50 mt-2 w-full max-h-64 overflow-y-auto rounded-2xl border border-white/10 bg-card p-2 shadow-2xl animate-scale-in"
                >
                    {options.map(opt => {
                        const active = opt.value === value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                role="option"
                                aria-selected={active}
                                onClick={() => { onSelect(opt.value); setOpen(false); }}
                                className={cn(
                                    'w-full p-3 mb-1.5 last:mb-0 rounded-xl flex flex-row justify-between items-center text-left transition-colors',
                                    active ? 'bg-primary text-primary-foreground' : 'bg-card-elevated text-white hover:bg-white/10',
                                )}
                            >
                                <span className="font-semibold text-sm">{opt.label}</span>
                                {active && <Check size={16} />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

/**
 * Multi-select for the create form's region list. The mobile version is the same options sheet with
 * multi mode on; on a wide screen a chip grid shows the whole selection at once, which a collapsed
 * "3 Regions Selected" field can't. Same options, same labels, same rules (global is exclusive).
 */
export function ChipMultiSelect({
    options,
    values,
    onToggle,
    disabled = false,
}: {
    options: ReadonlyArray<{ value: string; label: string }>;
    values: string[];
    onToggle: (value: string) => void;
    disabled?: boolean;
}) {
    return (
        <div className={cn('flex flex-row flex-wrap gap-2', disabled && 'opacity-50 pointer-events-none')}>
            {options.map(opt => {
                const active = values.includes(opt.value);
                return (
                    <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onToggle(opt.value)}
                        className={cn(
                            'px-3.5 h-10 rounded-2xl border text-xs font-bold transition-colors flex items-center gap-1.5',
                            active
                                ? 'bg-primary/15 border-primary/40 text-primary'
                                : 'bg-white/[0.03] border-white/[0.06] text-slate-400 hover:text-slate-200',
                        )}
                    >
                        {active && <Check size={13} />}
                        {opt.label}
                    </button>
                );
            })}
        </div>
    );
}
