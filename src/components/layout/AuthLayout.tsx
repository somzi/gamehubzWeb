import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Globe2, Trophy, Users } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useLanguage } from '../../i18n/useLanguage';
import logo from '../../assets/logo.png';
import { DialogAccessibility } from './DialogAccessibility';
interface AuthLayoutProps { children: ReactNode; showBack?: boolean; backTo?: string; align?: 'center' | 'top'; className?: string; }
export function AuthLayout({ children, showBack, backTo, align = 'center', className }: AuthLayoutProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { options, language, change } = useLanguage();
    return <div className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(480px,1fr)]">
        <DialogAccessibility />
        <aside className="relative hidden min-h-screen overflow-hidden border-r border-white/[0.08] bg-background-deep lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12">
            <Link to="/login" className="relative z-10 flex w-fit items-center gap-3"><img src={logo} alt="" className="h-10 w-10 rounded-xl" /><span className="text-xl font-semibold tracking-tight text-white">GameHubz<span className="text-primary">.</span></span></Link>
            <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[.13]" style={{backgroundImage:'linear-gradient(#5DE4AD18 1px, transparent 1px), linear-gradient(90deg, #5DE4AD18 1px, transparent 1px)',backgroundSize:'64px 64px'}} />
            <div aria-hidden className="pointer-events-none absolute right-[-190px] top-[12%] h-[700px] w-[700px] rounded-full border border-primary/10 shadow-[0_0_120px_20px_rgba(93,228,173,0.035)]"><div className="absolute inset-16 rounded-full border border-primary/10" /><div className="absolute inset-32 rounded-full border border-primary/10" /><div className="absolute inset-48 rounded-full border border-primary/10" /></div>
            <div className="relative z-10 my-12 max-w-xl">
                <div className="mb-10 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary" />{t('web:redesign.authCaption')}</div>
                <h2 className="text-5xl font-medium leading-[1.08] tracking-[-.045em] text-white xl:text-6xl">{t('web:redesign.authTitle')}</h2>
                <p className="mt-7 max-w-sm text-base leading-7 text-slate-400">{t('web:redesign.authBody')}</p>
                <div className="mt-12 flex flex-wrap gap-3">
                    {[[Trophy, t('common:nav.tournaments')], [Users, t('common:nav.hubs')], [Globe2, t('common:nav.social')]].map(([Icon, label]) => { const Symbol = Icon as typeof Trophy; return <span key={String(label)} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-slate-300"><Symbol size={16} className="text-primary" />{String(label)}</span>; })}
                </div>
            </div>
            <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-6 text-xs text-slate-500"><span>GameHubz</span><ArrowUpRight size={16} className="text-primary" /></div>
        </aside>
        <div className="flex min-h-screen flex-col">
            <header className="flex h-20 shrink-0 items-center justify-between gap-4 px-6 sm:px-10">
                {showBack ? <button type="button" onClick={() => backTo ? navigate(backTo) : navigate(-1)} aria-label={t('tournament:manage.goBack')} className="web-icon-button"><ArrowLeft size={18} /></button> : <Link to="/login" className="flex items-center gap-2 text-base font-semibold text-white lg:invisible"><img src={logo} alt="" className="h-8 w-8 rounded-lg" />GameHubz</Link>}
                <select aria-label={t('settings:language')} value={language} onChange={event => { void change(event.target.value as typeof language); }} className="rounded-lg border border-white/10 bg-card px-3 py-2 text-xs text-slate-300 outline-none focus:border-primary">
                    {options.map(option => <option key={option.code} value={option.code}>{option.label}</option>)}
                </select>
            </header>
            <div className={cn('auth-form mx-auto flex w-full max-w-[540px] flex-1 flex-col px-6 pb-10 sm:px-10', align === 'center' ? 'justify-center' : 'pt-6', className)}>{children}</div>
        </div>
    </div>;
}
