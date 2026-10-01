import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../../context/NotificationsContext';
import { NavBadge } from '../navigation/NavBadge';

export function NotificationBell() {
    const { summary } = useNotifications();
    const { t } = useTranslation('notifications');
    return <Link to="/notifications" aria-label={t('title')} title={t('title')} className="relative w-10 h-10 rounded-2xl flex items-center justify-center border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10">
        <Bell size={20} />
        <NavBadge count={summary.unseen} className="absolute -top-1 -right-1" />
    </Link>;
}
