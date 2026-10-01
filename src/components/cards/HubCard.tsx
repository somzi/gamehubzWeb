import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { BadgeCheck } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';
import { dateLocale } from '../../i18n';

interface HubCardProps { name: string; description?: string; numberOfUsers: number; numberOfTournaments?: number; avatarUrl?: string; onClick: () => void; isJoined?: boolean; isVerified?: boolean; className?: string; index?: number; badgeCount?: number; }

/**
 * A community at a glance: crest, name, what it is, and its size as two scoreboard figures.
 * `isJoined` is accepted but not drawn — the Joined tab already says it about every card.
 */
export const HubCard = memo(function HubCard({ name, description, numberOfUsers, numberOfTournaments = 0, avatarUrl, onClick, isVerified, className, badgeCount = 0 }: HubCardProps) {
    const { t } = useTranslation();
    const figure = (value: number) => value.toLocaleString(dateLocale());
    return <button type="button" onClick={onClick} className={cn('web-card group p-5', className)}>
        <div className="flex w-full items-center gap-4">
            <PlayerAvatar src={avatarUrl} name={name} size="lg" className="rounded-lg" />
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <h3 className="truncate text-[17px] font-semibold text-ink group-hover:text-primary">{name}</h3>
                {isVerified && <BadgeCheck size={17} className="shrink-0 text-info" aria-label={t('hub:manage.verified')} />}
            </div>
            {badgeCount > 0 && <span title={t('tournament:details.approvals')} className="flex h-6 min-w-6 shrink-0 items-center justify-center self-start rounded-full bg-red-600 px-2 text-xs font-semibold tabular-nums text-white">{badgeCount > 99 ? '99+' : badgeCount}</span>}
        </div>
        <p className="mt-4 line-clamp-2 min-h-[2.5rem] w-full text-sm leading-5 text-ink-3">{description}</p>
        <dl className="mt-5 grid w-full grid-cols-2 divide-x divide-ink/[0.08] border-t border-ink/[0.08] pt-4 text-center">
            <div><dd className="stat-figure text-[26px] text-ink">{figure(numberOfUsers)}</dd><dt className="mt-1.5 text-xs text-ink-4">{t('common:app.fans')}</dt></div>
            <div><dd className="stat-figure text-[26px] text-ink">{figure(numberOfTournaments)}</dd><dt className="mt-1.5 text-xs text-ink-4">{t('common:nav.tournaments')}</dt></div>
        </dl>
    </button>;
});
