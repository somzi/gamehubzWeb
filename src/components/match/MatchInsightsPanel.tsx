import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { apiClient, ENDPOINTS } from '../../lib/api';
import { formatDateSafe } from '../../lib/utils';
import { Button } from '../ui/Button';

export function MatchInsightsPanel({ primary, opponent, onPlayerPress }: { primary: { id: string; name: string }; opponent: { id: string; name: string }; onPlayerPress: (id: string) => void }) {
    const { t } = useTranslation('match');
    const [limit, setLimit] = useState<5 | 10>(5);
    const query = useQuery({ queryKey: ['match-insights', primary.id, opponent.id], enabled: !!primary.id && !!opponent.id, staleTime: 60_000, queryFn: async () => {
        const [h, f] = await Promise.all([apiClient.get(ENDPOINTS.GET_HEAD_TO_HEAD(primary.id, opponent.id)), apiClient.get(ENDPOINTS.GET_PLAYER_STATS(opponent.id))]);
        const raw = h.data.result ?? h.data.Result ?? h.data;
        const form = f.data.result ?? f.data.Result ?? f.data;
        const read = (key: string) => raw[key] ?? raw[key[0].toUpperCase() + key.slice(1)];
        return { total: Number(read('totalMatches') ?? 0), wins: Number(read('myWins') ?? 0), losses: Number(read('opponentWins') ?? 0), draws: Number(read('draws') ?? 0), lastTime: read('lastMatchTime') as string | null, lastMyScore: read('lastMyScore') as number | null, lastOpponentScore: read('lastOpponentScore') as number | null, lastTournament: read('lastTournamentName') as string | null, form: (form.performance ?? form.Performance ?? []).map((item: { outcome?: string; Outcome?: string }) => String(item.outcome ?? item.Outcome).toUpperCase()) as string[] };
    } });
    if (query.fetchStatus === 'paused' || query.isError) return <div className="p-6 text-center"><p className="text-slate-400">{t('insights.loadFailed')}</p><Button onClick={() => query.refetch()} className="mt-4">{t('insights.retry')}</Button></div>;
    if (query.isPending) return <div role="status" className="p-10 text-slate-400 flex justify-center gap-3"><Loader2 className="animate-spin" />{t('insights.loading')}</div>;
    const data = query.data;
    const form = data.form.slice(0, limit).reverse();
    return <div className="space-y-5 p-5">
        <section className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
            <h3 className="text-white font-semibold text-lg">{t('insights.title')}</h3>
            <div className="flex justify-between gap-3 mt-4"><button className="text-primary font-bold" onClick={() => onPlayerPress(primary.id)}>{primary.name}</button><button className="text-primary font-bold" onClick={() => onPlayerPress(opponent.id)}>{opponent.name}</button></div>
            <div className="grid grid-cols-3 text-center mt-4"><div><p className="text-white text-3xl font-semibold">{data.wins}</p><p className="text-slate-500 text-xs">{t('insights.wins')}</p></div><div><p className="text-slate-400 text-3xl font-semibold">{data.draws}</p><p className="text-slate-500 text-xs">{t('insights.draws')}</p></div><div><p className="text-white text-3xl font-semibold">{data.losses}</p><p className="text-slate-500 text-xs">{t('insights.wins')}</p></div></div>
            <p className="text-slate-500 text-sm mt-4 text-center">{data.total ? t('insights.meetings', { count: data.total }) : t('insights.firstMeetingHint')}</p>
            {data.lastTime && <div className="text-sm text-slate-400 mt-4 border-t border-white/5 pt-3"><span>{t('insights.lastMeeting')} · {formatDateSafe(data.lastTime)}</span><p className="text-white font-bold mt-1">{data.lastMyScore} : {data.lastOpponentScore}</p><p>{data.lastTournament}</p></div>}
        </section>
        <section className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
            <div className="flex justify-between items-center gap-2"><h3 className="text-white font-semibold">{t('insights.recentForm')} · {opponent.name}</h3><div className="flex gap-1">{([5, 10] as const).map(n => <button type="button" aria-pressed={limit === n} key={n} onClick={() => setLimit(n)} className={`rounded-lg px-2 py-1 text-xs ${limit === n ? 'bg-primary/20 text-primary' : 'text-slate-500'}`}>{n}</button>)}</div></div>
            <div className="flex gap-2 flex-wrap mt-4">{form.map((value, index) => <span key={index} className={`rounded-lg w-8 h-8 grid place-items-center font-semibold text-sm ${value === 'W' ? 'bg-primary/20 text-primary' : value === 'D' ? 'bg-white/10 text-slate-300' : 'bg-destructive/20 text-destructive'}`}>{value}</span>)}</div>
            <p className="text-xs text-slate-500 mt-3">{form.length ? `${t('insights.oldest')} → ${t('insights.latest')} · ${t('insights.winRate')}: ${Math.round(form.filter(value => value === 'W').length / form.length * 100)}%` : t('insights.noForm')}</p>
        </section>
    </div>;
}
