import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ProfileStatsPanel } from './ProfileStatsPanel';
import type { PlayerMatchesDto } from '../../types/user';

export function ProfileStatsContent({ query }: { query: { data?: PlayerMatchesDto; isPending: boolean; isError: boolean; fetchStatus: string; refetch: () => unknown } }) {
    const { t } = useTranslation();
    if (!query.data && query.fetchStatus === 'paused') return <p className="py-12 text-sm text-slate-400">{t('web:offline.title')}</p>;
    if (!query.data && query.isPending) return <div className="flex items-center gap-3 py-12 text-sm text-slate-400"><Loader2 size={18} className="animate-spin" />{t('profile:loadingStats')}</div>;
    if (!query.data && query.isError) return <div role="alert" className="py-12"><p className="mb-4 text-sm text-slate-400">{t('profile:loadProfileFailed')}</p><button type="button" onClick={() => query.refetch()} className="desktop-secondary-button">{t('common:retry')}</button></div>;
    return <ProfileStatsPanel stats={query.data?.stats ?? null} performance={query.data?.performance ?? []} />;
}
