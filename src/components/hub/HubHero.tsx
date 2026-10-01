import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { Check, CircleCheck, CirclePlus, Clock, Loader2, LockOpen } from 'lucide-react';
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
}

/**
 * The "Unified Hub Hero" block of gamehubz-mobile/src/screens/HubProfileScreen.tsx: accent bar,
 * avatar, name + verified tick, socials, and the one follow / request-to-join / pending button
 * whose four states are copied literally from the mobile ternaries.
 *
 * Web re-flow: mobile stacks avatar-row → socials → button. From `md` up the three sit on one
 * row, so a 1440px page doesn't show a near-empty 200px-tall card.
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
            return { label: i18n.t("hub:profile.following"), icon: <CircleCheck size={17} />, wrap: 'bg-white/5 border border-white/10', text: 'text-slate-400' };
        }
        if (hasPendingRequest) {
            return { label: i18n.t("hub:profile.requestPending"), icon: <Clock size={17} />, wrap: 'bg-amber-500/15 border border-amber-500/30', text: 'text-amber-400' };
        }
        if (isPublic) {
            return { label: i18n.t("hub:profile.followHub"), icon: <CirclePlus size={17} />, wrap: 'bg-primary', text: 'text-white' };
        }
        return { label: i18n.t("hub:profile.requestToJoin"), icon: <LockOpen size={17} />, wrap: 'bg-amber-500', text: 'text-white' };
    })();

    return (
        <div className="bg-card rounded-2xl border border-white/5 overflow-hidden">
            {/* Accent bar */}
            <div className="h-1.5 bg-primary" />

            <div className="p-5 flex flex-col md:flex-row md:items-center md:gap-6">
                <div className="flex flex-row items-center min-w-0">
                    <div className="mr-4 shrink-0">
                        <div className="p-[3px] rounded-[22px] border-2 border-primary">
                            <PlayerAvatar name={name} src={avatarUrl} size="lg" className="border-0 rounded-[18px]" />
                        </div>
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex flex-row items-center gap-2">
                            <h2 className="text-2xl font-semibold text-white leading-tight line-clamp-2 min-w-0">{name}</h2>
                            {isVerified && (
                                <span className="w-6 h-6 shrink-0 rounded-full bg-sky-500 flex items-center justify-center text-white">
                                    <Check size={16} />
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {links.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-white/5 flex justify-center md:mt-0 md:pt-0 md:border-t-0 md:border-l md:border-white/5 md:pl-6 md:flex-1">
                        <SocialLinks links={links} className="justify-center" />
                    </div>
                )}

                {!isOwner && (
                    <button
                        type="button"
                        onClick={onFollowToggle}
                        disabled={isBusy}
                        className={cn(
                            'mt-3 w-full py-3.5 px-6 rounded-2xl flex flex-row items-center justify-center gap-2 transition-opacity',
                            'md:mt-0 md:w-auto md:shrink-0',
                            isBusy ? 'opacity-80' : 'hover:opacity-90',
                            button.wrap,
                        )}
                    >
                        <span className={button.text}>
                            {isBusy ? <Loader2 size={17} className="animate-spin" /> : button.icon}
                        </span>
                        <span className={cn('font-semibold text-sm tracking-wide', button.text)}>{button.label}</span>
                    </button>
                )}
            </div>
        </div>
    );
}
