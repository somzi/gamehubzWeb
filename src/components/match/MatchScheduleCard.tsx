import { memo } from 'react';
import { Calendar, ChevronRight, Clock, MessageCircle, Zap } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';

export type MatchStatus = 'pending_availability' | 'scheduled' | 'ready_phase' | 'completed';

interface MatchScheduleCardProps {
    matchId: string;
    tournamentId: string;
    tournamentName: string;
    roundName: string;
    opponentName: string;
    opponentAvatarUrl?: string;
    status: MatchStatus;
    /** Pre-localized kick-off label, e.g. "Feb 3, 20:30". */
    scheduledTime?: string;
    onClick?: () => void;
    variant?: 'default' | 'compact';
    /** Unread chat messages for the current user — drives the per-match chat badge. */
    unreadMessages?: number;
    className?: string;
}

/**
 * Web port of the CARD FACE of gamehubz-mobile/src/components/match/MatchScheduleCard.tsx.
 *
 * The mobile component also owns a full copy of the match modal inline (~1,800 lines of
 * availability picker, result reporting, evidence upload, chat and streams) — a near-duplicate of
 * MatchDetailsModal, which the bracket uses instead. The web has ONE implementation: this card is
 * purely the face, and its `onClick` opens `MatchDetailsModal`. Anything the mobile card's copy had
 * that the shared modal lacked (the "Already agreed on a time?" / SET_MATCH_SCHEDULED path) was
 * folded into the shared modal rather than duplicated here.
 */
