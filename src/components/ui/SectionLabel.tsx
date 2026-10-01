import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { COLORS } from '../../lib/theme';

interface SectionLabelProps {
    /** Rendered lucide icon, e.g. <AtSign size={13} />. Colour is applied by this component. */
    icon: ReactNode;
    title: string;
    /** Accent for the icon chip; defaults to emerald. Pass e.g. COLORS.destructive for danger sections. */
    color?: string;
    className?: string;
}

/** Small section heading: accent-coloured icon + label.
 *  Ported from gamehubz-mobile/src/components/ui/SectionLabel.tsx. */
export function SectionLabel({ icon, title, color = COLORS.primary, className }: SectionLabelProps) {
    return (
        <div className={cn('flex flex-row items-center gap-2 mb-3', className)}>
            <span className="flex shrink-0" style={{ color }}>{icon}</span>
            <h2 className="text-sm font-semibold text-ink-2">{title}</h2>
        </div>
    );
}
