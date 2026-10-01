import i18n from '../../i18n';
import { memo } from 'react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn, withAlpha } from '../../lib/utils';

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
        main: 'rgb(var(--primary))',
        light: 'rgb(var(--primary))',
        text: 'rgb(var(--primary-bright))',
        ring: 'rgba(11, 132, 87, 0.55)',
        bgFrom: 'rgba(11, 132, 87, 0.28)',
        bgTo: 'rgba(11, 132, 87, 0.10)',
        tint: 'rgba(11, 132, 87, 0.12)',
        glow: 'rgb(var(--primary))',
        get label() { return i18n.t("common:app.victory"); },
    },
    loss: {
        main: 'rgb(var(--destructive))',
        light: 'rgb(var(--destructive))',
        text: 'rgb(var(--destructive))',
        ring: 'rgba(212, 53, 53, 0.55)',
        bgFrom: 'rgba(212, 53, 53, 0.28)',
        bgTo: 'rgba(212, 53, 53, 0.10)',
        tint: 'rgba(212, 53, 53, 0.12)',
        glow: 'rgb(var(--destructive))',
        get label() { return i18n.t("common:app.defeat"); },
    },
    draw: {
        main: 'rgb(var(--info))',
        light: 'rgb(var(--info))',
        text: 'rgb(var(--info))',
        ring: 'rgba(74, 84, 214, 0.55)',
        bgFrom: 'rgba(74, 84, 214, 0.28)',
        bgTo: 'rgba(74, 84, 214, 0.10)',
        tint: 'rgba(74, 84, 214, 0.12)',
        glow: 'rgb(var(--info))',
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
                className="relative rounded-xl overflow-hidden"
                style={{ backgroundColor: 'rgb(var(--card))', boxShadow: `0 6px 16px ${withAlpha(theme.glow, 0.141)}` }}
            >
                {/* Status-tinted gradient (subtle, left-to-right) */}
                <span
                    aria-hidden
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(to right, ${theme.tint}, transparent 70%)` }}
                />

                {/* Soft hairline border */}
                <span aria-hidden className="absolute inset-0 rounded-xl border border-ink/[0.04] pointer-events-none" />

                {/* Left glowing accent */}
                <span
                    aria-hidden
                    className="absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-r-[3px]"
                    style={{ backgroundColor: theme.main, boxShadow: `0 0 8px ${withAlpha(theme.glow, 0.702)}` }}
                />

                <div className="relative p-4 pl-5">
                    {/* Header: Hub / Tournament / Date */}
                    <div className="flex flex-row justify-between items-start mb-4 gap-3">
                        <div className="flex-1 min-w-0">
                            {hubName && (
                                <div className="flex flex-row items-center gap-1.5 mb-0.5">
                                    <span aria-hidden className="w-1 h-1 rounded-full shrink-0" style={{ backgroundColor: theme.main }} />
                                    <span
                                        className="text-xs font-semibold truncate"
                                        style={{ color: theme.light }}
                                    >
                                        {hubName}
                                    </span>
                                </div>
                            )}
                            <p className="text-xs font-semibold text-ink-4 truncate">{tournamentName}</p>
                        </div>
                        <span className="text-xs font-bold text-ink-4 shrink-0">{date}</span>
                    </div>

                    {/* Versus row */}
                    <div className="flex flex-row items-center">
                        {/* User side */}
                        <div className="flex flex-col items-center w-[28%] min-w-0">
                            <div
                                className="rounded-xl p-0.5"
                                style={{ border: `1.5px solid ${theme.ring}`, boxShadow: `0 3px 10px ${withAlpha(theme.glow, 0.4)}` }}
                            >
                                <PlayerAvatar src={userAvatarUrl} name={userName} size="md" className="rounded-xl" />
                            </div>
                            <p className="text-[11px] font-semibold text-ink mt-2 text-center truncate w-full">{userName}</p>
                        </div>

                        {/* Score + Result pill */}
                        <div className="flex flex-col items-center flex-1 px-2 min-w-0">
                            {hasScore ? (
                                <span className="text-[26px] font-semibold text-ink tracking-[3px] leading-[30px]">
                                    {userScore} : {opponentScore}
                                </span>
                            ) : (
                                <span className="text-base font-semibold text-ink-5">VS</span>
                            )}

                            <span
                                className="rounded-lg mt-2 px-3 py-1"
                                style={{
                                    background: `linear-gradient(to bottom, ${theme.bgFrom}, ${theme.bgTo})`,
                                    border: `1px solid ${theme.ring}`,
                                    boxShadow: `0 2px 6px ${withAlpha(theme.glow, 0.302)}`,
                                }}
                            >
                                <span className="text-xs font-semibold" style={{ color: theme.text }}>
                                    {theme.label}
                                </span>
                            </span>
                        </div>

                        {/* Opponent side */}
                        <div className="flex flex-col items-center w-[28%] min-w-0">
                            <div className="rounded-xl p-0.5" style={{ border: '1.5px solid rgb(var(--ink) / 0.13)' }}>
                                <PlayerAvatar src={opponentAvatarUrl} name={opponentName} size="md" className="rounded-xl" />
                            </div>
                            <p className="text-[11px] font-bold text-ink-2 mt-2 text-center truncate w-full">{opponentName}</p>
                        </div>
                    </div>
                </div>
            </div>
        </Wrapper>
    );
});
