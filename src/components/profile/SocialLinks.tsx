import type { ReactNode } from 'react';
import { Facebook, Instagram, MessageCircle, Send, Twitch, Youtube } from 'lucide-react';
import { KickIcon } from '../icons/KickIcon';
import { cn } from '../../lib/utils';
import type { MappedSocialLink, SocialPlatform } from '../../lib/social';

interface SocialLinksProps {
    links: MappedSocialLink[];
    className?: string;
    variant?: 'icons' | 'inline';
}

const platformConfig: Record<SocialPlatform, { icon: ReactNode; color: string; bgColor: string; label: string }> = {
    discord: { icon: <MessageCircle size={20} />, color: 'text-[#5865F2]', bgColor: 'bg-[#5865F2]/20', label: 'Discord' },
    tiktok: { icon: <span className="text-base font-semibold">♪</span>, color: 'text-foreground', bgColor: 'bg-foreground/10', label: 'TikTok' },
    instagram: { icon: <Instagram size={20} />, color: 'text-[#E4405F]', bgColor: 'bg-[#E4405F]/20', label: 'Instagram' },
    twitter: { icon: <span className="text-lg font-semibold">𝕏</span>, color: 'text-foreground', bgColor: 'bg-foreground/10', label: 'X' },
    youtube: { icon: <Youtube size={20} />, color: 'text-[#FF0000]', bgColor: 'bg-[#FF0000]/20', label: 'YouTube' },
    facebook: { icon: <Facebook size={20} />, color: 'text-[#1877F2]', bgColor: 'bg-[#1877F2]/20', label: 'Facebook' },
    telegram: { icon: <Send size={18} />, color: 'text-[#0088cc]', bgColor: 'bg-[#0088cc]/20', label: 'Telegram' },
    twitch: { icon: <Twitch size={20} />, color: 'text-[#9146FF]', bgColor: 'bg-[#9146FF]/20', label: 'Twitch' },
    kick: { icon: <KickIcon size={20} />, color: 'text-[#53fc18]', bgColor: 'bg-[#53fc18]/20', label: 'Kick' },
};

/**
 * Web port of gamehubz-mobile/src/components/profile/SocialLinks.tsx.
 *
 * The mobile version opens links via Linking and falls back to a native share sheet for a
 * bare Discord username. On the web a real URL becomes an anchor (new tab, noopener); a
 * bare username has nothing to link to, so it renders as a non-interactive chip with the
 * username in its tooltip instead.
 */
export function SocialLinks({ links, className, variant = 'icons' }: SocialLinksProps) {
    if (!links || links.length === 0) return null;

    return (
        <div className={cn('flex flex-row flex-wrap gap-3', className)}>
            {links.map(link => {
                const config = platformConfig[link.platform];
                if (!config) return null;

                const hasUrl = !!link.url && link.url !== '#';
                const chipClass = cn(
                    variant === 'inline' ? 'inline-flex items-center gap-2 py-2 text-xs text-slate-400 hover:text-white' : 'flex items-center justify-center w-10 h-10 rounded-full border border-border/30',
                    variant === 'icons' && config.bgColor,
                    variant === 'icons' && config.color,
                    hasUrl && 'hover:opacity-80 transition-opacity',
                );
                const title = `${config.label}: ${link.username}`;

                return hasUrl ? (
                    <a
                        key={link.platform}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={title}
                        aria-label={title}
                        className={chipClass}
                    >
                        {config.icon}
                        {variant === 'inline' && <span>{config.label}</span>}
                    </a>
                ) : (
                    <span key={link.platform} title={title} aria-label={title} className={chipClass}>
                        {config.icon}
                        {variant === 'inline' && <span>{config.label}</span>}
                    </span>
                );
            })}
        </div>
    );
}
