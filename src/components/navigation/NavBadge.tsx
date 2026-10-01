import { cn } from '../../lib/utils';

/**
 * Red count pill for navigation. Renders nothing at 0.
 *
 * `inline` sits in a row next to a label (desktop sidebar); `overlay` is pinned to an icon's corner
 * and gets a ring in the surface colour so it reads as cut out of the icon.
 */
export function NavBadge({ count, className, variant = 'overlay' }: { count: number; className?: string; variant?: 'inline' | 'overlay' }) {
    if (!count || count <= 0) return null;

    return (
        <span
            className={cn(
                'flex items-center justify-center rounded-full bg-red-600 font-semibold leading-none tabular-nums text-white',
                variant === 'inline'
                    ? 'h-5 min-w-5 px-1.5 text-xs'
                    : 'h-[18px] min-w-[18px] px-1 text-[11px] ring-2 ring-card',
                className,
            )}
        >
            {count > 99 ? '99+' : count}
        </span>
    );
}
