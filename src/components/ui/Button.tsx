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
                'rounded-xl inline-flex items-center justify-center gap-2 font-semibold text-center',
                'transition duration-150 active:translate-y-px',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                size === 'default' && 'px-4 py-2.5 text-sm min-h-11',
                size === 'sm' && 'px-3 py-2 text-sm',
                size === 'lg' && 'px-6 py-3 text-base min-h-12',
                variant === 'default' && 'bg-primary text-primary-foreground hover:bg-primary-bright shadow-sm shadow-black/10',
                variant === 'secondary' && 'bg-secondary text-secondary-foreground hover:bg-white/10',
                variant === 'outline' && 'border border-border bg-transparent text-foreground hover:bg-white/5 hover:border-white/20',
                variant === 'ghost' && 'bg-transparent text-foreground hover:bg-white/5',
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
