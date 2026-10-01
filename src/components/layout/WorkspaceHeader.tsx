import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Bell as NotificationIcon, Gamepad2, HelpCircle, Search, Settings, X } from 'lucide-react';
import { NAV_ITEMS } from '../navigation/navItems';
import { NotificationBell } from '../ui/NotificationBell';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/useLanguage';

/** Persistent desktop tools; the command dialog searches actual application destinations. */
export function WorkspaceHeader() {
    const { t } = useTranslation();
    const { user } = useAuth();
    const { options, language, change } = useLanguage();
    const location = useLocation();
    const navigate = useNavigate();
    const dialog = useRef<HTMLDialogElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const destinations = [
        ...NAV_ITEMS.map(item => ({ ...item, title: t('common:nav.' + item.label.toLowerCase()) })),
        { to: '/my-matches', title: t('match:myMatches.title'), Icon: Gamepad2 },
        { to: '/notifications', title: t('notifications:title'), Icon: NotificationIcon },
        { to: '/settings', title: t('settings:title'), Icon: Settings },
        { to: '/help', title: t('support:helpCenter'), Icon: HelpCircle },
    ];
    const filtered = destinations.filter(item => item.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    const section = destinations.find(item => location.pathname === item.to)?.title
        ?? t(location.pathname.startsWith('/settings') || location.pathname === '/change-password' ? 'settings:title'
            : location.pathname.startsWith('/tournament') ? 'common:nav.tournaments'
            : location.pathname.startsWith('/hub') ? 'common:nav.hubs'
            : location.pathname.startsWith('/chat') ? 'common:nav.social' : 'common:nav.profile');
    const open = () => { setQuery(''); dialog.current?.showModal(); search.current?.focus(); };
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                if (dialog.current?.open) dialog.current.close();
                else { setQuery(''); dialog.current?.showModal(); search.current?.focus(); }
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);
    return <>
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 border-b border-white/[0.07] bg-background/95 px-5 backdrop-blur-xl sm:px-8">
            <div className="flex min-w-0 items-center gap-3 text-sm">
                <span className="hidden text-slate-500 lg:inline">GameHubz</span>
                <span aria-hidden className="hidden text-slate-600 lg:inline">/</span>
                <span className="truncate font-medium text-slate-200">{section}</span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
                <button type="button" onClick={open} className="web-icon-button md:w-64 md:justify-start md:gap-3 md:px-3" aria-label={t('web:redesign.navigation')}>
                    <Search size={17} className="shrink-0" /><span className="hidden min-w-0 flex-1 truncate text-left text-xs md:block">{t('web:redesign.navigate')}</span>
                    <kbd className="hidden rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-500 md:block">Ctrl / ⌘ K</kbd>
                </button>
                <select aria-label={t('settings:language')} value={language} onChange={event => { void change(event.target.value as typeof language); }} className="h-10 max-w-[100px] rounded-xl border border-white/10 bg-card px-2 text-xs text-slate-300 outline-none focus:border-primary/60">
                    {options.map(option => <option value={option.code} key={option.code}>{option.label}</option>)}
                </select>
                <NotificationBell />
                <Link to="/profile" aria-label={t('common:nav.profile')} className="hidden rounded-full sm:block"><PlayerAvatar name={user?.nickName || user?.username || ''} src={user?.avatarUrl} size="sm" /></Link>
            </div>
        </header>
        <dialog ref={dialog} aria-label={t('web:redesign.navigation')} className="command-dialog w-[calc(100%_-_2rem)] max-w-lg rounded-2xl border border-white/15 bg-card p-0 text-foreground shadow-2xl shadow-black/60 backdrop:bg-black/70" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }} onKeyDown={event => {
            if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
            event.preventDefault();
            const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-destination]')];
            const index = buttons.findIndex(button => button === document.activeElement);
            buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
        }}>
            <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4"><Search size={20} className="text-primary" /><input ref={search} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && filtered[0]) { dialog.current?.close(); navigate(filtered[0].to); } }} placeholder={t('web:redesign.navigate')} aria-label={t('web:redesign.navigate')} className="min-w-0 flex-1 bg-transparent text-sm outline-none" /><button type="button" onClick={() => dialog.current?.close()} aria-label={t('common:close')} className="web-icon-button h-8 w-8"><X size={16} /></button></div>
            <div className="max-h-[55vh] overflow-y-auto p-2">
                {filtered.map(({ to, title, Icon }) => <button type="button" data-destination key={to} onClick={() => { dialog.current?.close(); navigate(to); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-300 hover:bg-white/5 focus:bg-primary/10 focus:text-primary"><Icon size={18} className="text-slate-500" /><span className="flex-1">{title}</span><ArrowUpRight size={15} className="text-slate-600" /></button>)}
                {!filtered.length && <p className="p-8 text-center text-sm text-slate-400">{t('web:redesign.noResults')}</p>}
            </div>
        </dialog>
    </>;
}
