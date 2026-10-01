import i18n from '../../i18n';
import { memo } from 'react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';

interface MatchHistoryCardProps {
    tournamentName: string;
    hubName?: string;
    userName?: string;
    userAvatarUrl?: string;
    opponentName: string;
    opponentAvatarUrl?: string;
    result: 'win' | 'loss' | 'draw';
    date: string;
    userScore?: number;
    opponentScore?: number;
    onClick?: () => void;
    className?: string;
}

const RESULT_THEME = {
    win: {
        main: '#10B981',
        light: '#6EE7B7',
        text: '#A7F3D0',
        ring: 'rgba(16, 185, 129, 0.55)',
        bgFrom: 'rgba(16, 185, 129, 0.28)',
        bgTo: 'rgba(16, 185, 129, 0.10)',
        tint: 'rgba(16, 185, 129, 0.12)',
        glow: '#10B981',
        get label() { return i18n.t("common:app.victory"); },
    },
    loss: {
        main: '#EF4444',
        light: '#FCA5A5',
        text: '#FECACA',
        ring: 'rgba(239, 68, 68, 0.55)',
        bgFrom: 'rgba(239, 68, 68, 0.28)',
        bgTo: 'rgba(239, 68, 68, 0.10)',
        tint: 'rgba(239, 68, 68, 0.12)',
        glow: '#EF4444',
        get label() { return i18n.t("common:app.defeat"); },
    },
    draw: {
        main: '#6366F1',
        light: '#A5B4FC',
        text: '#C7D2FE',
        ring: 'rgba(99, 102, 241, 0.55)',
        bgFrom: 'rgba(99, 102, 241, 0.28)',
        bgTo: 'rgba(99, 102, 241, 0.10)',
        tint: 'rgba(99, 102, 241, 0.12)',
        glow: '#6366F1',
        get label() { return i18n.t("common:app.drawResult"); },
    },
} as const;

/** Web port of gamehubz-mobile/src/components/cards/MatchHistoryCard.tsx. */
export const MatchHistoryCard = memo(function MatchHistoryCard({
    tournamentName,
    hubName,
    userName = 'Me',
    userAvatarUrl,
    opponentName,
    opponentAvatarUrl,
    result,
    date,
    userScore,
    opponentScore,
    onClick,
    className,
}: MatchHistoryCardProps) {
    const theme = RESULT_THEME[result];
    const hasScore = userScore !== undefined && opponentScore !== undefined;

    const Wrapper = onClick ? 'button' : 'div';
    const wrapperProps = onClick
        ? { type: 'button' as const, onClick, className: cn('block w-full text-left hover:opacity-90 transition-opacity', className) }
        : { className: cn('block w-full', className) };

    return (
        <Wrapper {...wrapperProps}>
            <div
                className="relative rounded-[22px] overflow-hidden"
                style={{ backgroundColor: '#181B1F', boxShadow: `0 6px 16px ${theme.glow}24` }}
            >
                {/* Status-tinted gradient (subtle, left-to-right) */}
                <span
                    aria-hidden
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(to right, ${theme.tint}, transparent 70%)` }}
                />

                {/* Soft hairline border */}
                <span aria-hidden className="absolute inset-0 rounded-[22px] border border-white/[0.04] pointer-events-none" />

                {/* Left glowing accent */}
                <span
                    aria-hidden
                    className="absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-r-[3px]"
                    style={{ backgroundColor: theme.main, boxShadow: `0 0 8px ${theme.glow}B3` }}
                />

                <div className="relative p-4 pl-5">
                    {/* Header: Hub / Tournament / Date */}
                    <div className="flex flex-row justify-between items-start mb-4 gap-3">
                        <div className="flex-1 min-w-0">
                            {hubName && (
                                <div className="flex flex-row items-center gap-1.5 mb-0.5">
                                    <span aria-hidden className="w-1 h-1 rounded-full shrink-0" style={{ backgroundColor: theme.main }} />
                                    <span
                                        className="text-xs font-semibold uppercase tracking-[2px] truncate"
                                        style={{ color: theme.light }}
                                    >
                                        {hubName}
                                    </span>
                                </div>
                            )}
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider truncate">{tournamentName}</p>
                        </div>
                        <span className="text-xs font-bold text-slate-500 shrink-0">{date}</span>
                    </div>

                    {/* Versus row */}
                    <div className="flex flex-row items-center">
                        {/* User side */}
                        <div className="flex flex-col items-center w-[28%] min-w-0">
                            <div
                                className="rounded-2xl p-0.5"
                                style={{ border: `1.5px solid ${theme.ring}`, boxShadow: `0 3px 10px ${theme.glow}66` }}
                            >
                                <PlayerAvatar src={userAvatarUrl} name={userName} size="md" className="rounded-xl" />
                            </div>
                            <p className="text-[11px] font-semibold text-white mt-2 text-center truncate w-full">{userName}</p>
                        </div>

                        {/* Score + Result pill */}
                        <div className="flex flex-col items-center flex-1 px-2 min-w-0">
                            {hasScore ? (
                                <span className="text-[26px] font-semibold text-white tracking-[3px] leading-[30px]">
                                    {userScore} : {opponentScore}
                                </span>
                            ) : (
                                <span className="text-base font-semibold text-slate-600 uppercase tracking-widest">VS</span>
                            )}

                            <span
                                className="rounded-lg mt-2 px-3 py-1"
                                style={{
                                    background: `linear-gradient(to bottom, ${theme.bgFrom}, ${theme.bgTo})`,
                                    border: `1px solid ${theme.ring}`,
                                    boxShadow: `0 2px 6px ${theme.glow}4D`,
                                }}
                            >
                                <span className="text-xs font-semibold uppercase tracking-[1.4px]" style={{ color: theme.text }}>
                                    {theme.label}
                                </span>
                            </span>
                        </div>

                        {/* Opponent side */}
                        <div className="flex flex-col items-center w-[28%] min-w-0">
                            <div className="rounded-2xl p-0.5" style={{ border: '1.5px solid rgba(255, 255, 255, 0.10)' }}>
                                <PlayerAvatar src={opponentAvatarUrl} name={opponentName} size="md" className="rounded-xl" />
                            </div>
                            <p className="text-[11px] font-bold text-slate-300 mt-2 text-center truncate w-full">{opponentName}</p>
                        </div>
                    </div>
                </div>
            </div>
        </Wrapper>
    );
});
