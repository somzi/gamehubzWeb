import { memo } from 'react';
import { Clock, Trophy } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';

interface FeedCardProps {
    hubName: string;
    hubAvatar?: string;
    message: string;
    tournamentName?: string;
    timestamp: string;
    onClick?: () => void;
    className?: string;
    variant?: 'default' | 'compact';
}



/**
 * Web port of gamehubz-mobile/src/components/cards/FeedCard.tsx. Memoized so refreshing an
 * adjacent card (or an unrelated setState in the parent screen) doesn't re-render every
 * visible feed item — callers should keep onClick stable.
 */
export const FeedCard = memo(function FeedCard({
    hubName,
    hubAvatar,
    message,
    tournamentName,
    timestamp,
    onClick,
    className,
    variant = 'default',
}: FeedCardProps) {
    // The whole card is clickable when it links somewhere; otherwise it's a plain div so
    // screen readers and keyboard users don't get a control that does nothing.
    const Wrapper = onClick ? 'button' : 'div';
    const wrapperProps = onClick
        ? { type: 'button' as const, onClick, className: 'block w-full text-left transition-transform active:scale-[0.99]' }
        : { className: 'block w-full' };

    if (variant === 'compact') {
        return (
            <Wrapper {...wrapperProps}>
                <div className={cn('w-[260px] bg-card rounded-xl p-5', className)}>
                    <div className="flex flex-row items-center gap-3 mb-4">
                        <PlayerAvatar src={hubAvatar} name={hubName} size="md" className="rounded-xl" />
                        <div className="flex-1 min-w-0">
                            <p className="font-bold text-ink text-sm truncate">{hubName}</p>
                            <p className="text-xs text-ink-5">{timestamp}</p>
                        </div>
                    </div>

                    <p className="text-sm text-ink-2 leading-tight mb-4 h-[40px] line-clamp-2">{message}</p>

                    {tournamentName && (
                        <span className="inline-flex flex-row items-center gap-1.5 bg-emerald-500/[0.08] px-2 py-1 rounded-lg">
                            <Trophy size={10} className="text-primary" />
                            <span className="text-xs font-semibold text-primary ">{tournamentName}</span>
                        </span>
                    )}
                </div>
            </Wrapper>
        );
    }

    return (
        <Wrapper {...wrapperProps}>
            <div
                className={cn('web-panel overflow-hidden hover:border-ink/15 transition-colors', className)}
                style={{
                    backgroundColor: 'rgb(var(--card))',
                    boxShadow: 'none',
                }}
            >
                {/* Subtle purple-tinted gradient */}
                <span
                    aria-hidden
                    className="absolute inset-0"
                    style={{ background: 'transparent' }}
                />

                {/* Soft hairline border */}
                <span aria-hidden className="absolute inset-0 rounded-xl border border-ink/[0.04] pointer-events-none" />

                {/* Left accent line (glowing) */}
                <span
                    aria-hidden
                    className="absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-r-[3px]"
                    style={{ backgroundColor: 'transparent' }}
                />

                <div className="relative p-4 pl-5">
                    <div className="flex flex-row items-start gap-3.5">
                        <div
                            className="rounded-xl p-0.5 shrink-0"
                            style={{ border: '1px solid rgb(var(--ink) / 0.104)' }}
                        >
                            <PlayerAvatar src={hubAvatar} name={hubName} size="md" className="rounded-xl" />
                        </div>

                        <div className="flex-1 min-w-0">
                            {/* Hub name gets the full row so it stops fighting the timestamp for width. */}
                            <p className="font-semibold text-ink text-[14px] tracking-tight truncate">{hubName}</p>
                            {/* Timestamp lives on its own line as a quiet subtitle. */}
                            <div className="flex flex-row items-center gap-1 mt-0.5 mb-1.5 text-ink-4">
                                <Clock size={10} />
                                <span className="text-[11px] font-normal">{timestamp}</span>
                            </div>
                            <p className="text-[13px] text-ink-2 leading-[18px] line-clamp-2">{message}</p>
                            {tournamentName && (
                                <span
                                    className="inline-flex flex-row items-center gap-1.5 mt-2.5 px-2.5 py-1 rounded-lg max-w-full"
                                    style={{
                                        backgroundColor: 'rgba(11, 132, 87, 0.12)',
                                        border: '1px solid rgba(11, 132, 87, 0.28)',
                                    }}
                                >
                                    <Trophy size={10} className="text-primary shrink-0" />
                                    <span className="text-xs font-semibold text-primary  truncate">
                                        {tournamentName}
                                    </span>
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </Wrapper>
    );
});
