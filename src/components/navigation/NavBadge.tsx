import { cn } from '../../lib/utils';

/** The red count pill from the mobile tab bar. Renders nothing at 0. */
export function NavBadge({ count, className }: { count: number; className?: string }) {
    if (count <= 0) return null;

    return (
        <span
            className={cn(
                'min-w-[17px] h-[17px] px-1 rounded-full bg-destructive border-2 border-background-deep',
                'flex items-center justify-center text-white text-[10px] font-semibold leading-none',
                className,
            )}
        >
            {count > 99 ? '99+' : count}
        </span>
    );
}
