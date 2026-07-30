import type { ReactNode } from 'react';
import { BarChart3, Crown, Swords, Target, TrendingUp, Trophy } from 'lucide-react';
import { CircularProgress } from '../ui/CircularProgress';
import { cn } from '../../lib/utils';
import type { PlayerPerformanceDto, PlayerStatsDto } from '../../types/user';

interface ProfileStatsPanelProps {
    stats: PlayerStatsDto | null;
    performance: PlayerPerformanceDto[];
}

/**
 * The Stats tab: quick totals, the recent-form strip and the win-rate hero with W/D/L bars.
 * Shared by the own-profile and player-profile pages.
 *
 * Not a 1:1 port any more. The phone layout stacks three cards down a 360px column; keeping that
 * on a desktop page meant either stretching phone-sized pieces across a wide card (a 7px label
 * marooned in 1000px of nothing) or shrinking the page to phone width. The three blocks keep
 * their order and get a desktop treatment from `lg` instead:
 *
 *  - the four totals split from one divided bar into four KPI cards with icons,
 *  - the form strip becomes a timeline — chips spread along a rail, oldest to latest, which is
 *    what turns "ten chips scattered across a wide card" into something deliberate,
 *  - the win-rate bars pick up a share-of-total percentage beside each count, because at this
 *    width there is room to say something the phone has no space for.
 *
 * Ten is the whole form history, not a client-side slice: MatchRepository.GetPerformanceByUserIdV2
 * takes the 10 most recent completed matches in SQL. Showing more would need a backend change.
 */
