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
 * small exclusive choices (Yes/No, Solo/Team, Single/Double). The active segment lifts onto a card.
 */
export function SegmentedToggle({ options, value, onChange, disabled = false, label, className }: SegmentedToggleProps) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className={cn(
                'bg-background-deep/80 p-1 rounded-lg flex flex-row',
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
                            'flex-1 min-w-0 py-2 rounded-md flex items-center justify-center transition-colors',
                            active ? 'bg-card shadow-sm shadow-ink/10' : 'hover:bg-card/60',
                            disabled && 'cursor-not-allowed',
                        )}
                    >
                        <span
                            className={cn(
                                'text-sm font-medium w-full text-center truncate px-1',
                                active ? 'text-ink' : 'text-ink-3',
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
