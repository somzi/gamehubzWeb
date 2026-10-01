import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import type { ReactNode } from 'react';
import { BadgeCheck, CircleCheck, CirclePlus, Clock, Loader2, LockOpen } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { SocialLinks } from '../profile/SocialLinks';
import { mapSocialsToLinks } from '../../lib/social';
import { cn } from '../../lib/utils';
import type { HubSocialItem } from '../../types/hub';

interface HubHeroProps {
    name: string;
    avatarUrl?: string;
    isVerified: boolean;
    socials: HubSocialItem[];
    /** Owners get no follow control at all, exactly as on mobile. */
    isOwner: boolean;
    isFollowing: boolean;
    hasPendingRequest: boolean;
    isPublic: boolean;
    isBusy: boolean;
    onFollowToggle: () => void;
    /** Headline figures under the name (members, tournaments, founded). */
    facts?: { label: string; value: ReactNode }[];
}

/**
 * The "Unified Hub Hero" block of gamehubz-mobile/src/screens/HubProfileScreen.tsx: accent bar,
 * avatar, name + verified tick, socials, and the one follow / request-to-join / pending button
 * whose four states are copied literally from the mobile ternaries.
 *
 * Web re-flow: no card. The hub's name is the page heading beside its crest, socials sit under the
 * name, the follow control aligns right, and the hub's size reads as a row of scoreboard figures.
 */
export function HubHero({
    name,
    avatarUrl,
    isVerified,
    socials,
    isOwner,
    isFollowing,
    hasPendingRequest,
    isPublic,
    isBusy,
    onFollowToggle,
    facts,
}: HubHeroProps) {
    useTranslation();
    const links = mapSocialsToLinks(
        socials.map(s => ({
            socialType: s.socialType ?? s.SocialType,
            type: s.type,
            username: s.username ?? s.Username,
            url: s.url ?? s.Url,
        })),
    );

    // Four mutually exclusive states, in the mobile screen's own precedence order.
    const button = (() => {
        if (isFollowing) {
            return { label: i18n.t("hub:profile.following"), icon: <CircleCheck size={16} />, className: 'border border-ink/15 bg-card text-ink-2 hover:border-ink/25 hover:bg-card-elevated' };
        }
        if (hasPendingRequest) {
            return { label: i18n.t("hub:profile.requestPending"), icon: <Clock size={16} />, className: 'border border-warning/30 bg-warning/[0.08] text-warning' };
        }
        if (isPublic) {
            return { label: i18n.t("hub:profile.followHub"), icon: <CirclePlus size={16} />, className: 'bg-primary text-primary-foreground hover:bg-primary-bright' };
        }
        return { label: i18n.t("hub:profile.requestToJoin"), icon: <LockOpen size={16} />, className: 'bg-warning text-white hover:opacity-90' };
    })();

    return (
        <header className="pb-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div className="flex min-w-0 items-center gap-5">
                    <PlayerAvatar name={name} src={avatarUrl} size="xl" className="rounded-xl" />
                    <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                            <h1 className="min-w-0 break-words font-display text-[40px] font-bold leading-[0.95] text-ink sm:text-[56px]">{name}</h1>
                            {isVerified && <BadgeCheck size={26} className="shrink-0 text-info" />}
                        </div>
                        {links.length > 0 && <SocialLinks links={links} className="mt-3" />}
                    </div>
                </div>

                {!isOwner && (
                    <button
                        type="button"
                        onClick={onFollowToggle}
                        disabled={isBusy}
                        className={cn('inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors disabled:opacity-70', button.className)}
                    >
                        {isBusy ? <Loader2 size={16} className="animate-spin" /> : button.icon}
                        {button.label}
                    </button>
                )}
            </div>

            {facts && facts.length > 0 && (
                <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-5">
                    {facts.map(fact => <div key={fact.label} className="min-w-0">
                        <dt className="text-[13px] text-ink-4">{fact.label}</dt>
                        <dd className="stat-figure mt-1.5 text-[30px] text-ink">{fact.value}</dd>
                    </div>)}
                </dl>
            )}
        </header>
    );
}
