import { Gamepad2 } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Whether a nickname line should be printed. A nickname is shown whenever the player has one —
 * including when it matches the username. It is the name opponents actually recognise in-game, so
 * its absence reads as "this player has no in-game name", which is a different (and wrong) message
 * from "their two names happen to be the same".
 * Exported so a caller can reserve the same vertical space on the opposite side of a pairing.
 */
export function hasNickname(nickname?: string | null): boolean {
    return !!nickname?.trim();
}

interface PlayerIdentityProps {
    /** Account username — the always-visible primary line. */
    username?: string | null;
    /** In-game nickname. Rendered on its own gamepad line whenever the player has one. */
    nickname?: string | null;
    /** Which side of the pairing this is — only tints the gamepad icon, matching the home card. */
    tone?: 'home' | 'away';
    /** Keep the nickname line's height even without a nickname, so both sides of a pairing stay
     *  the same height when only one player has one. */
    reserveNicknameSpace?: boolean;
    className?: string;
}

/**
 * The two names a player carries — account username and in-game nickname — shown as separate,
 * labelled lines so nobody has to guess which one they are looking at. Web port of
 * gamehubz-mobile/src/components/match/PlayerIdentity.tsx.
 */
export function PlayerIdentity({
    username,
    nickname,
    tone = 'home',
    reserveNicknameSpace = false,
    className,
}: PlayerIdentityProps) {
    const name = username?.trim() || '';
    const nick = nickname?.trim() || '';
    const showNickname = hasNickname(nick);

    return (
        <span className={cn('flex flex-col items-center w-full min-w-0', className)}>
            <span className="block max-w-full text-xs font-bold text-slate-300 text-center px-1 truncate">{name}</span>
            {showNickname ? (
                <span className="flex flex-row items-center justify-center gap-1 mt-1 px-1 max-w-full">
                    <Gamepad2 size={12} className={cn('shrink-0', tone === 'away' ? 'text-info' : 'text-primary')} />
                    <span className="text-[11px] font-semibold text-slate-500 truncate">{nick}</span>
                </span>
            ) : reserveNicknameSpace ? (
                <span aria-hidden className="block mt-1 px-1 text-[11px] font-semibold opacity-0">&nbsp;</span>
            ) : null}
        </span>
    );
}
