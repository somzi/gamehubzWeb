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

/** Micro section header: small tinted icon chip + uppercase tracked label.
 *  Ported from gamehubz-mobile/src/components/ui/SectionLabel.tsx. */
export function SectionLabel({ icon, title, color = COLORS.primary, className }: SectionLabelProps) {
    return (
        <div className={cn('flex flex-row items-center gap-2 mb-4', className)}>
            <div
                className="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0"
                style={{ backgroundColor: color + '1A', borderColor: color + '33', color }}
            >
                {icon}
            </div>
            <span className="text-slate-300 text-[11px] font-semibold uppercase tracking-[2px]">{title}</span>
        </div>
    );
}
