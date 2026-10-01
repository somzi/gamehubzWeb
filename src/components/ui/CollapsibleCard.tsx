import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';
import { withAlpha } from '../../lib/utils';

/**
 * Web port of gamehubz-mobile/src/components/ui/CollapsibleCard.tsx (CollapsibleCard + InfoRow
 * + QuoteBlock). The RN LinearGradient overlays become CSS `linear-gradient`, and the
 * absolutely-positioned 1px "border" views become real CSS borders.
 */
interface CollapsibleCardProps {
    /** Rendered lucide icon at size 17; the colour comes from `iconColor`. */
    icon: ReactNode;
    iconColor: string;
    title: string;
    isOpen: boolean;
    onToggle: () => void;
    children: ReactNode;
}

export function CollapsibleCard({ icon, iconColor, title, isOpen, onToggle, children }: CollapsibleCardProps) {
    return (
        <div
            className="relative rounded-2xl overflow-hidden mb-3 border border-white/5"
            style={{ backgroundColor: '#181B1F', boxShadow: '0 2px 1px rgba(0,0,0,0.5)' }}
        >
            <span
                aria-hidden
                className="absolute inset-0 pointer-events-none"
                style={{ background: `linear-gradient(to right, ${withAlpha(iconColor, 0.04)}, transparent 40%)` }}
            />

            <button
                type="button"
                onClick={onToggle}
                aria-expanded={isOpen}
                className="relative w-full flex flex-row items-center justify-between p-4 lg:px-5 lg:py-[18px] text-left hover:opacity-90 transition-opacity"
            >
                <span className="flex flex-row items-center gap-2.5 lg:gap-3.5 flex-1 min-w-0">
                    <span
                        className="w-9 h-9 lg:w-10 lg:h-10 shrink-0 rounded-xl flex items-center justify-center"
                        style={{
                            backgroundColor: withAlpha(iconColor, 0.14),
                            border: `1px solid ${withAlpha(iconColor, 0.28)}`,
                            color: iconColor,
                        }}
                    >
                        {icon}
                    </span>
                    <span className="text-[12px] lg:text-[13px] font-semibold text-white uppercase tracking-[2px] truncate">{title}</span>
                </span>
                <span className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-white/[0.04] border border-white/[0.07] text-slate-400">
                    {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </span>
            </button>

            {isOpen && (
                <div className="relative px-3 pb-3 lg:px-4 lg:pb-4">
                    <div className="h-px bg-white/[0.04] mx-1 mb-3" />
                    {children}
                </div>
            )}
        </div>
    );
}

interface InfoRowProps {
    /** Rendered lucide icon at size 15. */
    icon: ReactNode;
    iconColor: string;
    label: string;
    value: ReactNode;
    onClick?: () => void;
}

export function InfoRow({ icon, iconColor, label, value, onClick }: InfoRowProps) {
    const content = (
        <div className="flex flex-row items-center justify-between rounded-[14px] px-3 py-2.5 mb-1.5 lg:px-4 lg:py-3 lg:mb-2 bg-white/[0.025] border border-white/[0.04]">
            <div className="flex flex-row items-center gap-3 lg:gap-3.5 flex-1 mr-2 min-w-0">
                <span
                    className="w-8 h-8 lg:w-9 lg:h-9 shrink-0 rounded-xl flex items-center justify-center"
                    style={{
                        backgroundColor: withAlpha(iconColor, 0.14),
                        border: `1px solid ${withAlpha(iconColor, 0.25)}`,
                        color: iconColor,
                    }}
                >
                    {icon}
                </span>
                <span className="text-[13px] lg:text-sm text-slate-300 font-bold truncate">{label}</span>
            </div>
            <div className="flex flex-row items-center gap-1.5 max-w-[64%]">
                {typeof value === 'string' ? (
                    <span className="text-[14px] lg:text-[15px] font-semibold text-white text-right line-clamp-2">{value}</span>
                ) : (
                    value
                )}
                {onClick && <ChevronRight size={14} className="text-slate-600 shrink-0" />}
            </div>
        </div>
    );

    if (onClick) {
        return (
            <button type="button" onClick={onClick} className="block w-full text-left hover:opacity-80 transition-opacity">
                {content}
            </button>
        );
    }
    return content;
}

interface QuoteBlockProps {
    accentColor: string;
    children: ReactNode;
}

export function QuoteBlock({ accentColor, children }: QuoteBlockProps) {
    return (
        <div className="flex flex-row rounded-[14px] p-3.5 lg:p-5 bg-white/[0.025] border border-white/[0.04]">
            <span
                aria-hidden
                className="w-[3px] shrink-0 rounded-sm mr-3 opacity-70"
                style={{ backgroundColor: accentColor }}
            />
            {/* whitespace-pre-line: rules/description come back as newline-separated plain text. */}
            <p className="text-slate-300 text-[14px] leading-[22px] lg:text-[15px] lg:leading-[26px] flex-1 whitespace-pre-line">{children}</p>
        </div>
    );
}
