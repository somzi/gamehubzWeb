import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CheckCircle2, Trophy, Users } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';
interface HubCardProps { name: string; description?: string; numberOfUsers: number; numberOfTournaments?: number; avatarUrl?: string; onClick: () => void; isJoined?: boolean; isVerified?: boolean; className?: string; index?: number; badgeCount?: number; }
export const HubCard = memo(function HubCard({name,description,numberOfUsers,numberOfTournaments=0,avatarUrl,onClick,isJoined,isVerified,className,badgeCount=0}:HubCardProps){
    const { t } = useTranslation();
    return <button type="button" onClick={onClick} className={cn('web-card group p-6',className)}>
        <div className="mb-5 flex w-full items-start justify-between gap-3"><PlayerAvatar src={avatarUrl} name={name} size="lg" className="rounded-2xl"/>
            <div className="flex items-center gap-2">{badgeCount>0&&<span className="rounded-md bg-destructive px-1.5 py-1 text-[10px] text-white">{badgeCount>99?'99+':badgeCount}</span>}{isJoined&&<span className="rounded-md bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary">{t('hub:list.tabJoined')}</span>}</div>
        </div>
        <div className="mb-2 flex items-center gap-2"><h3 className="line-clamp-2 text-xl font-semibold tracking-tight text-white">{name}</h3>{isVerified&&<CheckCircle2 size={16} className="shrink-0 text-sky-400"/>}</div>
        {description&&<p className="mb-5 line-clamp-2 text-xs leading-5 text-slate-400">{description}</p>}
        <div className="mt-auto flex w-full items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
            <div className="flex flex-wrap gap-4 text-xs text-slate-400"><span className="flex items-center gap-1.5"><Users size={14}/><span className="font-medium text-slate-200">{numberOfUsers}</span>{t('common:app.fans')}</span><span className="flex items-center gap-1.5"><Trophy size={14}/><span className="font-medium text-slate-200">{numberOfTournaments}</span>{t('common:nav.tournaments')}</span></div><ArrowUpRight size={18} className="shrink-0 text-slate-500 group-hover:text-primary"/>
        </div>
    </button>;
});
