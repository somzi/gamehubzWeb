import type { ReactNode } from 'react';
import { Bell, LifeBuoy, Lock, Share2, SlidersHorizontal, User, LogOut } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';

/** Settings navigation remains present while editing profile, security or social accounts. */
export function SettingsWorkspace({ children }: { children: ReactNode }) {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const [params] = useSearchParams();
    const section = params.get('section') || 'profile';
    const links = [
        { to: '/settings', label: t('profile:edit.sectionBasicInfo'), icon: User, active: pathname === '/settings/profile' || (pathname === '/settings' && section === 'profile') },
        { to: '/settings/socials', label: t('settings:manageSocials'), icon: Share2, active: pathname === '/settings/socials' },
        { to: '/change-password', label: t('settings:passwordSecurity'), icon: Lock, active: pathname === '/change-password' },
        { to: '/settings?section=notifications', label: t('settings:notifications.title'), icon: Bell, active: pathname === '/settings' && section === 'notifications' },
        { to: '/settings?section=preferences', label: t('settings:sections.preferences'), icon: SlidersHorizontal, active: pathname === '/settings' && section === 'preferences' },
        { to: '/settings?section=support', label: t('settings:sections.support'), icon: LifeBuoy, active: pathname === '/settings' && section === 'support' },
        { to: '/settings?section=account', label: t('settings:sections.accountActions'), icon: LogOut, active: pathname === '/settings' && section === 'account' },
    ];
    return <div className="desktop-content pb-12">
        <header className="border-b border-white/10 py-8"><h1 className="web-page-title">{t('settings:title')}</h1><p className="web-page-description">{t('web:redesign.settingsIntro')}</p></header>
        <div className="grid items-start gap-8 pt-8 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-10 xl:gap-14">
            <nav aria-label={t('settings:title')} className="flex gap-1 overflow-x-auto pb-2 lg:sticky lg:top-28 lg:flex-col lg:border-r lg:border-white/10 lg:pr-6">
                {links.map(({ to, label, icon: Icon, active }, index) => <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={cn('flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors', active ? 'bg-primary/[0.07] text-primary' : 'text-slate-400 hover:bg-white/[0.03] hover:text-white', index === 3 && 'lg:mt-5', index === 6 && 'lg:mt-5')}><Icon size={15} className="shrink-0" />{label}</Link>)}
                <span className="hidden pt-10 text-xs text-slate-600 lg:block">{t('web:version', { version: import.meta.env.VITE_APP_VERSION ?? '1.0.0' })}</span>
            </nav>
            <div className="min-w-0 settings-form">{children}</div>
        </div>
    </div>;
}
