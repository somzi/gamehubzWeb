import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';
import { MAX_BEST_OF, normalizeBestOf } from '../../lib/series';

interface BestOfInputProps {
    value: number;
    onChange: (value: number) => void;
    /** Caption on the left of the row. */
    label?: string;
    disabled?: boolean;
}

/**
 * Stepper for a Best-of length: a caption on the left, and one compact control on the right. Web
 * port of gamehubz-mobile/src/components/match/BestOfInput.tsx.
 *
 * The minus, the number and the plus are a single joined unit, so the value is visibly held rather
 * than floating. Typing stays available for reaching a length that would be tedious to step to, and
 * the typed text is held locally until it parses to something the server accepts, so clearing the
 * field to type "8" is not fought halfway through.
 */
export function BestOfInput({ value, onChange, label, disabled = false }: BestOfInputProps) {
    const { t } = useTranslation('common');
    const resolvedLabel = label ?? t('app.bestOf');
    const [text, setText] = useState(String(value));

    // Re-sync when the value changes from elsewhere (a reset, a loaded tournament, a step). A value
    // the field itself just produced already matches, so this never interrupts typing.
    useEffect(() => {
        if (parseInt(text, 10) !== value) setText(String(value));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    const step = (delta: number) => {
        const next = normalizeBestOf(value + delta);
        if (next !== value) onChange(next);
    };

    const atMin = value <= 1;
    const atMax = value >= MAX_BEST_OF;

    return (
        <div
            className={cn(
                'bg-white/[0.03] h-14 rounded-2xl border border-white/[0.06] flex flex-row items-center justify-between pl-4 pr-2',
                disabled && 'opacity-50',
            )}
        >
            <span className="text-slate-400 text-sm font-semibold">{resolvedLabel}</span>

            <div className="flex flex-row items-center rounded-xl bg-white/[0.05] border border-white/[0.08] overflow-hidden">
                <StepButton kind="remove" label={t('app.bestOf') + ' −'} onClick={() => step(-1)} disabled={disabled || atMin} />

                <div className="w-14 h-10 flex items-center justify-center border-x border-white/[0.08]">
                    <input
                        type="text"
                        inputMode="numeric"
                        aria-label={resolvedLabel}
                        className="w-full bg-transparent text-white font-semibold text-center text-[18px] outline-none placeholder:text-[#334155]"
                        placeholder="1"
                        maxLength={2}
                        disabled={disabled}
                        value={text}
                        onFocus={e => e.currentTarget.select()}
                        onChange={e => {
                            const digits = e.target.value.replace(/[^0-9]/g, '');
                            setText(digits);

                            const parsed = parseInt(digits, 10);
                            if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= MAX_BEST_OF) onChange(parsed);
                        }}
                        onBlur={() => {
                            // A field left empty or out of range falls back to the last good length.
                            const parsed = parseInt(text, 10);
                            if (Number.isNaN(parsed) || parsed < 1 || parsed > MAX_BEST_OF) {
                                const restored = normalizeBestOf(value);
                                setText(String(restored));
                                onChange(restored);
                            }
                        }}
                    />
                </div>

                <StepButton kind="add" label={t('app.bestOf') + ' +'} onClick={() => step(1)} disabled={disabled || atMax} />
            </div>
        </div>
    );
}

function StepButton({ kind, label, onClick, disabled }: {
    kind: 'remove' | 'add';
    label: string;
    onClick: () => void;
    disabled: boolean;
}) {
    const Icon = kind === 'add' ? Plus : Minus;
    return (
        <button
            type="button"
            aria-label={label}
            onClick={() => { if (!disabled) onClick(); }}
            disabled={disabled}
            className={cn(
                'w-10 h-10 flex items-center justify-center transition-colors',
                disabled ? 'text-[#334155] cursor-not-allowed' : 'text-slate-400 hover:bg-white/[0.06]',
            )}
        >
            <Icon size={18} />
        </button>
    );
}
