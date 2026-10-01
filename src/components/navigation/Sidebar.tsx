import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { Bell, Gamepad2, HelpCircle, LogOut, Settings } from 'lucide-react';
import { NAV_ITEMS } from './navItems';
import { NavBadge } from './NavBadge';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../context/BadgesContext';
import { useNotifications } from '../../context/NotificationsContext';
import { cn } from '../../lib/utils';
import logo from '../../assets/logo.png';

export function Sidebar() {
    const { t } = useTranslation();
    const { user, logout } = useAuth();
    const { badges } = useBadges();
    const { summary } = useNotifications();
    const items = [
        ...NAV_ITEMS.filter(item => item.to !== '/profile').map(item => ({ ...item, title: t('common:nav.' + item.label.toLowerCase()), count: item.badge(badges) })),
        { to: '/my-matches', title: t('match:myMatches.title'), Icon: Gamepad2, count: 0 },
        { to: '/notifications', title: t('notifications:title'), Icon: Bell, count: summary.unseen },
    ];
    return <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 flex-col border-r border-white/[0.07] bg-background-deep md:flex lg:w-60">
        <NavLink to="/home" aria-label="GameHubz" className="flex h-[72px] shrink-0 items-center justify-center gap-3 px-5 lg:justify-start">
            <img src={logo} alt="" className="h-9 w-9 rounded-xl" /><span className="hidden text-lg font-semibold tracking-tight text-white lg:block">GameHubz<span className="text-primary">.</span></span>
        </NavLink>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pt-6">
            <p className="mb-3 hidden px-3 text-[10px] font-medium uppercase tracking-[.16em] text-slate-500 lg:block">{t('web:redesign.workspace')}</p>
            {items.map(({ to, title, Icon, count }) => <NavLink key={to} to={to} title={title} className={({ isActive }) => cn('flex h-11 items-center justify-center gap-3 rounded-xl px-3 text-sm transition-colors lg:justify-start', isActive ? 'bg-primary/10 text-primary' : 'text-slate-400 hover:bg-white/5 hover:text-white')}>
                <span className="relative shrink-0"><Icon size={19} strokeWidth={1.7} /><NavBadge count={count} className="absolute -right-2 -top-2 lg:hidden" /></span><span className="hidden flex-1 font-medium lg:block">{title}</span><NavBadge count={count} className="hidden lg:flex" />
            </NavLink>)}
            <p className="hidden px-3 pb-2 pt-8 text-[10px] font-medium uppercase tracking-[.16em] text-slate-500 lg:block">{t('web:redesign.account')}</p>
            {[
                { to: '/profile', title: t('common:nav.profile'), Icon: NAV_ITEMS[4].Icon },
                { to: '/settings', title: t('settings:title'), Icon: Settings },
                { to: '/help', title: t('support:helpCenter'), Icon: HelpCircle },
            ].map(({ to, title, Icon }) => <NavLink to={to} key={to} title={title} className={({ isActive }) => cn('flex h-11 items-center justify-center gap-3 rounded-xl px-3 text-sm lg:justify-start', isActive ? 'bg-white/5 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white')}><Icon size={19} strokeWidth={1.7} /><span className="hidden font-medium lg:block">{title}</span></NavLink>)}
        </nav>
        <div className="m-3 flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
            <NavLink to="/profile" aria-label={t('common:nav.profile')}><PlayerAvatar src={user?.avatarUrl} name={user?.nickName || user?.username || ''} size="sm" /></NavLink>
            <NavLink to="/profile" className="hidden min-w-0 flex-1 lg:block"><p className="truncate text-xs font-semibold text-white">{user?.nickName || user?.username}</p><p className="mt-1 truncate text-[11px] text-slate-500">@{user?.username}</p></NavLink>
            <button type="button" onClick={logout} aria-label={t('settings:logOut')} title={t('settings:logOut')} className="hidden rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-red-400 lg:block"><LogOut size={16} /></button>
        </div>
        <button type="button" onClick={logout} aria-label={t('settings:logOut')} className="mx-auto mb-4 p-2 text-slate-400 lg:hidden"><LogOut size={18} /></button>
    </aside>;
}
