import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import { SeriesWinCondition, groupBySeries, seriesBlockLabel } from '../../lib/series';
import type { SeriesFormat, SeriesGame } from '../../lib/series';

interface SeriesBreakdownProps {
    /** Games to list, main series first then any tiebreak replay. */
    games: SeriesGame[];
    format: SeriesFormat;
    /**
     * Which accent marks the winner of each game. "final" is the settled result's green; "proposed"
     * is the amber of a result still waiting on approval, so the rows read as part of the proposal
     * rather than as something already official.
     */
    tone?: 'final' | 'proposed';
    className?: string;
}

/**
 * The games behind a headline score. Web port of
 * gamehubz-mobile/src/components/match/SeriesBreakdown.tsx.
 *
 * "2 : 1" says nothing about what was actually played, so every place that shows a series result —
 * settled or merely proposed — lists the games the same way. A single-game match has nothing to
 * break down and renders nothing.
 */
export function SeriesBreakdown({ games, format, tone = 'final', className }: SeriesBreakdownProps) {
    const { t } = useTranslation('tournament');
    if (games.length === 0) return null;

    const accent = tone === 'proposed' ? 'text-warning' : 'text-primary';

    return (
        <div className={cn('pt-4 border-t border-white/[0.06]', className)}>
            <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-[2px] text-center mb-3">
                {t('match:series.bestOfN', { n: format.bestOf })} · {format.condition === SeriesWinCondition.AggregateScore ? t('form.summaryTotalScore') : t('form.summaryGamesWon')}
            </p>

            {groupBySeries(games).map(block => (
                <div key={block.seriesNumber} className="mb-1.5">
                    {block.seriesNumber > 1 && (
                        <p className="text-[9px] font-semibold text-warning uppercase tracking-[1.5px] text-center mb-1">
                            {seriesBlockLabel(block.seriesNumber)}
                        </p>
                    )}
                    {block.games.map((g, gi) => (
                        <div key={gi} className="flex flex-row items-center justify-center gap-3 py-0.5">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider w-16 text-right">
                                {t('match:series.gameN', { n: gi + 1 })}
                            </span>
                            <span className={cn('text-sm font-semibold w-8 text-right', g.homeScore > g.awayScore ? accent : 'text-slate-400')}>
                                {g.homeScore}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-700">:</span>
                            <span className={cn('text-sm font-semibold w-8', g.awayScore > g.homeScore ? accent : 'text-slate-400')}>
                                {g.awayScore}
                            </span>
                            <span className="w-16" />
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}
