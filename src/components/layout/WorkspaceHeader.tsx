import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Bell as NotificationIcon, Gamepad2, HelpCircle, Moon, Search, Settings, Sun, X } from 'lucide-react';
import { useThemeMode } from '../../lib/themeMode';
import logo from '../../assets/logo.png';
import { NAV_ITEMS } from '../navigation/navItems';
import { NotificationBell } from '../ui/NotificationBell';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { useAuth } from '../../context/AuthContext';
import { LanguageMenu } from './LanguageMenu';

/** Persistent desktop tools; the command dialog searches actual application destinations. */
export function WorkspaceHeader() {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [themeMode, setThemeMode] = useThemeMode();
    const themeLabel = t(themeMode === 'dark' ? 'web:theme.switchToLight' : 'web:theme.switchToDark');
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
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-ink/[0.08] bg-background/85 px-5 backdrop-blur-md sm:px-8 xl:px-10">
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <Link to="/home" aria-label="GameHubz" className="shrink-0 md:hidden"><img src={logo} alt="" className="h-8 w-8 rounded-lg" /></Link>
                <button type="button" onClick={open} aria-label={t('web:redesign.navigation')} className="group flex h-10 min-w-0 items-center gap-3 rounded-lg border border-ink/10 bg-card px-3 text-ink-4 shadow-panel transition-colors hover:border-ink/20 hover:text-ink-2 md:w-[min(420px,100%)]">
                    <Search size={16} className="shrink-0" />
                    <span className="hidden min-w-0 flex-1 truncate text-left text-sm md:block">{t('web:redesign.navigate')}</span>
                    <kbd className="hidden rounded border border-ink/10 bg-background px-1.5 py-0.5 font-sans text-[11px] text-ink-4 md:block">Ctrl / ⌘ K</kbd>
                </button>
            </div>
            <div className="flex shrink-0 items-center gap-2">
                <div className="hidden sm:block"><LanguageMenu /></div>
                <button type="button" onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')} aria-label={themeLabel} title={themeLabel} className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-card hover:text-ink">
                    {themeMode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                </button>
                <NotificationBell />
                <Link to="/profile" aria-label={t('common:nav.profile')} className="rounded-full md:hidden"><PlayerAvatar name={user?.nickName || user?.username || ''} src={user?.avatarUrl} size="sm" /></Link>
            </div>
        </header>
        <dialog ref={dialog} aria-label={t('web:redesign.navigation')} className="command-dialog mt-[12vh] w-[calc(100%_-_2rem)] max-w-xl rounded-xl border border-ink/10 bg-card p-0 text-foreground shadow-float backdrop:bg-pine/40 backdrop:backdrop-blur-[3px]" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }} onKeyDown={event => {
            if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
            event.preventDefault();
            const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-destination]')];
            const index = buttons.findIndex(button => button === document.activeElement);
            buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
        }}>
            <div className="flex items-center gap-3 border-b border-ink/10 px-5 py-4"><Search size={20} className="text-primary" /><input ref={search} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && filtered[0]) { dialog.current?.close(); navigate(filtered[0].to); } }} placeholder={t('web:redesign.navigate')} aria-label={t('web:redesign.navigate')} className="min-w-0 flex-1 bg-transparent text-sm outline-none" /><button type="button" onClick={() => dialog.current?.close()} aria-label={t('common:close')} className="web-icon-button h-8 w-8"><X size={16} /></button></div>
            <div className="max-h-[55vh] overflow-y-auto p-2">
                {filtered.map(({ to, title, Icon }) => <button type="button" data-destination key={to} onClick={() => { dialog.current?.close(); navigate(to); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-ink-2 hover:bg-background focus:bg-primary/[0.08] focus:text-ink focus:outline-none"><Icon size={18} className="text-ink-4" /><span className="flex-1">{title}</span><ArrowUpRight size={15} className="text-ink-5" /></button>)}
                {!filtered.length && <p className="p-8 text-center text-sm text-ink-3">{t('web:redesign.noResults')}</p>}
            </div>
        </dialog>
    </>;
}
