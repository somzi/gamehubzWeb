import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Globe2, Trophy, Users } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useLanguage } from '../../i18n/useLanguage';
import logo from '../../assets/logo.png';
import { DialogAccessibility } from './DialogAccessibility';
interface AuthLayoutProps { children: ReactNode; showBack?: boolean; backTo?: string; align?: 'center' | 'top'; className?: string; }
export function AuthLayout({ children, showBack, backTo, align = 'center', className }: AuthLayoutProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { options, language, change } = useLanguage();
    return <div className="min-h-screen bg-card lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(480px,1fr)]">
        <DialogAccessibility />
        {/* Brand side: the pine scoreboard surface from the app's next-match panel, with its
            halfway line and centre circle — the first thing a player sees is a pitch. */}
        <aside className="relative isolate hidden min-h-screen overflow-hidden bg-pine text-white lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
            <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-px bg-white/[0.06]" />
            <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
            <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10" />
            <Link to="/login" className="flex w-fit items-center gap-3"><img src={logo} alt="" className="h-10 w-10 rounded-lg" /><span className="font-display text-[26px] font-bold leading-none">GameHubz</span></Link>
            <div className="my-12 max-w-xl">
                <h2 className="font-display text-[64px] font-bold leading-[0.92] text-white xl:text-[80px]">{t('web:redesign.authTitle')}</h2>
                <p className="mt-8 max-w-sm text-base leading-7 text-white/70">{t('web:redesign.authBody')}</p>
                <ul className="mt-12 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/80">
                    {[[Trophy, t('common:nav.tournaments')], [Users, t('common:nav.hubs')], [Globe2, t('common:nav.social')]].map(([Icon, label]) => { const Symbol = Icon as typeof Trophy; return <li key={String(label)} className="flex items-center gap-2.5"><Symbol size={17} className="text-mint" />{String(label)}</li>; })}
                </ul>
            </div>
            <p className="border-t border-white/10 pt-6 text-sm text-white/50">{t('web:redesign.authCaption')}</p>
        </aside>
        <div className="flex min-h-screen flex-col">
            <header className="flex h-20 shrink-0 items-center justify-between gap-4 px-6 sm:px-10">
                {showBack ? <button type="button" onClick={() => backTo ? navigate(backTo) : navigate(-1)} aria-label={t('tournament:manage.goBack')} className="web-icon-button"><ArrowLeft size={18} /></button> : <Link to="/login" className="flex items-center gap-2.5 lg:invisible"><img src={logo} alt="" className="h-8 w-8 rounded-lg" /><span className="font-display text-[22px] font-bold leading-none text-ink">GameHubz</span></Link>}
                <select aria-label={t('settings:language')} value={language} onChange={event => { void change(event.target.value as typeof language); }} className="h-9 rounded-lg border border-ink/10 bg-card px-3 text-sm text-ink-2 outline-none focus:border-primary">
                    {options.map(option => <option key={option.code} value={option.code}>{option.label}</option>)}
                </select>
            </header>
            <div className={cn('auth-form mx-auto flex w-full max-w-[540px] flex-1 flex-col px-6 pb-10 sm:px-10', align === 'center' ? 'justify-center' : 'pt-6', className)}>{children}</div>
        </div>
    </div>;
}
