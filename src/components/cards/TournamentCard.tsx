import { memo } from 'react';
import { CalendarDays, Globe, Trophy, Users } from 'lucide-react';
import { cn } from '../../lib/utils';

interface TournamentCardProps {
    name: string;
    description?: string;
    status: 'live' | 'upcoming' | 'completed';
    date: string;
    region: string;
    prizePool: string;
    onClick: () => void;
    className?: string;
    index?: number;
    hubName?: string;
    hubAvatarUrl?: string;
    /** Pending items the organizer has to approve in this tournament — red corner badge. */
    badgeCount?: number;
}

const STATUS_THEME: Record<string, { main: string; tint: string; text: string; ring: string }> = {
    live: {
        main: '#EF4444',
        tint: 'rgba(239, 68, 68, 0.05)',
        text: '#FCA5A5',
        ring: 'rgba(239, 68, 68, 0.32)',
    },
    upcoming: {
        main: '#60A5FA',
        tint: 'rgba(96, 165, 250, 0.05)',
        text: '#93C5FD',
        ring: 'rgba(96, 165, 250, 0.32)',
    },
    completed: {
        main: '#10B981',
        tint: 'rgba(16, 185, 129, 0.05)',
        text: '#6EE7B7',
        ring: 'rgba(16, 185, 129, 0.32)',
    },
};

const AVATAR_STYLES = [
    { bg: 'rgba(129, 140, 248, 0.10)', border: 'rgba(129, 140, 248, 0.22)', icon: '#818CF8' },
    { bg: 'rgba(52, 211, 153, 0.10)', border: 'rgba(52, 211, 153, 0.22)', icon: '#34D399' },
    { bg: 'rgba(251, 191, 36, 0.10)', border: 'rgba(251, 191, 36, 0.22)', icon: '#FBBF24' },
];

/** Web port of gamehubz-mobile/src/components/cards/TournamentCard.tsx. */
export const TournamentCard = memo(function TournamentCard({
    name,
    status,
    date,
    region,
    prizePool,
    onClick,
    className,
    index = 0,
    hubName,
    hubAvatarUrl,
    badgeCount = 0,
}: TournamentCardProps) {
    const theme = STATUS_THEME[status] || STATUS_THEME.upcoming;
    const avatarStyle = AVATAR_STYLES[index % AVATAR_STYLES.length];

    return (
        <button
            type="button"
            onClick={onClick}
            className={cn('relative block w-full text-left transition-transform active:scale-[0.99]', className)}
        >
            <div
                className="relative rounded-[24px] overflow-hidden h-full"
                style={{ backgroundColor: '#131B2E', boxShadow: '0 3px 6px rgba(0, 0, 0, 0.22)' }}
            >
                {/* Status-tinted glow */}
                <span
                    aria-hidden
                    className="absolute inset-0 pointer-events-none"
                    style={{
                        background: `linear-gradient(to bottom right, ${theme.tint.replace('0.05', '0.14')}, transparent 85%)`,
                    }}
                />

                {/* Hairline border */}
                <span aria-hidden className="absolute inset-0 rounded-[24px] border border-white/5 pointer-events-none" />

                <div className="relative p-5">
                    {/* Top row */}
                    <div className="flex flex-row items-center gap-3">
                        <div
                            className="relative w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center overflow-hidden"
                            style={
                                hubAvatarUrl
                                    // Real logo: stay neutral so the image isn't fighting a mismatched
                                    // colored frame — let it read as a clean cropped tile.
                                    ? { backgroundColor: 'rgba(255,255,255,0.04)' }
                                    : { backgroundColor: avatarStyle.bg, border: `1px solid ${avatarStyle.border}` }
                            }
                        >
                            {hubAvatarUrl ? (
                                <>
                                    <img src={hubAvatarUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                                    {/* Crisp hairline ring on top of the image so the tile has a clean
                                        cut-out edge against the card instead of a hard square. */}
                                    <span aria-hidden className="absolute inset-0 rounded-2xl border border-white/[0.12]" />
                                </>
                            ) : (
                                <Trophy size={22} style={{ color: avatarStyle.icon }} />
                            )}
                        </div>

                        <div className="flex-1 min-w-0">
                            <h3 className="text-lg font-black text-white leading-tight truncate">{name}</h3>
                            <div className="flex flex-row items-center gap-1 mt-1">
                                <Users size={12} className="text-emerald-400 shrink-0" />
                                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 line-clamp-2">
                                    {hubName || 'Official Hub'}
                                </span>
                            </div>
                        </div>

                        {/* Status pill */}
                        <span
                            className="shrink-0 rounded-full px-3 py-1"
                            style={{
                                background: `linear-gradient(to bottom, ${theme.tint.replace('0.05', '0.20')}, ${theme.tint.replace('0.05', '0.08')})`,
                                border: `1px solid ${theme.ring}`,
                            }}
                        >
                            <span className="text-[10px] font-black uppercase tracking-[1.4px]" style={{ color: theme.text }}>
                                {status}
                            </span>
                        </span>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-white/5 my-4" />

                    {/* Bottom row */}
                    <div className="flex flex-row items-center justify-between gap-2 flex-wrap">
                        <div className="flex flex-row items-center gap-2.5 min-w-0">
                            <span className="flex flex-row items-center px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/5">
                                <Globe size={13} className="text-emerald-400 shrink-0" />
                                <span className="text-[11px] font-black text-slate-300 ml-1.5 whitespace-nowrap">{region}</span>
                            </span>
                            <span className="flex flex-row items-center px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/5">
                                <CalendarDays size={13} className="text-indigo-300 shrink-0" />
                                <span className="text-[11px] font-black text-slate-300 ml-1.5 whitespace-nowrap">{date}</span>
                            </span>
                        </div>

                        <span
                            className="flex flex-row items-center px-3 py-1.5 rounded-xl"
                            style={{ backgroundColor: 'rgba(251, 191, 36, 0.08)', border: '1px solid rgba(251, 191, 36, 0.20)' }}
                        >
                            <Trophy size={13} style={{ color: '#FBBF24' }} className="shrink-0" />
                            <span className="text-[11px] font-black ml-1.5 whitespace-nowrap" style={{ color: '#FBBF24' }}>
                                {prizePool}
                            </span>
                        </span>
                    </div>
                </div>
            </div>

            {/* Pending-approvals badge — outside the overflow-hidden wrapper so it can poke
                out of the corner without being clipped. */}
            {badgeCount > 0 && (
                <span
                    aria-hidden
                    className="absolute z-10 -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1.5 rounded-full flex items-center justify-center bg-destructive border-2 border-background-deep text-white text-[11px] font-black"
                >
                    {badgeCount > 99 ? '99+' : badgeCount}
                </span>
            )}
        </button>
    );
});
