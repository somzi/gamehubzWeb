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
                variant === 'card' ? 'py-12 bg-white/[0.02] rounded-3xl border border-white/[0.04]' : 'py-16',
                className,
            )}
        >
            <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3 border"
                style={{ backgroundColor: color + '1A', borderColor: color + '26', color }}
            >
                {icon}
            </div>
            <p className="text-white font-black text-sm">{title}</p>
            {description ? (
                <p className="text-slate-500 text-xs mt-1 text-center px-10 leading-5 max-w-sm">{description}</p>
            ) : null}
            {action ? <div className="mt-4">{action}</div> : null}
        </div>
    );
}
