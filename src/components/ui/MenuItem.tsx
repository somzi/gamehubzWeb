import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

interface MenuItemProps {
    /** Rendered lucide icon, e.g. <UserPlus size={17} />. Colour is applied by this component. */
    icon?: ReactNode;
    /** Leading glyph rendered in place of `icon` — e.g. a flag in the language picker. */
    emoji?: string;
    label: string;
    onClick: () => void;
    destructive?: boolean;
    showChevron?: boolean;
    /** Last row in a grouped card — drops the bottom hairline. */
    isLast?: boolean;
    /** Extra content between the label and the chevron (e.g. a status pill). */
    rightElement?: ReactNode;
    disabled?: boolean;
}

/**
 * Web port of gamehubz-mobile/src/components/ui/MenuItem.tsx: settings-menu row with a tinted
 * icon chip, a label and a chevron, for use inside a grouped glassy card. The mobile row is a
 * PressableScale; here the press feedback is a hover tint plus the same active scale.
 */
export function MenuItem({
    icon,
    emoji,
    label,
    onClick,
    destructive = false,
    showChevron = true,
    isLast = false,
    rightElement,
    disabled = false,
}: MenuItemProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className={cn(
                'w-full flex flex-row items-center justify-between py-3.5 px-4 text-left transition-colors',
                'hover:bg-card-elevated disabled:opacity-50 disabled:pointer-events-none',
                !isLast && 'border-b border-ink/[0.07]',
            )}
        >
            <span className="flex flex-row items-center gap-3 flex-1 min-w-0">
                <span
                    className={cn(
                        'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                        destructive
                            ? 'bg-destructive/[0.08] text-destructive'
                            : 'bg-ink/[0.05] text-ink-3',
                    )}
                >
                    {emoji ? <span className="text-[17px] leading-none">{emoji}</span> : icon}
                </span>
                <span className={cn('font-medium text-[15px] truncate', destructive ? 'text-destructive' : 'text-ink')}>
                    {label}
                </span>
            </span>
            <span className="flex flex-row items-center gap-2 shrink-0">
                {rightElement}
                {showChevron && <ChevronRight size={16} className="text-ink-5" />}
            </span>
        </button>
    );
}