export function ProfileStatsPanel({ stats, performance }: ProfileStatsPanelProps) {
    const totalMatches = stats?.totalMatches || 0;
    const wins = stats?.wins || 0;
    const losses = stats?.losses || 0;
    const draws = stats?.draws || 0;
    const tournamentsWon = stats?.tournamentsWon || 0;
    const winPercentage = Math.round(stats?.winRate || 0);

    // Oldest → latest, padded to ten so a new account still reads as a ten-slot timeline.
    const form = [...performance].reverse().slice(-10);
    const emptySlots = Math.max(0, 10 - form.length);

    return (
        <div className="flex flex-col gap-2.5 lg:gap-3">
            {/* ─── Quick Stats ─── */}
            {/* `gap-0.5` keeps the phone's one-bar-with-hairlines look; from `lg` the gap opens
                and every cell rounds, so the same four read as four cards. */}
            <div className="grid grid-cols-4 gap-0.5 lg:gap-3">
                <QuickStat
                    label="Played"
                    value={totalMatches}
                    valueClass="text-white"
                    icon={<Swords size={16} />}
                    iconClass="bg-white/5 text-slate-300"
                    position="first"
                />
                <QuickStat
                    label="Wins"
                    value={wins}
                    valueClass="text-primary"
                    icon={<Trophy size={16} />}
                    iconClass="bg-primary/10 text-primary"
                />
                <QuickStat
                    label="Trophies"
                    value={tournamentsWon}
                    valueClass="text-amber-400"
                    icon={<Crown size={16} />}
                    iconClass="bg-amber-400/10 text-amber-400"
                />
                <QuickStat
                    label="Win %"
                    value={`${winPercentage}%`}
                    valueClass="text-indigo-400"
                    icon={<Target size={16} />}
                    iconClass="bg-indigo-500/10 text-indigo-400"
                    position="last"
                />
            </div>

            {/* ─── Recent Form ─── */}
            <div className="bg-card rounded-3xl p-4 lg:p-5">
                <div className="flex flex-row items-center justify-between mb-3 lg:mb-5 gap-2">
                    <div className="flex flex-row items-center gap-2">
                        <span className="w-7 h-7 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                            <TrendingUp size={14} />
                        </span>
                        <span className="text-[11px] font-black text-white uppercase tracking-widest">Recent Form</span>
                    </div>
                    {form.length > 0 && (
                        <div className="flex flex-row items-center gap-2 lg:gap-3">
                            <FormLegend dotClass="bg-primary" label="Win" />
                            <FormLegend dotClass="bg-yellow-500" label="Draw" />
                            <FormLegend dotClass="bg-destructive" label="Loss" />
                        </div>
                    )}
                </div>

                {form.length > 0 ? (
                    <>
                        <div className="relative">
                            {/* The rail. From `lg` only, where the chips sit far enough apart that
                                without a line joining them they read as scattered, not sequential. */}
                            <span
                                aria-hidden
                                className="hidden lg:block absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-white/[0.07]"
                            />
                            <div className="relative flex flex-row items-center justify-center lg:justify-between gap-1.5 lg:gap-0">
                                {form.map((match, i) => (
                                    <FormChip key={i} outcome={match.outcome} />
                                ))}
                                {Array.from({ length: emptySlots }).map((_, i) => (
                                    <FormChip key={`empty-${i}`} />
                                ))}
                            </div>
                        </div>
                        <div className="flex flex-row items-center justify-between mt-2 lg:mt-3 px-1">
                            <span className="text-[7px] lg:text-[9px] text-slate-600 font-bold uppercase tracking-wider">Oldest</span>
                            {/* The rail replaces this hairline on desktop. */}
                            <span className="flex-1 mx-3 h-px bg-white/[0.04] lg:hidden" />
                            <span className="text-[7px] lg:text-[9px] text-slate-600 font-bold uppercase tracking-wider">Latest</span>
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center py-4 lg:py-8 text-[#1E293B]">
                        <BarChart3 size={28} />
                        <span className="text-slate-600 text-[10px] mt-2">No performance data yet</span>
                    </div>
                )}
            </div>

            {/* ─── Win Rate Hero ─── */}
            {/* Dial above the bars on a phone, beside them from `sm`: stacked, a 100px dial centred
                in a card this wide sits in its own empty band with the bars pushed far below it. */}
            <div className="bg-card rounded-3xl p-5 lg:p-7 flex flex-col items-center sm:flex-row sm:items-center sm:gap-8 lg:gap-12">
                <div
                    className="relative flex items-center justify-center mb-3.5 sm:mb-0 shrink-0"
                    style={{ filter: 'drop-shadow(0 0 14px rgba(16, 185, 129, 0.3))' }}
                >
                    {/* CircularProgress draws at a fixed pixel size, so the desktop step is a
                        second instance rather than a class — an SVG can't be scaled by Tailwind. */}
                    <span className="lg:hidden">
                        <CircularProgress
                            percentage={winPercentage}
                            size={100}
                            strokeWidth={9}
                            color="#10B981"
                            backgroundColor="#1E293B"
                            showText={false}
                        />
                    </span>
                    <span className="hidden lg:block">
                        <CircularProgress
                            percentage={winPercentage}
                            size={132}
                            strokeWidth={11}
                            color="#10B981"
                            backgroundColor="#1E293B"
                            showText={false}
                        />
                    </span>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-white text-2xl lg:text-[32px] font-black leading-none">{winPercentage}%</span>
                        <span className="text-slate-500 text-[7px] lg:text-[8px] uppercase font-black tracking-[2px] mt-1">
                            Win Rate
                        </span>
                    </div>
                </div>

                {/* ─── W / D / L Horizontal Bars ─── */}
                <div className="w-full flex-1 min-w-0 flex flex-col gap-2 lg:gap-4">
                    <StatBar label="Wins" value={wins} total={totalMatches} tone="bg-primary" textClass="text-primary" />
                    <StatBar label="Draws" value={draws} total={totalMatches} tone="bg-yellow-500" textClass="text-yellow-500" />
                    <StatBar label="Losses" value={losses} total={totalMatches} tone="bg-destructive" textClass="text-destructive" />
                </div>
            </div>
        </div>
    );
}

function FormLegend({ dotClass, label }: { dotClass: string; label: string }) {
    return (
        <span className="flex flex-row items-center gap-[3px] lg:gap-1.5">
            <span className={cn('w-2 h-2 rounded-full', dotClass)} />
            <span className="text-[8px] lg:text-[9px] text-slate-500 font-bold uppercase tracking-wider">{label}</span>
        </span>
    );
}

/** One slot on the form timeline. No `outcome` = a slot this player hasn't filled yet. */
function FormChip({ outcome }: { outcome?: 'W' | 'L' | 'D' }) {
    const tone = !outcome
        ? 'bg-white/[0.03] border-white/[0.04] text-white/10'
        : outcome === 'W'
            ? 'bg-primary/15 border-primary/30 text-primary'
            : outcome === 'D'
                ? 'bg-yellow-500/15 border-yellow-500/30 text-yellow-500'
                : 'bg-destructive/15 border-destructive/30 text-destructive';

    return (
        // The phone divides the row evenly so ten chips fill it edge to edge; on desktop they keep
        // their size and space out along the rail. `bg-card` on the wrapper masks the rail behind
        // each chip — the chip fills are translucent, so the line would otherwise show through.
        <div className="flex-1 lg:flex-none flex justify-center lg:bg-card lg:px-2">
            <span
                className={cn(
                    'w-7 h-7 lg:w-10 lg:h-10 rounded-lg lg:rounded-xl flex items-center justify-center border-[1.5px]',
                    tone,
                )}
            >
                <span className="text-[10px] lg:text-[13px] font-black">{outcome ?? '-'}</span>
            </span>
        </div>
    );
}

function QuickStat({
    label,
    value,
    valueClass,
    icon,
    iconClass,
    position,
}: {
    label: string;
    value: number | string;
    valueClass: string;
    icon: ReactNode;
    iconClass: string;
    position?: 'first' | 'last';
}) {
    return (
        <div
            className={cn(
                'bg-card py-2.5 lg:py-5 flex flex-col items-center lg:rounded-2xl',
                position === 'first' && 'rounded-l-2xl',
                position === 'last' && 'rounded-r-2xl',
            )}
        >
            <span className={cn('hidden lg:flex w-9 h-9 rounded-xl items-center justify-center mb-2.5', iconClass)}>
                {icon}
            </span>
            <span className={cn('text-base lg:text-2xl font-black leading-none', valueClass)}>{value}</span>
            <span className="text-slate-600 text-[7px] lg:text-[9px] uppercase font-black tracking-[2px] mt-1 lg:mt-1.5">
                {label}
            </span>
        </div>
    );
}

function StatBar({
    label,
    value,
    total,
    tone,
    textClass,
}: {
    label: string;
    value: number;
    total: number;
    tone: string;
    textClass: string;
}) {
    const share = total > 0 ? Math.round((value / total) * 100) : 0;

    return (
        <div>
            <div className="flex flex-row items-center justify-between mb-1 lg:mb-1.5">
                <span className="flex flex-row items-center gap-1.5">
                    <span className={cn('w-2 h-2 rounded-full', tone)} />
                    <span className="text-slate-400 text-[10px] lg:text-[11px] font-bold uppercase tracking-wider">{label}</span>
                </span>
                <span className="flex flex-row items-baseline gap-2">
                    {/* Desktop-only: a bar this long is hard to read as a number, so the share it
                        represents is spelled out beside the count. */}
                    <span className="hidden lg:inline text-slate-600 text-[11px] font-bold tabular-nums">{share}%</span>
                    <span className={cn('text-sm font-black tabular-nums', textClass)}>{value}</span>
                </span>
            </div>
            <div className="bg-white/[0.04] rounded-full overflow-hidden h-1.5 lg:h-2">
                <div
                    className={cn('h-full rounded-full transition-[width] duration-300', tone)}
                    style={{ width: `${share}%` }}
                />
            </div>
        </div>
    );
}
