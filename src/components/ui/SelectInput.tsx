import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SelectOption {
    label: string;
    value: any;
}

interface SelectInputProps {
    label?: string;
    placeholder?: string;
    value?: any;
    options: SelectOption[];
    onSelect: (value: any) => void;
    error?: string;
    leftIcon?: ReactNode;
    className?: string;
}

/**
 * Web port of gamehubz-mobile/src/components/ui/SelectInput.tsx. The mobile version opens
 * a bottom sheet; on the web an anchored dropdown is the expected interaction, so the
 * option-row styling is kept and the sheet chrome (drag handle, close button) is dropped.
 */
export function SelectInput({
    label,
    placeholder = i18n.t("common:ui.selectAnOption"),
    value,
    options,
    onSelect,
    error,
    leftIcon,
    className,
}: SelectInputProps) {
    useTranslation();
    const [open, setOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const labelId = useId();

    const selectedOption = options.find(opt => opt.value === value);

    // Close on outside click and on Escape.
    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: MouseEvent) => {
            if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const handleSelect = (val: any) => {
        onSelect(val);
        setOpen(false);
    };

    return (
        <div className={cn('w-full relative', className)} ref={wrapperRef}>
            {label && (
                <span id={labelId} className="block text-[11px] font-semibold text-muted-foreground mb-2 ml-1 uppercase tracking-widest">
                    {label}
                </span>
            )}

            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-labelledby={label ? labelId : undefined}
                className={cn(
                    'flex flex-row items-center w-full h-14 bg-card/50 border rounded-2xl px-4 text-left',
                    'transition-colors hover:bg-card',
                    error ? 'border-destructive/50' : 'border-white/5',
                )}
            >
                {leftIcon && (
                    <span className={cn('mr-3 shrink-0', error ? 'text-destructive' : 'text-primary')}>{leftIcon}</span>
                )}

                <span className={cn('flex-1 text-[15px] font-medium truncate', selectedOption ? 'text-white' : 'text-slate-500')}>
                    {selectedOption ? selectedOption.label : placeholder}
                </span>

                <span className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center shrink-0 text-slate-500">
                    <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} />
                </span>
            </button>

            {error && <p className="text-xs text-destructive mt-1.5 ml-1 font-medium">{error}</p>}

            {open && (
                <div
                    role="listbox"
                    aria-labelledby={label ? labelId : undefined}
                    className="absolute z-40 mt-2 w-full max-h-72 overflow-y-auto rounded-2xl border border-white/10 bg-background p-2 shadow-2xl animate-scale-in"
                >
                    {options.map(item => {
                        const isSelected = value === item.value;
                        return (
                            <button
                                key={String(item.value)}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleSelect(item.value)}
                                className={cn(
                                    'w-full p-4 rounded-2xl mb-2 last:mb-0 flex flex-row justify-between items-center text-left transition-colors',
                                    isSelected ? 'bg-primary/10 border border-primary/20' : 'bg-white/5 hover:bg-white/10',
                                )}
                            >
                                <span className="flex flex-row items-center gap-3">
                                    {isSelected && <span className="w-1.5 h-6 bg-primary rounded-full" />}
                                    <span className={cn('text-base font-bold', isSelected ? 'text-primary' : 'text-slate-300')}>
                                        {item.label}
                                    </span>
                                </span>
                                {isSelected && (
                                    <span className="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-primary-foreground">
                                        <Check size={14} />
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
