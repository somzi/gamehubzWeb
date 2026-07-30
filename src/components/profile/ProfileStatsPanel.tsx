import { BarChart3, TrendingUp } from 'lucide-react';
import { CircularProgress } from '../ui/CircularProgress';
import { cn } from '../../lib/utils';
import type { PlayerPerformanceDto, PlayerStatsDto } from '../../types/user';

interface ProfileStatsPanelProps {
    stats: PlayerStatsDto | null;
    performance: PlayerPerformanceDto[];
}

/**
 * The Stats tab: quick totals, the recent-form strip and the win-rate hero with W/D/L bars.
 * Shared by the own-profile and player-profile pages, which render it identically on mobile
 * (ProfileScreen.tsx and PlayerProfileScreen.tsx carry the same markup twice).
 */
export function ProfileStatsPanel({ stats, performance }: ProfileStatsPanelProps) {
    const totalMatches = stats?.totalMatches || 0;
    const wins = stats?.wins || 0;
    const losses = stats?.losses || 0;
    const draws = stats?.draws || 0;
    const tournamentsWon = stats?.tournamentsWon || 0;
    const winPercentage = Math.round(stats?.winRate || 0);

    return (
        <div className="flex flex-col gap-2.5">
            {/* ─── Quick Stats ─── */}
            <div className="flex flex-row bg-card rounded-2xl p-1 gap-0.5">
                <div className="flex-1 py-2 flex flex-col items-center">
                    <span className="text-white text-base font-black">{totalMatches}</span>
                    <span className="text-slate-600 text-[7px] uppercase font-black tracking-[2px]">Played</span>
                </div>
                <div className="w-px bg-white/[0.04] my-2" />
                <div className="flex-1 py-2 flex flex-col items-center">
                    <span className="text-primary text-base font-black">{wins}</span>
                    <span className="text-slate-600 text-[7px] uppercase font-black tracking-[2px]">Wins</span>
                </div>
                <div className="w-px bg-white/[0.04] my-2" />
                <div className="flex-1 py-2 flex flex-col items-center">
                    <span className="text-amber-400 text-base font-black">{tournamentsWon}</span>
                    <span className="text-slate-600 text-[7px] uppercase font-black tracking-[2px]">Trophies</span>
                </div>
                <div className="w-px bg-white/[0.04] my-2" />
                <div className="flex-1 py-2 flex flex-col items-center">
                    <span className="text-indigo-400 text-base font-black">{winPercentage}%</span>
                    <span className="text-slate-600 text-[7px] uppercase font-black tracking-[2px]">Win %</span>
                </div>
            </div>

            {/* ─── Recent Form ─── */}
            <div className="bg-card rounded-3xl p-4">
                <div className="flex flex-row items-center justify-between mb-3 gap-2">
                    <div className="flex flex-row items-center gap-2">
                        <span className="w-7 h-7 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                            <TrendingUp size={14} />
                        </span>
                        <span className="text-[11px] font-black text-white uppercase tracking-widest">Recent Form</span>
                    </div>
                    {performance.length > 0 && (
                        <div className="flex flex-row items-center gap-2">
                            <span className="flex flex-row items-center gap-[3px]">
                                <span className="w-2 h-2 rounded-full bg-primary" />
                                <span className="text-[8px] text-slate-500 font-bold uppercase">Win</span>
                            </span>
                            <span className="flex flex-row items-center gap-[3px]">
                                <span className="w-2 h-2 rounded-full bg-yellow-500" />
                                <span className="text-[8px] text-slate-500 font-bold uppercase">Draw</span>
                            </span>
                            <span className="flex flex-row items-center gap-[3px]">
                                <span className="w-2 h-2 rounded-full bg-destructive" />
                                <span className="text-[8px] text-slate-500 font-bold uppercase">Loss</span>
                            </span>
                        </div>
                    )}
                </div>
                {performance.length > 0 ? (
                    <>
                        <div className="flex flex-row items-center justify-center gap-1.5">
                            {[...performance].reverse().slice(-10).map((match, i) => (
                                <div key={i} className="flex-1 flex justify-center">
                                    <span
                                        className={cn(
                                            'w-7 h-7 rounded-lg flex items-center justify-center border-[1.5px]',
                                            match.outcome === 'W'
                                                ? 'bg-primary/15 border-primary/30'
                                                : match.outcome === 'D'
                                                    ? 'bg-yellow-500/15 border-yellow-500/30'
                                                    : 'bg-destructive/15 border-destructive/30',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'text-[10px] font-black',
                                                match.outcome === 'W'
                                                    ? 'text-primary'
                                                    : match.outcome === 'D'
                                                        ? 'text-yellow-500'
                                                        : 'text-destructive',
                                            )}
                                        >
                                            {match.outcome}
                                        </span>
                                    </span>
                                </div>
                            ))}
                            {Array.from({ length: Math.max(0, 10 - performance.length) }).map((_, i) => (
                                <div key={`empty-${i}`} className="flex-1 flex justify-center">
                                    <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/[0.03] border-[1.5px] border-white/[0.04]">
                                        <span className="text-[10px] font-black text-white/10">-</span>
                                    </span>
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-row items-center justify-between mt-2 px-1">
                            <span className="text-[7px] text-slate-600 font-bold uppercase tracking-wider">Oldest</span>
                            <span className="flex-1 mx-3 h-px bg-white/[0.04]" />
                            <span className="text-[7px] text-slate-600 font-bold uppercase tracking-wider">Latest</span>
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center py-4 text-[#1E293B]">
                        <BarChart3 size={28} />
                        <span className="text-slate-600 text-[10px] mt-2">No performance data yet</span>
                    </div>
                )}
            </div>

            {/* ─── Win Rate Hero ─── */}
            <div className="bg-card rounded-3xl p-5 flex flex-col items-center">
                <div
                    className="relative w-[100px] h-[100px] flex items-center justify-center mb-3.5"
                    style={{ filter: 'drop-shadow(0 0 14px rgba(16, 185, 129, 0.3))' }}
                >
                    <CircularProgress
                        percentage={winPercentage}
                        size={100}
                        strokeWidth={9}
                        color="#10B981"
                        backgroundColor="#1E293B"
                        showText={false}
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-white text-2xl font-black">{winPercentage}%</span>
                        <span className="text-slate-500 text-[7px] uppercase font-black tracking-[2px]">Win Rate</span>
                    </div>
                </div>

                {/* ─── W / D / L Horizontal Bars ─── */}
                <div className="w-full flex flex-col gap-2">
                    <StatBar label="Wins" value={wins} total={totalMatches} dotClass="bg-primary" textClass="text-primary" barClass="bg-primary" />
                    <StatBar label="Draws" value={draws} total={totalMatches} dotClass="bg-yellow-500" textClass="text-yellow-500" barClass="bg-yellow-500" />
                    <StatBar label="Losses" value={losses} total={totalMatches} dotClass="bg-destructive" textClass="text-destructive" barClass="bg-destructive" />
                </div>
            </div>
        </div>
    );
}

function StatBar({
    label,
    value,
    total,
    dotClass,
    textClass,
    barClass,
}: {
    label: string;
    value: number;
    total: number;
    dotClass: string;
    textClass: string;
    barClass: string;
}) {
    return (
        <div>
            <div className="flex flex-row items-center justify-between mb-1">
                <span className="flex flex-row items-center gap-1.5">
                    <span className={cn('w-2 h-2 rounded-full', dotClass)} />
                    <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">{label}</span>
                </span>
                <span className={cn('text-sm font-black', textClass)}>{value}</span>
            </div>
            <div className="bg-white/[0.04] rounded-full overflow-hidden h-1.5">
                <div
                    className={cn('h-full rounded-full transition-[width] duration-300', barClass)}
                    style={{ width: total > 0 ? `${(value / total) * 100}%` : '0%' }}
                />
            </div>
        </div>
    );
}
