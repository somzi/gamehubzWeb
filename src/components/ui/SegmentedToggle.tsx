import { cn } from '../../lib/utils';

interface SegmentedToggleProps {
    options: ReadonlyArray<{ value: string; label: string }>;
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    /** Accessible name for the group, since the segments carry only their own labels. */
    label?: string;
    className?: string;
}

/**
 * Web port of gamehubz-mobile/src/components/ui/SegmentedToggle.tsx: pill segmented control for
 * small exclusive choices (Yes/No, Solo/Team, Single/Double). Active segment fills primary green.
 */
export function SegmentedToggle({ options, value, onChange, disabled = false, label, className }: SegmentedToggleProps) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className={cn(
                'bg-white/[0.03] p-1 rounded-2xl flex flex-row border border-white/[0.06]',
                disabled && 'opacity-50',
                className,
            )}
        >
            {options.map(opt => {
                const active = opt.value === value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={disabled}
                        onClick={() => { if (!disabled) onChange(opt.value); }}
                        className={cn(
                            'flex-1 min-w-0 py-3 rounded-xl flex items-center justify-center transition-colors',
                            active ? 'bg-primary' : 'hover:bg-white/[0.04]',
                            disabled && 'cursor-not-allowed',
                        )}
                    >
                        <span
                            className={cn(
                                'text-xs font-semibold tracking-wide uppercase w-full text-center truncate px-1',
                                active ? 'text-primary-foreground' : 'text-slate-500',
                            )}
                        >
                            {opt.label}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
