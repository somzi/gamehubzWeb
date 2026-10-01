import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { COLORS } from '../../lib/theme';

export type StatStripTone = 'info' | 'warning' | 'primary' | 'muted';

export interface StatStripItem {
    key: string;
    /** Rendered lucide icon, e.g. <Users size={12} />. Colour is applied by this component. */
    icon: ReactNode;
    /** The number that matters — kept short, it is the thing being scanned. */
    value: string;
    /** Tiny caption underneath. */
    label: string;
    tone: StatStripTone;
    onClick?: () => void;
}

const TONES: Record<StatStripTone, string> = {
    info: COLORS.info,
    warning: COLORS.warning,
    primary: COLORS.primary,
    muted: COLORS.slate500,
};

/**
 * A row of equal-width stat cells inside one bordered container. Web port of
 * gamehubz-mobile/src/components/ui/StatStrip.tsx.
 *
 * Replaces a set of free-floating pills: pills size to their own text, so three of them wrap onto
 * two lines at different widths and read as clutter. Equal flex cells always occupy one line, line
 * up with each other, and shrink together.
 */
export function StatStrip({ items, className }: { items: StatStripItem[]; className?: string }) {
    if (items.length === 0) return null;

    return (
        <div className={cn('flex-1 min-w-0 flex flex-row rounded-2xl bg-card border border-white/[0.06] overflow-hidden', className)}>
            {items.map((item, index) => {
                const color = TONES[item.tone];
                const content = (
                    <span className="flex-1 min-w-0 flex flex-col items-center justify-center py-2 px-1.5">
                        <span className="flex flex-row items-center gap-1.5 max-w-full" style={{ color }}>
                            <span className="shrink-0 flex">{item.icon}</span>
                            <span className="text-[12px] font-semibold tracking-tight truncate">{item.value}</span>
                        </span>
                        <span className="text-[8px] font-semibold uppercase tracking-widest text-slate-500 mt-0.5 truncate max-w-full">
                            {item.label}
                        </span>
                    </span>
                );

                return (
                    <div
                        key={item.key}
                        className={cn('flex-1 min-w-0 flex flex-row', index > 0 && 'border-l border-white/[0.06]')}
                    >
                        {item.onClick ? (
                            <button
                                type="button"
                                onClick={item.onClick}
                                className="flex-1 min-w-0 flex flex-row hover:bg-white/[0.03] active:opacity-60 transition-colors"
                            >
                                {content}
                            </button>
                        ) : (
                            content
                        )}
                    </div>
                );
            })}
        </div>
    );
}
