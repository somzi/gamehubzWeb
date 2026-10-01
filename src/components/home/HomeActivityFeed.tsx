import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { formatLocalDateTime } from '../../lib/utils';
import type { DashboardActivityDto } from '../../types/dashboard';

/** A reading column of real hub events, rather than nested mobile feed cards. */
export function HomeActivityFeed({ activities, onNavigate }: { activities: DashboardActivityDto[]; onNavigate?: () => void }) {
    const { t } = useTranslation();
    return <ol className="divide-y divide-white/[0.07]">
        {activities.map((activity, index) => <li key={`${activity.tournamentId || activity.hubName}-${activity.createdOn || index}`} className="py-5 first:pt-0">
            <div className="flex items-center gap-3"><PlayerAvatar src={activity.hubAvatarUrl || activity.hubAvatar} name={activity.hubName} size="sm" className="rounded-lg" /><div className="min-w-0"><p className="break-words text-sm font-medium text-slate-200">{activity.hubName}</p><time dateTime={activity.createdOn} className="mt-1 block text-xs text-slate-500">{formatLocalDateTime(activity.createdOn)}</time></div></div>
            <p className="mt-3 break-words text-sm leading-6 text-slate-400">{activity.message}</p>
            {activity.tournamentId ? <Link to={`/tournament/${activity.tournamentId}`} onClick={onNavigate} className="mt-2 inline-block max-w-full break-words text-xs font-medium leading-5 text-primary hover:underline">{activity.tournamentName || t('profile:tournamentWord')}</Link> : activity.tournamentName && <p className="mt-2 break-words text-xs leading-5 text-slate-300">{activity.tournamentName}</p>}
        </li>)}
    </ol>;
}
