import { useTranslation } from 'react-i18next';
import type { PlayerPerformanceDto, PlayerStatsDto } from '../../types/user';

interface ProfileStatsPanelProps { stats: PlayerStatsDto | null; performance: PlayerPerformanceDto[]; }

/** Analytics use actual totals and the ten outcomes returned by the performance endpoint. */
export function ProfileStatsPanel({ stats, performance }: ProfileStatsPanelProps) {
    const { t } = useTranslation();
    const total = stats?.totalMatches ?? 0;
    const outcomes = [
        { label: t('profile:wins'), value: stats?.wins ?? 0, color: 'rgb(var(--primary))' },
        { label: t('profile:draws'), value: stats?.draws ?? 0, color: 'rgb(var(--warning))' },
        { label: t('profile:losses'), value: stats?.losses ?? 0, color: 'rgb(var(--destructive))' },
    ];
    const form = [...performance].slice(0, 10).reverse();
    const metrics = [
        { label: t('profile:matches'), value: total },
        { label: t('profile:wins'), value: stats?.wins ?? 0 },
        { label: t('profile:winRate'), value: `${Math.round(stats?.winRate ?? 0)}%` },
        { label: t('profile:trophies'), value: stats?.tournamentsWon ?? 0 },
    ];
    const y = { W: 22, D: 76, L: 130 };
    const x = (index: number) => form.length === 1 ? 220 : 24 + index * 392 / (form.length - 1);
    const label = { W: t('profile:win'), D: t('profile:draw'), L: t('profile:loss') };
    const color = { W: 'rgb(var(--primary))', D: 'rgb(var(--warning))', L: 'rgb(var(--destructive))' };

    return <div>
        <dl className="profile-metrics">
            {metrics.map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}
        </dl>
        <div className="profile-analytics">
            <section className="min-w-0">
                <h2 className="desktop-section-title">{t('web:redesign.resultsBreakdown')}</h2>
                <p className="mt-2 text-sm text-ink-3">{t('web:redesign.allMatches')}</p>
                <div className="mt-8 flex h-3 overflow-hidden rounded-sm bg-ink/5" aria-hidden="true">
                    {outcomes.map(outcome => <span key={outcome.label} style={{ background: outcome.color, width: `${total ? Math.min(100, outcome.value / total * 100) : 0}%` }} />)}
                </div>
                <dl className="mt-7 divide-y divide-ink/[0.07]">
                    {outcomes.map(outcome => <div key={outcome.label} className="flex items-center justify-between py-3.5 text-sm">
                        <dt className="flex items-center gap-3 text-ink-2"><span className="h-2 w-2 rounded-full" style={{ background: outcome.color }} />{outcome.label}</dt>
                        <dd className="flex items-center gap-6 tabular-nums"><span className="text-ink-4">{total ? Math.round(outcome.value / total * 100) : 0}%</span><span className="w-8 text-right font-medium text-ink">{outcome.value}</span></dd>
                    </div>)}
                </dl>
            </section>
            <section className="min-w-0">
                <h2 className="desktop-section-title">{t('profile:recentForm')}</h2>
                <p className="mt-2 text-sm text-ink-3">{t('web:redesign.recentMatches', { count: form.length })}</p>
                {form.length ? <>
                    <div className="mt-7 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
                        <div className="flex h-[152px] flex-col justify-between py-2 text-xs text-ink-4"><span>{label.W}</span><span>{label.D}</span><span>{label.L}</span></div>
                        <svg viewBox="0 0 440 152" className="h-[152px] w-full overflow-visible" role="img" aria-label={form.map((match, index) => `${index + 1}: ${label[match.outcome]}`).join(', ')}>
                            {[22, 76, 130].map(level => <line key={level} x1="0" x2="440" y1={level} y2={level} stroke="rgb(var(--ink) / 0.104)" strokeDasharray="3 5" />)}
                            <polyline points={form.map((match, index) => `${x(index)},${y[match.outcome]}`).join(' ')} fill="none" stroke="#7B8D89" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                            {form.map((match, index) => <circle key={index} cx={x(index)} cy={y[match.outcome]} r="4.5" fill={color[match.outcome]} stroke="#FFFFFF" strokeWidth="3"><title>{`${index + 1}: ${label[match.outcome]}`}</title></circle>)}
                        </svg>
                    </div>
                    <div className="mt-3 flex justify-between text-xs text-ink-4"><span>{t('profile:oldest')}</span><span>{t('profile:latest')}</span></div>
                </> : <p className="py-16 text-sm text-ink-4">{t('profile:noPerformanceData')}</p>}
            </section>
        </div>
    </div>;
}
