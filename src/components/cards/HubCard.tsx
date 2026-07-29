import { memo } from 'react';
import { CheckCircle2, ChevronRight, Trophy, Users } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';

interface HubCardProps {
    name: string;
    description?: string;
    numberOfUsers: number;
    numberOfTournaments?: number;
    avatarUrl?: string;
    onClick: () => void;
    isJoined?: boolean;
    isVerified?: boolean;
    className?: string;
    index?: number;
    /** Pending items the user has to approve in this hub — shown as a red corner badge. */
    badgeCount?: number;
}

const AVATAR_STYLES = [
    { bg: 'rgba(129, 140, 248, 0.10)', border: 'rgba(129, 140, 248, 0.22)', icon: '#818CF8' },
    { bg: 'rgba(52, 211, 153, 0.10)', border: 'rgba(52, 211, 153, 0.22)', icon: '#34D399' },
    { bg: 'rgba(96, 165, 250, 0.10)', border: 'rgba(96, 165, 250, 0.22)', icon: '#60A5FA' },
];

/** Web port of gamehubz-mobile/src/components/cards/HubCard.tsx. */
export const HubCard = memo(function HubCard({
    name,
    numberOfUsers,
    numberOfTournaments = 0,
    avatarUrl,
    onClick,
    isJoined,
    isVerified,
    className,
    index = 0,
    badgeCount = 0,
}: HubCardProps) {
    const avatarStyle = AVATAR_STYLES[index % AVATAR_STYLES.length];

    return (
        <button
            type="button"
            onClick={onClick}
            className={cn('group relative block w-full text-left transition-transform active:scale-[0.99]', className)}
        >
            <div
                className="relative rounded-[24px] overflow-hidden h-full"
                style={{ backgroundColor: '#131B2E', boxShadow: '0 3px 6px rgba(0, 0, 0, 0.22)' }}
            >
                {/* Hairline border */}
                <span aria-hidden className="absolute inset-0 rounded-[24px] border border-white/5 pointer-events-none" />

                {/* Pending-approvals badge */}
                {badgeCount > 0 && (
                    <span
                        aria-hidden
                        className="absolute z-10 top-2 right-2 min-w-[22px] h-[22px] px-1.5 rounded-full flex items-center justify-center bg-destructive border-2 border-background-deep text-white text-[11px] font-black"
                    >
                        {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                )}

                <div className="p-5">
                    {/* Top row */}
                    <div className="flex flex-row items-center gap-4">
                        <div
                            className="w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center overflow-hidden"
                            style={{ backgroundColor: avatarStyle.bg, border: `1px solid ${avatarStyle.border}` }}
                        >
                            {avatarUrl ? (
                                <PlayerAvatar name={name} src={avatarUrl} size="lg" className="w-full h-full rounded-2xl border-0" />
                            ) : (
                                <Users size={26} style={{ color: avatarStyle.icon }} />
                            )}
                        </div>

                        <div className="flex-1 min-w-0 pr-2">
                            <div className="flex flex-row items-center gap-1.5">
                                <h3 className="text-white font-black text-lg tracking-tight leading-tight line-clamp-2">{name}</h3>
                                {isVerified && (
                                    <span className="w-5 h-5 shrink-0 rounded-full bg-sky-500 flex items-center justify-center text-white">
                                        <CheckCircle2 size={13} />
                                    </span>
                                )}
                            </div>
                        </div>

                        {isJoined && (
                            <span
                                className="shrink-0 inline-flex flex-row items-center gap-1.5 rounded-full px-2.5 py-1"
                                style={{
                                    background: 'linear-gradient(to bottom, rgba(16, 185, 129, 0.20), rgba(16, 185, 129, 0.08))',
                                    border: '1px solid rgba(16, 185, 129, 0.32)',
                                }}
                            >
                                <CheckCircle2 size={11} className="text-emerald-400" />
                                <span className="text-[10px] font-black uppercase text-emerald-300 tracking-[1.4px]">Joined</span>
                            </span>
                        )}
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-white/5 my-4" />

                    {/* Bottom row */}
                    <div className="flex flex-row items-center justify-between gap-2">
                        <div className="flex flex-row items-center gap-2.5 flex-wrap min-w-0">
                            <span className="flex flex-row items-center px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/5">
                                <Users size={13} className="text-emerald-400 shrink-0" />
                                <span className="text-[11px] font-black text-slate-300 ml-1.5 whitespace-nowrap">
                                    {numberOfUsers} <span className="text-slate-500 font-bold">Fans</span>
                                </span>
                            </span>
                            <span className="flex flex-row items-center px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/5">
                                <Trophy size={13} className="text-indigo-300 shrink-0" />
                                <span className="text-[11px] font-black text-slate-300 ml-1.5 whitespace-nowrap">
                                    {numberOfTournaments} <span className="text-slate-500 font-bold">Tournaments</span>
                                </span>
                            </span>
                        </div>

                        <span className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center bg-white/[0.04] border border-white/[0.06] text-muted-foreground group-hover:bg-white/[0.08] transition-colors">
                            <ChevronRight size={14} />
                        </span>
                    </div>
                </div>
            </div>
        </button>
    );
});
