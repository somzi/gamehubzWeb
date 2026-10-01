import { MatchCheckInSummary, type MatchCheckInOverview } from './MatchCheckInSummary';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, ChevronRight, Clock, MessageCircle, Zap } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { MatchDeadlineBar } from './MatchTimingStrip';
import { cn } from '../../lib/utils';
import { normalizeBestOf } from '../../lib/series';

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
    /** Round deadline as a raw backend timestamp (MatchOverviewDto.roundDeadline). */
    deadline?: string | null;
    /** Series format from the match list, so the card can show "BO3" before it is opened. */
    bestOf?: number;
    opponentNickname?: string;
    checkIn?: MatchCheckInOverview;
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
    deadline,
    bestOf,
    opponentNickname,
    checkIn,
    onClick,
    variant = 'default',
    unreadMessages = 0,
    className,
}: MatchScheduleCardProps) {
    const { t } = useTranslation('match');
    const cardBestOf = normalizeBestOf(bestOf);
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
                        <span className="text-xs font-medium text-amber-300 ">{t('card.setAvailability')}</span>
                    </span>
                );
            case 'scheduled':
                return (
                    <span
                        className="inline-flex flex-row items-center gap-1.5 px-2.5 py-1 rounded-lg"
                        style={{ backgroundColor: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.28)' }}
                    >
                        <Clock size={11} className="text-emerald-400" />
                        <span className="text-xs font-medium text-emerald-300 ">{scheduledTime}</span>
                    </span>
                );
            case 'ready_phase':
                return (
                    <span
                        className="inline-flex flex-row items-center gap-1.5 px-2.5 py-1 rounded-lg"
                        style={{ backgroundColor: 'rgba(99, 102, 241, 0.12)', border: '1px solid rgba(99, 102, 241, 0.28)' }}
                    >
                        <Zap size={11} className="text-indigo-300" />
                        <span className="text-xs font-medium text-indigo-300 ">{t('card.readyCheck')}</span>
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
                    'w-[240px] shrink-0 text-left bg-card/60 rounded-2xl border border-white/5 p-5 transition-transform active:scale-[0.99]',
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
                        <span className="text-xs font-medium text-slate-400 uppercase tracking-widest leading-none mb-1 truncate">
                            {roundName}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 truncate">{tournamentName}</span>
                    </span>
                </div>

                <div className="flex flex-row items-center gap-2">
                    <p className="flex-1 min-w-0 text-xl font-semibold text-white leading-tight truncate">vs {opponentName}</p>
                    {/* Format on the card face: players should know it's a Bo3 before they open it. */}
                    {opponentNickname && opponentNickname.toLowerCase() !== opponentName.toLowerCase() && <span className="text-xs text-slate-500 truncate">{opponentNickname}</span>}
                    {cardBestOf > 1 && (
                        <span className="shrink-0 px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/[0.06] text-[9px] font-semibold text-slate-400 tracking-[1px]">
                            BO{cardBestOf}
                        </span>
                    )}
                </div>

                {checkIn && status !== 'completed' && <MatchCheckInSummary state={checkIn} />}
                <div className="mt-4 pt-4 border-t border-white/5">{statusChip}</div>
            </button>
        );
    }

    return <button type="button" onClick={onClick} className={cn('web-card group p-5', className)}>
        <div className="mb-4 flex w-full items-center justify-between gap-3 text-xs text-slate-400"><span className="truncate">{roundName}</span><span className="truncate text-slate-500">{tournamentName}</span></div>
        <div className="flex w-full items-center gap-3">
            <PlayerAvatar src={opponentAvatarUrl} name={opponentName} size="md" className="rounded-xl" />
            <div className="min-w-0 flex-1"><p className="flex items-center gap-2"><span className="text-xs text-slate-500">vs</span><span className="truncate text-base font-semibold text-white">{opponentName}</span>{cardBestOf > 1 && <span className="shrink-0 rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-400">BO{cardBestOf}</span>}</p>{opponentNickname && opponentNickname.toLowerCase() !== opponentName.toLowerCase() && <p className="mt-1 text-xs text-slate-500">{opponentNickname}</p>}</div>
            {showUnreadBadge && <span className="flex h-6 shrink-0 items-center gap-1 rounded-md bg-destructive/15 px-2 text-xs text-rose-300"><MessageCircle size={12} />{unreadMessages > 99 ? '99+' : unreadMessages}</span>}
            <ChevronRight size={18} className="shrink-0 text-slate-500 group-hover:text-primary" />
        </div>
        <div className="mt-4">{statusChip}</div>
        {checkIn && status !== 'completed' && <MatchCheckInSummary state={checkIn} />}
        {status !== 'completed' && <MatchDeadlineBar deadline={deadline} className="mt-4 w-full border-t border-white/[0.07] pt-3" />}
    </button>;
});
