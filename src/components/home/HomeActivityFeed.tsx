import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { formatLocalDateTime } from '../../lib/utils';
import type { DashboardActivityDto } from '../../types/dashboard';

/** A reading column of real hub events, rather than nested mobile feed cards. */
export function HomeActivityFeed({ activities, onNavigate }: { activities: DashboardActivityDto[]; onNavigate?: () => void }) {
    const { t } = useTranslation();
    return <ol className="divide-y divide-ink/[0.08]">
        {activities.map((activity, index) => <li key={`${activity.tournamentId || activity.hubName}-${activity.createdOn || index}`} className="py-4 first:pt-0 last:pb-0">
            <div className="flex items-center gap-3"><PlayerAvatar src={activity.hubAvatarUrl || activity.hubAvatar} name={activity.hubName} size="sm" className="rounded-lg" /><div className="min-w-0"><p className="break-words text-sm font-semibold text-ink">{activity.hubName}</p><time dateTime={activity.createdOn} className="mt-1 block text-xs text-ink-4">{formatLocalDateTime(activity.createdOn)}</time></div></div>
            <p className="mt-2.5 break-words text-sm leading-6 text-ink-3">{activity.message}</p>
            {activity.tournamentId ? <Link to={`/tournament/${activity.tournamentId}`} onClick={onNavigate} className="mt-1.5 inline-block max-w-full break-words text-[13px] font-semibold leading-5 text-primary hover:text-primary-bright">{activity.tournamentName || t('profile:tournamentWord')}</Link> : activity.tournamentName && <p className="mt-2 break-words text-xs leading-5 text-ink-2">{activity.tournamentName}</p>}
        </li>)}
    </ol>;
}
