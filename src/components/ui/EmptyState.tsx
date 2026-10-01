import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { COLORS } from '../../lib/theme';

interface EmptyStateProps {
    /** Rendered lucide icon, e.g. <Gamepad2 size={26} />. Colour is applied by this component. */
    icon: ReactNode;
    title: string;
    description?: string;
    /** Icon-chip accent; defaults to emerald. */
    color?: string;
    /** 'card' — glassy rounded container (inside a section); 'plain' — transparent, for full-screen list empties. */
    variant?: 'card' | 'plain';
    /** Optional call-to-action rendered under the text. */
    action?: ReactNode;
    className?: string;
}

/** The shared "nothing here" block, ported from gamehubz-mobile/src/components/ui/EmptyState.tsx. */
export function EmptyState({
    icon,
    title,
    description,
    color = COLORS.primary,
    variant = 'card',
    action,
    className,
}: EmptyStateProps) {
    return (
        <div
            className={cn(
                'flex flex-col items-center justify-center',
                variant === 'card' ? 'py-10 px-5 bg-card rounded-2xl border border-white/[0.08]' : 'py-16',
                className,
            )}
        >
            <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3 border"
                style={{ backgroundColor: color + '1A', borderColor: color + '26', color }}
            >
                {icon}
            </div>
            <p className="text-white font-semibold text-base">{title}</p>
            {description ? (
                <p className="text-slate-400 text-sm mt-2 text-center leading-6 max-w-sm">{description}</p>
            ) : null}
            {action ? <div className="mt-4">{action}</div> : null}
        </div>
    );
}
