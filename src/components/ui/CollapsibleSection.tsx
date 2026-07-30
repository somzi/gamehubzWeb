import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { COLORS } from '../../lib/theme';

interface CollapsibleSectionProps {
    /** Rendered lucide icon, e.g. <Trophy size={17} />. Colour is applied by this component. */
    icon: ReactNode;
    title: string;
    /** One-line state recap shown under the title while collapsed (e.g. "Solo · Global"). */
    summary?: string;
    /** Accent for the icon chip. Defaults to the primary green. */
    color?: string;
    defaultOpen?: boolean;
    children: ReactNode;
}

/**
 * Web port of gamehubz-mobile/src/components/ui/CollapsibleSection.tsx: glassy expand/collapse
 * form section — tinted icon chip, title, collapsed-state summary, body below.
 *
 * The mobile version needs a Reanimated layout transition to reflow siblings; the browser does
 * that for free, so the body simply mounts and unmounts.
 */
export function CollapsibleSection({
    icon,
    title,
    summary,
    color = COLORS.primary,
    defaultOpen = false,
    children,
}: CollapsibleSectionProps) {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <section className="bg-white/[0.02] border border-white/[0.05] rounded-[24px] overflow-hidden">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                aria-expanded={open}
                className="w-full flex flex-row items-center justify-between p-4 text-left hover:bg-white/[0.02] transition-colors"
            >
                <span className="flex flex-row items-center gap-3 flex-1 min-w-0 mr-2">
                    <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{ backgroundColor: color + '1A', borderColor: color + '33', color }}
                    >
                        {icon}
                    </span>
                    <span className="flex-1 min-w-0">
                        <span className="block text-white font-bold text-[15px]">{title}</span>
                        {!open && summary ? (
                            <span className="block text-slate-500 text-xs mt-0.5 truncate">{summary}</span>
                        ) : null}
                    </span>
                </span>
                <span className="text-slate-600 shrink-0">
                    {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </span>
            </button>

            {open && <div className="px-4 pb-4 pt-1 animate-fade-in">{children}</div>}
        </section>
    );
}
