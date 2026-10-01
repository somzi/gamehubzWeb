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
                <label htmlFor={inputId} className="block text-sm font-medium text-muted-foreground mb-1.5 ml-1">
                    {label}
                </label>
            )}
            <div
                className={cn(
                    'flex flex-row items-center w-full h-12 bg-background/60 border rounded-xl px-3.5',
                    'transition-colors focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-primary/10',
                    error ? 'border-destructive' : 'border-border',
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
                        'flex-1 h-full bg-transparent text-foreground text-base outline-none',
                        'placeholder:text-slate-500 min-w-0',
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
            {error && <p className="text-xs text-destructive mt-1 ml-1">{error}</p>}
        </div>
    );
}