export const MatchScheduleCard = memo(function MatchScheduleCard({
    tournamentName,
    roundName,
    opponentName,
    opponentAvatarUrl,
    status,
    scheduledTime,
    onClick,
    variant = 'default',
    unreadMessages = 0,
    className,
}: MatchScheduleCardProps) {
    const statusColor =
        status === 'pending_availability' ? '#F59E0B' : status === 'scheduled' ? '#10B981' : '#6366F1';

    const showUnreadBadge = unreadMessages > 0 && status !== 'completed';
    const isSetAvailability = status === 'pending_availability';

    const statusChip = (() => {
        switch (status) {
            case 'pending_availability':
                return (
                    <span
                        className="inline-flex flex-row items-center gap-1.5 px-2.5 py-1 rounded-lg"
                        style={{ backgroundColor: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.28)' }}
                    >
                        <Calendar size={11} className="text-amber-400" />
                        <span className="text-[10px] font-black text-amber-300 uppercase tracking-tight">Set Availability</span>
                    </span>
                );
            case 'scheduled':
                return (
                    <span
                        className="inline-flex flex-row items-center gap-1.5 px-2.5 py-1 rounded-lg"
                        style={{ backgroundColor: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.28)' }}
                    >
                        <Clock size={11} className="text-emerald-400" />
                        <span className="text-[10px] font-black text-emerald-300 uppercase tracking-tight">{scheduledTime}</span>
                    </span>
                );
            case 'ready_phase':
                return (
                    <span
                        className="inline-flex flex-row items-center gap-1.5 px-2.5 py-1 rounded-lg"
                        style={{ backgroundColor: 'rgba(99, 102, 241, 0.12)', border: '1px solid rgba(99, 102, 241, 0.28)' }}
                    >
                        <Zap size={11} className="text-indigo-300" />
                        <span className="text-[10px] font-black text-indigo-300 uppercase tracking-tight">Ready Check</span>
                    </span>
                );
            default:
                return null;
        }
    })();

    if (variant === 'compact') {
        return (
            <button
                type="button"
                onClick={onClick}
                className={cn(
                    'w-[240px] shrink-0 text-left bg-card/60 rounded-[32px] border border-white/5 p-5 transition-transform active:scale-[0.99]',
                    status === 'ready_phase' && 'border-indigo-500/30 shadow-[0_0_20px_rgba(99,102,241,0.1)]',
                    className,
                )}
            >
                <div className="flex flex-row items-center justify-between mb-4 gap-2">
                    <span
                        className={cn(
                            'w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center',
                            isSetAvailability ? 'bg-yellow-500/10' : status === 'scheduled' ? 'bg-primary/10' : 'bg-indigo-500/10',
                        )}
                        style={{ color: statusColor }}
                    >
                        {isSetAvailability ? <Calendar size={24} /> : <Zap size={24} />}
                    </span>
                    <span className="flex flex-col items-end min-w-0">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1 truncate">
                            {roundName}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 truncate">{tournamentName}</span>
                    </span>
                </div>

                <p className="text-xl font-black text-white leading-tight truncate">vs {opponentName}</p>

                <div className="mt-4 pt-4 border-t border-white/5">{statusChip}</div>
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={onClick}
            className={cn('block w-full text-left transition-transform active:scale-[0.99]', className)}
        >
            <div
                className={cn('relative rounded-[22px] overflow-hidden', status === 'ready_phase' && 'border border-indigo-500/30')}
                style={{ backgroundColor: '#131B2E', boxShadow: `0 6px 14px ${statusColor}1F` }}
            >
                {/* Subtle status-tinted gradient (left-to-right) */}
                <span
                    aria-hidden
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(to right, ${statusColor}14, transparent 70%)` }}
                />

                {/* Soft hairline border */}
                <span aria-hidden className="absolute inset-0 rounded-[22px] border border-white/[0.04] pointer-events-none" />

                {/* Left accent line (glowing) */}
                <span
                    aria-hidden
                    className="absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-r-[3px]"
                    style={{ backgroundColor: statusColor, boxShadow: `0 0 8px ${statusColor}B3` }}
                />

                <div className="relative p-4 pl-5">
                    {/* Top row: round badge + tournament */}
                    <div className="flex flex-row items-center justify-between mb-3.5 gap-2">
                        <div className="flex flex-row items-center gap-1.5 flex-1 min-w-0">
                            <span aria-hidden className="w-1 h-1 rounded-full shrink-0" style={{ backgroundColor: statusColor }} />
                            <span
                                className="text-[10px] font-black uppercase tracking-[2px] truncate"
                                style={{ color: statusColor + 'DD' }}
                            >
                                {roundName}
                            </span>
                        </div>
                        <span className="text-[10px] font-bold text-slate-500 tracking-wider truncate shrink-0 max-w-[45%]">
                            {tournamentName}
                        </span>
                    </div>

                    {/* Main content row */}
                    <div className="flex flex-row items-center">
                        <div
                            className="rounded-2xl p-0.5 shrink-0"
                            style={{ border: `1.5px solid ${statusColor}55`, boxShadow: `0 2px 10px ${statusColor}59` }}
                        >
                            <PlayerAvatar src={opponentAvatarUrl} name={opponentName} size="md" className="rounded-xl" />
                        </div>

                        <div className="flex-1 ml-3.5 min-w-0">
                            <div className="flex flex-row items-baseline gap-1.5">
                                <span className="text-[11px] font-black uppercase tracking-widest shrink-0" style={{ color: statusColor }}>
                                    vs
                                </span>
                                <span className="text-[15px] font-black text-white tracking-tight truncate">{opponentName}</span>
                            </div>
                            <div className="flex flex-row items-center mt-2">{statusChip}</div>
                        </div>

                        {showUnreadBadge && (
                            <span className="flex flex-row items-center gap-1 ml-2 px-2 h-6 rounded-full bg-destructive text-white shrink-0">
                                <MessageCircle size={10} />
                                <span className="text-[10px] font-black">{unreadMessages > 99 ? '99+' : unreadMessages}</span>
                            </span>
                        )}

                        <span className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center ml-2 bg-white/[0.05] border border-white/[0.07] text-muted-foreground">
                            <ChevronRight size={14} />
                        </span>
                    </div>
                </div>
            </div>
        </button>
    );
});
