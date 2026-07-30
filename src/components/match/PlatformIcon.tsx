import { Twitch, Video, Youtube } from 'lucide-react';
import { SocialType } from '../../types/auth';
import { getPlatformMeta } from '../../lib/stream';

interface PlatformIconProps {
    platform: SocialType;
    size?: number;
    color?: string;
}

/**
 * Kick's wordmark "K" glyph, ported from gamehubz-mobile/src/components/icons/KickIcon.tsx.
 * lucide has no Kick mark, so we draw it; tintable via `color`.
 */
function KickIcon({ size = 20, color = '#53FC18' }: { size?: number; color?: string }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden focusable="false">
            <path d="M5 3 H9 V10.5 L16.5 3 H22 L13 12 L22 21 H16.5 L9 13.5 V21 H5 Z" fill={color} />
        </svg>
    );
}

/**
 * Web port of gamehubz-mobile/src/components/match/PlatformIcon.tsx. Twitch and YouTube have real
 * brand marks in lucide; Kick is the drawn glyph above.
 */
export function PlatformIcon({ platform, size = 20, color }: PlatformIconProps) {
    const meta = getPlatformMeta(platform);
    const tint = color ?? meta.color;

    if (platform === SocialType.Kick) return <KickIcon size={size} color={tint} />;
    if (platform === SocialType.Twitch) return <Twitch size={size} color={tint} />;
    if (platform === SocialType.YouTube) return <Youtube size={size} color={tint} />;
    return <Video size={size} color={tint} />;
}
