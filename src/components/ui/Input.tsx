import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

/**
 * Web port of gamehubz-mobile/src/components/ui/Input.tsx.
 * Mobile passes Ionicons *names*; here the caller passes rendered lucide nodes instead,
 * which keeps the icon set swappable without a name-map.
 */
interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
    label?: string;
    error?: string;
    leftIcon?: ReactNode;
    rightIcon?: ReactNode;
    onRightIconClick?: () => void;
    /** Accessible label for the right icon button (e.g. "Show password"). */
    rightIconLabel?: string;
    containerClassName?: string;
}

export function Input({
    label,
    error,
    leftIcon,
    rightIcon,
    onRightIconClick,
    rightIconLabel,
    containerClassName,
    className,
    id,
    ...props
}: InputProps) {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
        <div className={cn('w-full', containerClassName)}>
            {label && (
                <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink-2">
                    {label}
                </label>
            )}
            <div
                className={cn(
                    'flex flex-row items-center w-full h-11 bg-card border rounded-lg px-3 shadow-panel',
                    'transition-[border-color,box-shadow] focus-within:border-primary/60 focus-within:ring-[3px] focus-within:ring-primary/[0.12]',
                    error ? 'border-destructive' : 'border-ink/15 hover:border-ink/25',
                )}
            >
                {leftIcon && (
                    <span className={cn('mr-2 flex shrink-0', error ? 'text-destructive' : 'text-muted-foreground')}>
                        {leftIcon}
                    </span>
                )}
                <input
                    id={inputId}
                    className={cn(
                        'flex-1 h-full bg-transparent text-ink text-[15px] outline-none',
                        'placeholder:text-ink-4 min-w-0',
                        className,
                    )}
                    aria-invalid={!!error}
                    {...props}
                />
                {rightIcon && (
                    <button
                        type="button"
                        onClick={onRightIconClick}
                        disabled={!onRightIconClick}
                        aria-label={rightIconLabel}
                        className="ml-2 flex shrink-0 text-muted-foreground hover:text-foreground transition-colors disabled:cursor-default"
                    >
                        {rightIcon}
                    </button>
                )}
            </div>
            {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
        </div>
    );
}
