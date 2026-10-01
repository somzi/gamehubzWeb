import type { ReactNode, KeyboardEvent } from 'react';
import { cn, withAlpha } from '../../lib/utils';
export interface PremiumTabItem { value: string; label: string; icon?: ReactNode; badge?: string | number; badgeTone?: 'default' | 'alert'; }
interface PremiumTabsProps { tabs: PremiumTabItem[]; activeTab: string; onTabChange: (value: string) => void; accentColor?: string; accentColorActive?: string; className?: string; variant?: 'segmented' | 'underline'; }
export function PremiumTabs({ tabs, activeTab, onTabChange, accentColor = 'rgb(var(--primary))', accentColorActive = 'rgb(var(--primary))', className, variant = 'segmented' }: PremiumTabsProps) {
    const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        let next: number;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault(); onTabChange(tabs[next].value);
        event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus();
    };
    return <div role="tablist" className={cn('no-scrollbar flex min-w-0 overflow-x-auto', variant === 'underline' ? 'gap-6' : 'gap-1 rounded-lg bg-background-deep/80 p-1', className)}>
        {tabs.map((tab, index) => { const active = activeTab === tab.value; return <button key={tab.value} type="button" role="tab" aria-selected={active} tabIndex={active ? 0 : -1} onKeyDown={event => move(event, index)} onClick={() => onTabChange(tab.value)} className={cn('flex min-w-max flex-none items-center justify-center gap-2 text-sm font-medium transition-colors focus-visible:outline-offset-[-2px]', variant === 'underline' ? 'border-b-2 px-0.5 py-3.5' : 'rounded-md px-3 py-2 sm:min-w-0 sm:flex-1', active ? variant === 'underline' ? 'border-primary' : 'bg-card shadow-sm shadow-ink/10' : variant === 'underline' ? 'border-transparent text-ink-3 hover:border-ink/20 hover:text-ink' : 'text-ink-3 hover:bg-card/60 hover:text-ink')} style={active ? { color: accentColorActive, ...(variant === 'underline' ? { borderColor: accentColorActive } : {}) } : undefined}>
            {tab.icon && <span className="hidden shrink-0 sm:inline">{tab.icon}</span>}<span className="whitespace-nowrap">{tab.label}</span>
            {tab.badge !== undefined && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1 text-[10px]" style={{backgroundColor: tab.badgeTone === 'alert' ? 'rgb(var(--destructive))' : withAlpha(accentColor,.12), color: tab.badgeTone === 'alert' ? '#fff' : accentColorActive}}>{tab.badge}</span>}
        </button>; })}
    </div>;
}
