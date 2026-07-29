import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Web port of gamehubz-mobile/src/components/ui/Button.tsx — same variants, same sizes,
 * same emerald default. The mobile PressableScale press animation becomes
 * `active:scale-[0.97]`.
 */
interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
    children: ReactNode;
    variant?: 'default' | 'outline' | 'ghost' | 'destructive' | 'secondary';
    size?: 'default' | 'sm' | 'lg';
    loading?: boolean;
}

export function Button({
    children,
    variant = 'default',
    size = 'default',
    disabled = false,
    loading = false,
    className,
    type = 'button',
    ...props
}: ButtonProps) {
    return (
        <button
            type={type}
            disabled={disabled || loading}
            className={cn(
                'rounded-lg inline-flex items-center justify-center font-medium text-center',
                'transition-transform duration-100 active:scale-[0.97]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                size === 'default' && 'px-4 py-3 text-base',
                size === 'sm' && 'px-3 py-2 text-sm',
                size === 'lg' && 'px-6 py-4 text-lg',
                variant === 'default' && 'bg-primary text-primary-foreground',
                variant === 'secondary' && 'bg-secondary text-secondary-foreground',
                variant === 'outline' && 'border border-border bg-transparent text-foreground',
                variant === 'ghost' && 'bg-transparent text-foreground',
                variant === 'destructive' && 'bg-destructive/10 border border-destructive/25 text-red-400 font-bold',
                (disabled || loading) && 'opacity-50 cursor-not-allowed active:scale-100',
                className,
            )}
            {...props}
        >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : children}
        </button>
    );
}
