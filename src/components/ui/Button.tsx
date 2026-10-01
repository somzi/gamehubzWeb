import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Web port of gamehubz-mobile/src/components/ui/Button.tsx — same variants and sizes, scaled
 * to desktop density (40px default height instead of the 44px touch target).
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
                'rounded-lg inline-flex items-center justify-center gap-2 font-semibold text-center',
                'transition-colors duration-150 active:translate-y-px',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                size === 'default' && 'px-4 py-2 text-sm min-h-10',
                size === 'sm' && 'px-3 py-1.5 text-[13px] min-h-8',
                size === 'lg' && 'px-5 py-2.5 text-[15px] min-h-11',
                variant === 'default' && 'bg-primary text-primary-foreground hover:bg-primary-bright',
                variant === 'secondary' && 'border border-ink/10 bg-background-deep/70 text-ink-2 hover:bg-background-deep',
                variant === 'outline' && 'border border-ink/15 bg-card text-ink-2 hover:border-ink/25 hover:bg-card-elevated',
                variant === 'ghost' && 'bg-transparent text-ink-2 hover:bg-ink/5',
                variant === 'destructive' && 'border border-destructive/20 bg-destructive/[0.06] text-destructive hover:bg-destructive/10',
                (disabled || loading) && 'opacity-50 cursor-not-allowed active:scale-100',
                className,
            )}
            {...props}
        >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : children}
        </button>
    );
}
