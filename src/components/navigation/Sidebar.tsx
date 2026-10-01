import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { Bell, Gamepad2, HelpCircle, LogOut, Settings } from 'lucide-react';
import { NAV_ITEMS } from './navItems';
import { NavBadge } from './NavBadge';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../context/BadgesContext';
import { useNotifications } from '../../context/NotificationsContext';
import { cn } from '../../lib/utils';
import logo from '../../assets/logo.png';

interface SidebarLink { to: string; title: string; Icon: LucideIcon; count?: number }

/**
 * Desktop navigation rail. Icon-only from `md`, labelled from `lg`. The two groups — where you
 * play and your account — are separated by space and a hairline rather than caption labels.
 */
export function Sidebar() {
    const { t } = useTranslation();
    const { user, logout } = useAuth();
    const { badges } = useBadges();
    const { summary } = useNotifications();
    const primary: SidebarLink[] = [
        ...NAV_ITEMS.filter(item => item.to !== '/profile').map(item => ({ to: item.to, Icon: item.Icon, title: t('common:nav.' + item.label.toLowerCase()), count: item.badge(badges) })),
        { to: '/my-matches', title: t('match:myMatches.title'), Icon: Gamepad2 },
        { to: '/notifications', title: t('notifications:title'), Icon: Bell, count: summary.unseen },
    ];
    const account: SidebarLink[] = [
        { to: '/settings', title: t('settings:title'), Icon: Settings },
        { to: '/help', title: t('support:helpCenter'), Icon: HelpCircle },
    ];
    const name = user?.nickName || user?.username || '';

    return <aside className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col border-r border-ink/10 bg-card md:flex lg:w-[248px]">
        <NavLink to="/home" aria-label="GameHubz" className="flex h-16 shrink-0 items-center justify-center gap-3 px-5 lg:justify-start">
            <img src={logo} alt="" className="h-8 w-8 rounded-lg" />
            <span className="hidden font-display text-[22px] font-bold leading-none tracking-[0.01em] text-ink lg:block">GameHubz</span>
        </NavLink>

        <nav aria-label={t('web:redesign.workspace')} className="flex flex-1 flex-col overflow-y-auto px-3 pb-4 pt-5">
            <ul className="space-y-0.5">{primary.map(link => <li key={link.to}><SidebarItem {...link} /></li>)}</ul>
            <div aria-hidden className="mx-3 my-5 h-px bg-ink/[0.08]" />
            <ul aria-label={t('web:redesign.account')} className="space-y-0.5">{account.map(link => <li key={link.to}><SidebarItem {...link} /></li>)}</ul>
        </nav>

        <div className="border-t border-ink/[0.08] p-3">
            <div className="flex items-center gap-3 rounded-lg p-2 lg:hover:bg-background">
                <NavLink to="/profile" aria-label={t('common:nav.profile')} className="mx-auto shrink-0 rounded-full lg:mx-0"><PlayerAvatar src={user?.avatarUrl} name={name} size="sm" /></NavLink>
                <NavLink to="/profile" className="hidden min-w-0 flex-1 lg:block">
                    <p className="truncate text-sm font-semibold text-ink">{name}</p>
                    <p className="truncate text-xs text-ink-4">@{user?.username}</p>
                </NavLink>
                <button type="button" onClick={logout} aria-label={t('settings:logOut')} title={t('settings:logOut')} className="hidden h-8 w-8 items-center justify-center rounded-md text-ink-4 transition-colors hover:bg-destructive/10 hover:text-destructive lg:flex"><LogOut size={16} /></button>
            </div>
            <button type="button" onClick={logout} aria-label={t('settings:logOut')} title={t('settings:logOut')} className="mx-auto mt-1 flex h-9 w-9 items-center justify-center rounded-md text-ink-4 hover:bg-destructive/10 hover:text-destructive lg:hidden"><LogOut size={17} /></button>
        </div>
    </aside>;
}

function SidebarItem({ to, title, Icon, count = 0 }: SidebarLink) {
    return <NavLink to={to} title={title} className={({ isActive }) => cn(
        'group relative flex h-10 items-center justify-center gap-3 rounded-lg px-3 text-[14px] font-medium transition-colors lg:justify-start',
        isActive ? 'bg-primary/[0.08] text-ink' : 'text-ink-3 hover:bg-background hover:text-ink',
    )}>
        {({ isActive }) => <>
            <span aria-hidden className={cn('absolute -left-3 top-2 bottom-2 w-[3px] rounded-r-full bg-primary transition-opacity', isActive ? 'opacity-100' : 'opacity-0')} />
            <span className="relative shrink-0">
                <Icon size={18} strokeWidth={isActive ? 2.1 : 1.8} className={isActive ? 'text-primary' : 'text-ink-4 group-hover:text-ink-2'} />
                <NavBadge count={count} className="absolute -right-2 -top-2 lg:hidden" />
            </span>
            <span className="hidden flex-1 truncate lg:block">{title}</span>
            <NavBadge count={count} variant="inline" className="hidden lg:flex" />
        </>}
    </NavLink>;
}
