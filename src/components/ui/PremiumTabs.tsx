import type { ReactNode } from 'react';
import { cn, withAlpha } from '../../lib/utils';

export interface PremiumTabItem {
    value: string;
    label: string;
    /** Rendered lucide icon at size 12; colour comes from the tab state. */
    icon?: ReactNode;
    badge?: string | number;
    /**
     * 'default' — subtle chip that follows the tab's accent (used for counts like
     * pending registrations). 'alert' — prominent red notification badge that stays
     * visible regardless of whether the tab is active.
     */
    badgeTone?: 'default' | 'alert';
}

interface PremiumTabsProps {
    tabs: PremiumTabItem[];
    activeTab: string;
    onTabChange: (value: string) => void;
    accentColor?: string;
    accentColorActive?: string;
    className?: string;
}

const DEFAULT_ACCENT = '#10B981';
const DEFAULT_ACCENT_ACTIVE = '#34D399';

/** Web port of gamehubz-mobile/src/components/ui/PremiumTabs.tsx. */
export function PremiumTabs({
    tabs,
    activeTab,
    onTabChange,
    accentColor = DEFAULT_ACCENT,
    accentColorActive = DEFAULT_ACCENT_ACTIVE,
    className,
}: PremiumTabsProps) {
    return (
        <div
            role="tablist"
            className={cn('flex flex-row rounded-2xl p-1 gap-1 border border-white/5', className)}
            style={{ backgroundColor: '#131B2E' }}
        >
            {tabs.map(tab => {
                const active = activeTab === tab.value;
                return (
                    <button
                        key={tab.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onTabChange(tab.value)}
                        className={cn(
                            'relative flex-1 flex flex-row items-center justify-center gap-1.5 py-2.5 px-1 rounded-xl overflow-hidden min-w-0',
                            // Desktop scale-up: the phone sizes read as a shrunken strip once the
                            // tab bar is several hundred pixels wide.
                            'lg:gap-2 lg:py-3 lg:px-3',
                            'transition-opacity active:opacity-80',
                            !active && 'hover:opacity-80',
                        )}
                        style={
                            active
                                ? { boxShadow: `0 2px 8px ${withAlpha(accentColor, 0.35)}` }
                                : undefined
                        }
                    >
                        {active && (
                            <span
                                aria-hidden
                                className="absolute inset-0"
                                style={{
                                    background: `linear-gradient(to bottom, ${withAlpha(accentColor, 0.28)}, ${withAlpha(accentColor, 0.1)})`,
                                }}
                            />
                        )}
                        {tab.icon && (
                            <span className="relative shrink-0" style={{ color: active ? accentColorActive : '#475569' }}>
                                {tab.icon}
                            </span>
                        )}
                        <span
                            className="relative font-black uppercase text-xs lg:text-[13px] tracking-[0.6px] truncate"
                            style={{ color: active ? accentColorActive : '#64748B' }}
                        >
                            {tab.label}
                        </span>
                        {tab.badge !== undefined && (
                            <span
                                className="relative min-w-[18px] h-[18px] flex items-center justify-center rounded-full px-1 shrink-0 text-[10px] font-black"
                                style={{
                                    backgroundColor:
                                        tab.badgeTone === 'alert'
                                            ? '#EF4444'
                                            : active
                                                ? withAlpha(accentColor, 0.3)
                                                : 'rgba(255, 255, 255, 0.06)',
                                    color:
                                        tab.badgeTone === 'alert'
                                            ? '#FFFFFF'
                                            : active ? accentColorActive : '#64748B',
                                }}
                            >
                                {tab.badge}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
