import { Gamepad2, Globe } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { SocialLinks } from './SocialLinks';
import type { MappedSocialLink } from '../../lib/social';
import { getRegionName } from '../../lib/countries';

interface ProfileIdentityCardProps {
    username: string;
    nickName: string;
    avatarUrl?: string | null;
    region?: number | null;
    countryName?: string | null;
    countryFlag?: string | null;
    socialLinks: MappedSocialLink[];
}

/**
 * Avatar + name + nickname + country/region + social row.
 *
 * gamehubz-mobile repeats this block verbatim in ProfileScreen.tsx and PlayerProfileScreen.tsx;
 * here it is one component both pages render. The region label comes from the shared
 * `getRegionName` rather than a third inline copy of the same switch.
 */
export function ProfileIdentityCard({
    username,
    nickName,
    avatarUrl,
    region,
    countryName,
    countryFlag,
    socialLinks,
}: ProfileIdentityCardProps) {
    return (
        // Phone: the ported card — avatar/details row, then socials on their own line under a
        // divider. Desktop: the same pieces become one wide banner above the tabs, socials moved
        // up onto the end of the row. Nothing is scaled up; the width is used by moving a block,
        // not by stretching one, which is what kept the phone version compact in the first place.
        <div className="bg-card rounded-3xl p-4 sm:p-5 lg:flex lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <div className="flex flex-row items-center gap-3.5 min-w-0">
                {/* Avatar with glow border */}
                <div
                    className="rounded-full p-[3px] shrink-0"
                    style={{
                        border: '2.5px solid rgba(16,185,129,0.5)',
                        boxShadow: '0 0 10px rgba(16, 185, 129, 0.35)',
                    }}
                >
                    <PlayerAvatar src={avatarUrl} name={username} size="xl" className="border-0" />
                </div>

                <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-black text-white tracking-tight truncate">{username}</h2>
                    <div className="mt-1.5">
                        <span className="inline-flex flex-row items-center bg-emerald-500/10 px-2.5 py-1 rounded-lg max-w-full">
                            <Gamepad2 size={12} className="text-primary shrink-0" />
                            <span className="text-primary font-bold text-xs ml-1.5 truncate">{nickName}</span>
                        </span>
                    </div>
                    {countryName ? (
                        <div className="mt-2">
                            <div className="flex flex-row items-center mb-1">
                                <span className="w-[18px] text-center text-[13px]">{countryFlag ?? '🌐'}</span>
                                <span className="text-slate-200 font-black text-[11px] ml-1.5 uppercase tracking-[2px] truncate">
                                    {countryName}
                                </span>
                            </div>
                            <div className="flex flex-row items-center">
                                <span className="w-[18px] flex justify-center text-muted-foreground">
                                    <Globe size={11} />
                                </span>
                                <span className="text-slate-400 font-bold text-[10px] ml-1.5 uppercase tracking-[2px]">
                                    {getRegionName(region)}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-row items-center mt-1.5 text-slate-500">
                            <Globe size={11} />
                            <span className="font-bold text-[10px] ml-1.5 uppercase tracking-widest">
                                {getRegionName(region)}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {socialLinks.length > 0 && (
                <div className="mt-4 pt-3 border-t border-white/[0.04] lg:mt-0 lg:pt-0 lg:border-0 lg:shrink-0">
                    <SocialLinks links={socialLinks} className="justify-center" />
                </div>
            )}
        </div>
    );
}
