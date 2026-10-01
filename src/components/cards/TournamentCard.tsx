import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CalendarDays, Globe2, Lock, Trophy } from 'lucide-react';
import { cn } from '../../lib/utils';
interface TournamentCardProps { name: string; isPrivate?: boolean; description?: string; status: 'live' | 'upcoming' | 'completed' | 'scheduled'; date: string; region: string; prizePool: string; onClick: () => void; className?: string; index?: number; hubName?: string; hubAvatarUrl?: string; badgeCount?: number; }
const STATUS_COLORS = {live:'text-rose-300 bg-rose-500/10',upcoming:'text-primary bg-primary/10',scheduled:'text-indigo-300 bg-indigo-500/10',completed:'text-slate-400 bg-white/5'};
export const TournamentCard = memo(function TournamentCard({name,isPrivate,description,status,date,region,prizePool,onClick,className,hubName,hubAvatarUrl,badgeCount=0}:TournamentCardProps){
    const { t } = useTranslation();
    const hasPrize = prizePool && !/undefined|null|NaN/.test(prizePool);
    return <button type="button" onClick={onClick} className={cn('web-card group p-5 sm:p-6',className)}>
        <div className="mb-6 flex w-full items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/5">{hubAvatarUrl?<img src={hubAvatarUrl} alt="" loading="lazy" className="h-full w-full object-cover" />:<Trophy size={15} className="text-primary" />}</span>
                <span className="truncate text-xs text-slate-400">{hubName||t('common:app.officialHub')}</span>
            </div>
            <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium',STATUS_COLORS[status])}>{status==='live'&&<span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}{t(`common:status.${status}`)}</span>
        </div>
        <h3 className="mb-2 line-clamp-2 text-xl font-semibold leading-7 tracking-tight text-white">{name}</h3>
        {description&&<p className="mb-4 line-clamp-2 text-xs leading-5 text-slate-400">{description}</p>}
        {isPrivate&&<span className="mb-3 flex items-center gap-1.5 text-xs text-amber-300"><Lock size={12} />{t('tournament:form.visibilityPrivate')}</span>}
        <div className="mt-auto flex w-full flex-wrap gap-x-4 gap-y-2 pt-4 text-xs text-slate-400"><span className="flex min-w-0 items-center gap-2"><CalendarDays size={14}/>{status==='scheduled'?t('common:app.opensOn',{date}):date}</span><span className="flex items-center gap-2"><Globe2 size={14}/>{region}</span></div>
        <div className="mt-5 flex w-full items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
            <span className="flex items-center gap-2 text-sm font-medium text-primary"><Trophy size={15}/>{hasPrize?prizePool:t('common:nav.tournaments')}</span>
            <span className="flex items-center gap-2">{badgeCount>0&&<span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-destructive px-1 text-[10px] text-white">{badgeCount>99?'99+':badgeCount}</span>}<ArrowUpRight size={18} className="text-slate-500 transition-colors group-hover:text-primary"/></span>
        </div>
    </button>;
});
