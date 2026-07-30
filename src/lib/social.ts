/** Ported verbatim from gamehubz-mobile/src/lib/social.ts. */
export const getSocialUrl = (platform: string, username: string): string => {
    if (!username) return '#';

    // Clean username (remove @ if present)
    const cleanUsername = username.startsWith('@') ? username.substring(1) : username;

    switch (platform.toLowerCase()) {
        case 'instagram':
            return `https://instagram.com/${cleanUsername}`;
        case 'twitter':
        case 'x':
            return `https://x.com/${cleanUsername}`;
        case 'facebook':
            return `https://facebook.com/${cleanUsername}`;
        case 'tiktok':
            return `https://tiktok.com/@${cleanUsername}`;
        case 'youtube':
            // YouTube can have /c/, /user/, or /@ depending on the type, but /@ is most common now
            return `https://youtube.com/@${cleanUsername}`;
        case 'twitch':
            return `https://twitch.tv/${cleanUsername}`;
        case 'kick':
            return `https://kick.com/${cleanUsername}`;
        case 'discord': {
            // If it's already a full URL containing discord.gg, normalize it
            if (cleanUsername.includes('discord.gg/')) {
                const code = cleanUsername.split('discord.gg/').pop()?.split('/')[0];
                return code ? `https://discord.gg/${code}` : '#';
            }
            // If it looks like an invite code (short alphanumeric, no # or . or @)
            if (/^[a-zA-Z0-9_-]{2,20}$/.test(cleanUsername)) {
                return `https://discord.gg/${cleanUsername}`;
            }
            // Otherwise it's a username (e.g. john#1234) — no url, handle as copy
            return '#';
        }
        case 'telegram':
            return `https://t.me/${cleanUsername}`;
        default:
            return '#';
    }
};

export type SocialPlatform =
    | 'discord' | 'tiktok' | 'instagram' | 'twitter'
    | 'youtube' | 'facebook' | 'telegram' | 'twitch' | 'kick';

export type MappedSocialLink = { platform: SocialPlatform; username: string; url?: string };

/** SocialType enum value → the platform key `SocialLinks` renders. Unknown values are dropped. */
const SOCIAL_TYPE_TO_PLATFORM: Record<number, SocialPlatform> = {
    1: 'instagram',
    2: 'twitter',   // SocialType.X
    3: 'facebook',
    4: 'tiktok',
    5: 'youtube',
    6: 'discord',
    7: 'telegram',
    8: 'twitch',
    9: 'kick',
};

/**
 * Ported from the `mapSocialsToLinks` helper the mobile profile/hub screens each declare inline:
 * read `socialType` (older payloads: `type`), keep a real url if the row carries one, otherwise
 * build it from the username. Rows with an unrecognised type are dropped.
 */
export const mapSocialsToLinks = (
    socials: Array<{ socialType?: number; type?: number; username?: string; url?: string }> | null | undefined,
): MappedSocialLink[] => {
    if (!socials || socials.length === 0) return [];
    return socials.flatMap(s => {
        const type = s.socialType !== undefined ? s.socialType : s.type;
        const platform = type !== undefined ? SOCIAL_TYPE_TO_PLATFORM[type] : undefined;
        if (!platform) return [];
        const username = s.username ?? '';
        const url = s.url && s.url !== '#' ? s.url : getSocialUrl(platform, username);
        return [{ platform, username, url }];
    });
};

/**
 * Folds the OAuth-linked Discord into a profile's mapped social links: it becomes the Discord chip
 * (a real user id → a working discord.com/users profile link, which a manual username never yields)
 * and replaces any legacy manual Discord entry so the icon isn't shown twice. When there's no linked
 * id, the list passes through unchanged.
 */
export const withDiscordProfileLink = (
    mappedLinks: MappedSocialLink[],
    discordUserId?: string | null,
    discordUsername?: string | null,
): MappedSocialLink[] => {
    if (!discordUserId) return mappedLinks;
    return [
        ...mappedLinks.filter(l => l.platform !== 'discord'),
        { platform: 'discord', username: discordUsername || 'Discord', url: `https://discord.com/users/${discordUserId}` },
    ];
};
