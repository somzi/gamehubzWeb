import { NavLink } from 'react-router-dom';
import { LogOut, Settings } from 'lucide-react';
import { NAV_ITEMS } from './navItems';
import { NavBadge } from './NavBadge';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../context/BadgesContext';
import { cn } from '../../lib/utils';
import logo from '../../assets/logo.png';

/**
 * Desktop navigation. Replaces the mobile bottom tab bar from `md` up: an icon rail at
 * md, the full labelled sidebar at lg. Active state keeps the app's emerald language —
 * a glowing left bar and tinted row instead of the tab bar's top line.
 */
export function Sidebar() {
    const { user, logout } = useAuth();
    const { badges } = useBadges();

    return (
        <aside className="hidden md:flex fixed inset-y-0 left-0 z-30 w-20 lg:w-64 flex-col bg-background-deep border-r border-white/5">
            {/* Brand */}
            <div className="h-20 flex items-center justify-center lg:justify-start lg:px-6 gap-3 border-b border-white/5">
                <img src={logo} alt="" width={36} height={36} className="w-9 h-9 rounded-xl object-contain" />
                <span className="hidden lg:block text-lg font-black tracking-tight text-white">GameHubz</span>
            </div>

            {/* Sections */}
            <nav className="flex-1 overflow-y-auto py-4 px-2 lg:px-3 flex flex-col gap-1">
                {NAV_ITEMS.map(({ label, to, Icon, badge }) => {
                    const count = badge(badges);
                    return (
                        <NavLink
                            key={to}
                            to={to}
                            title={label}
                            className={({ isActive }) =>
                                cn(
                                    'group relative flex items-center gap-3 rounded-2xl h-12 px-3 lg:px-4 transition-colors',
                                    'justify-center lg:justify-start',
                                    isActive
                                        ? 'bg-primary/10 text-primary'
                                        : 'text-slate-500 hover:bg-white/5 hover:text-slate-300',
                                )
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    {/* Emerald glow bar — the sidebar's answer to the tab bar's top line */}
                                    <span
                                        aria-hidden
                                        className={cn(
                                            'absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-primary transition-opacity',
                                            isActive ? 'opacity-100 shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'opacity-0',
                                        )}
                                    />
                                    <span className="relative shrink-0">
                                        <Icon size={22} />
                                        {count > 0 && (
                                            <NavBadge count={count} className="absolute -top-1.5 -right-2 lg:hidden" />
                                        )}
                                    </span>
                                    <span
                                        className={cn(
                                            'hidden lg:block flex-1 text-sm font-bold tracking-tight',
                                            isActive && 'text-white',
                                        )}
                                    >
                                        {label}
                                    </span>
                                    <NavBadge count={count} className="hidden lg:flex" />
                                </>
                            )}
                        </NavLink>
                    );
                })}
            </nav>

            {/* Account */}
            <div className="border-t border-white/5 p-2 lg:p-3 flex flex-col gap-1">
                <NavLink
                    to="/settings"
                    title="Settings"
                    className={({ isActive }) =>
                        cn(
                            'flex items-center gap-3 rounded-2xl h-11 px-3 lg:px-4 transition-colors justify-center lg:justify-start',
                            isActive ? 'bg-white/5 text-slate-200' : 'text-slate-500 hover:bg-white/5 hover:text-slate-300',
                        )
                    }
                >
                    <Settings size={20} className="shrink-0" />
                    <span className="hidden lg:block text-sm font-bold">Settings</span>
                </NavLink>

                <div className="flex items-center gap-3 rounded-2xl px-3 lg:px-4 h-14 justify-center lg:justify-start">
                    <PlayerAvatar src={user?.avatarUrl} name={user?.nickName || user?.username || ''} size="sm" />
                    <div className="hidden lg:block flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{user?.nickName || user?.username}</p>
                        <p className="text-[11px] text-slate-500 truncate">@{user?.username}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => logout()}
                        aria-label="Log out"
                        title="Log out"
                        className="hidden lg:flex w-9 h-9 shrink-0 rounded-xl items-center justify-center text-slate-500 hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                        <LogOut size={18} />
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => logout()}
                    aria-label="Log out"
                    title="Log out"
                    className="lg:hidden flex h-11 rounded-2xl items-center justify-center text-slate-500 hover:text-destructive hover:bg-destructive/10 transition-colors"
                >
                    <LogOut size={20} />
                </button>
            </div>
        </aside>
    );
}
