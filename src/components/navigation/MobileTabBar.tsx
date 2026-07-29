import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './navItems';
import { NavBadge } from './NavBadge';
import { useBadges } from '../../context/BadgesContext';
import { cn } from '../../lib/utils';

/**
 * Web port of gamehubz-mobile/src/components/navigation/ModernTabBar.tsx — same deep-slate
 * bar, same emerald top line + circular glow behind the active icon, same 11px labels and
 * red count pills. Shown below `md`, where the sidebar is hidden.
 *
 * The mobile version slides one shared indicator with a spring animation; here each tab
 * owns its indicator and CSS transitions it, which reads the same and avoids measuring
 * tab widths on resize.
 */
export function MobileTabBar() {
    const { badges } = useBadges();

    return (
        <nav
            className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-background-deep border-t border-white/5"
            style={{
                paddingBottom: 'env(safe-area-inset-bottom, 8px)',
                boxShadow: '0 -4px 10px rgba(0, 0, 0, 0.3)',
            }}
        >
            <div className="flex flex-row h-[60px] items-center">
                {NAV_ITEMS.map(({ label, to, Icon, badge }) => {
                    const count = badge(badges);
                    return (
                        <NavLink
                            key={to}
                            to={to}
                            className="relative flex-1 h-full flex items-center justify-center px-1"
                        >
                            {({ isActive }) => (
                                <>
                                    {/* Glowing top line */}
                                    <span
                                        aria-hidden
                                        className={cn(
                                            'absolute top-0 h-[3px] w-2/5 rounded-b-[3px] bg-primary transition-opacity',
                                            isActive ? 'opacity-100 shadow-[0_2px_6px_rgba(16,185,129,0.8)]' : 'opacity-0',
                                        )}
                                    />
                                    {/* Subtle circular glow behind the icon */}
                                    <span
                                        aria-hidden
                                        className={cn(
                                            'absolute top-2 w-10 h-10 rounded-full bg-primary/15 transition-opacity',
                                            isActive ? 'opacity-100' : 'opacity-0',
                                        )}
                                    />

                                    <span className="relative z-10 flex flex-col items-center justify-center mt-1 w-full">
                                        <span className="relative">
                                            <Icon
                                                size={22}
                                                className={cn(
                                                    'transition-colors',
                                                    isActive ? 'text-primary drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'text-slate-500',
                                                )}
                                            />
                                            <NavBadge count={count} className="absolute -top-1.5 left-3" />
                                        </span>
                                        <span
                                            className={cn(
                                                'mt-1 text-[11px] font-bold tracking-[0.2px] text-center truncate w-full',
                                                isActive ? 'text-white' : 'text-slate-500',
                                            )}
                                        >
                                            {label}
                                        </span>
                                    </span>
                                </>
                            )}
                        </NavLink>
                    );
                })}
            </div>
        </nav>
    );
}
