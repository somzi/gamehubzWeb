import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../../context/NotificationsContext';
import { NavBadge } from '../navigation/NavBadge';

export function NotificationBell() {
    const { summary } = useNotifications();
    const { t } = useTranslation('notifications');
    return <Link to="/notifications" aria-label={t('title')} title={t('title')} className="relative flex h-10 w-10 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-card hover:text-ink">
        <Bell size={18} />
        <NavBadge count={summary.unseen} className="absolute right-0 top-0.5" />
    </Link>;
}
