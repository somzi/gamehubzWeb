import { SocialType } from '../types/auth';

/**
 * Web port of gamehubz-mobile/src/lib/stream.ts.
 *
 * The id/handle extraction and the per-platform embed rules are unchanged. What differs is the
 * *shape* of an embed: mobile wraps everything in a react-native-webview (hence the `html` +
 * `baseUrl` variants and the injected hls.js bundle), while the web renders a real `<iframe>` or a
 * real `<video>` — so the source union is `iframe` / `hls` / `external` instead.
 *
 * Twitch is the other real difference. Its player validates `parent` against the embedding page's
 * host, which mobile could hard-code because a WebView's baseUrl is ours to choose. Here the parent
 * IS the page, so it's read off `window.location.hostname` — otherwise the player refuses to load
 * on localhost during development.
 */

export type EmbedSource =
    | { kind: 'iframe'; src: string }
    | { kind: 'hls'; src: string }
    | { kind: 'external'; url: string; reason?: string };

export interface PlatformMeta {
    name: string;
    color: string;
}

export function getPlatformMeta(platform: SocialType): PlatformMeta {
    switch (platform) {
        case SocialType.Twitch:
            return { name: 'Twitch', color: '#9146FF' };
        case SocialType.YouTube:
            return { name: 'YouTube', color: '#FF0000' };
        case SocialType.Kick:
            return { name: 'Kick', color: '#53FC18' };
        default:
            return { name: 'Stream', color: 'rgb(var(--primary))' };
    }
}

/** Twitch requires the embedding page's host; on the web that's simply where we are. */
const twitchParent = () =>
    typeof window !== 'undefined' && window.location.hostname
        ? window.location.hostname
        : 'codespheresolutions.dev';

const isHlsUrl = (url: string): boolean => /\.m3u8(\?|#|$)/i.test(url);

// ── id / handle extraction (verbatim from mobile) ─────────────────────────
const youTubeVideoId = (s: string): string | null =>
    s.match(/(?:v=|youtu\.be\/|\/embed\/|\/live\/|\/shorts\/)([A-Za-z0-9_-]{11})/)?.[1] ?? null;

const youTubeChannelId = (s: string): string | null =>
    s.match(/(UC[A-Za-z0-9_-]{20,})/)?.[1] ?? null;

const twitchVideoId = (s: string): string | null =>
    s.match(/videos?\/(\d+)/)?.[1] ?? null;

/** Strip url/@ to a bare channel token. */
export function cleanHandle(raw: string): string {
    let h = (raw || '').trim();
    if (/https?:\/\//i.test(h) || /twitch\.tv|kick\.com|youtube\.com|youtu\.be/i.test(h)) {
        h = h.replace(/^https?:\/\//i, '');
        const segments = h.split('/').filter(Boolean);
        // for youtube.com/@name/live the channel token is the @name segment
        const at = segments.find(s => s.startsWith('@'));
        h = at ?? segments[1] ?? segments[segments.length - 1] ?? h;
    }
    h = h.replace(/^@/, '');
    const q = h.indexOf('?');
    if (q >= 0) h = h.slice(0, q);
    return h.trim();
}

/** Live embed for an actively-streaming channel. */
export function getLiveEmbed(platform: SocialType, handle: string): EmbedSource {
    const h = cleanHandle(handle);

    switch (platform) {
        case SocialType.Twitch:
            return {
                kind: 'iframe',
                src: `https://player.twitch.tv/?channel=${encodeURIComponent(h)}&parent=${twitchParent()}&autoplay=true&muted=false`,
            };

        case SocialType.Kick:
            return { kind: 'iframe', src: `https://player.kick.com/${encodeURIComponent(h)}` };

        case SocialType.YouTube: {
            // YouTube live can only be iframed by channel id (UC..) — embed when we have one,
            // otherwise fall back to opening the channel's live page externally.
            const channelId = youTubeChannelId(handle);
            if (channelId) {
                return {
                    kind: 'iframe',
                    src: `https://www.youtube.com/embed/live_stream?channel=${channelId}&autoplay=1`,
                };
            }
            const url = /https?:\/\//i.test(handle) ? handle : `https://www.youtube.com/@${h}/live`;
            return { kind: 'external', url, reason: "YouTube live can't be embedded without a channel ID." };
        }

        default:
            return { kind: 'external', url: `https://${cleanHandle(handle)}` };
    }
}

/**
 * Identify the platform from the VOD url itself (so a pasted/sample link renders correctly even
 * if it doesn't match the stream's selected platform).
 */
function detectPlatformFromUrl(url: string): SocialType | null {
    if (/youtube\.com|youtu\.be/i.test(url)) return SocialType.YouTube;
    if (/twitch\.tv/i.test(url)) return SocialType.Twitch;
    if (/kick\.com/i.test(url)) return SocialType.Kick;
    return null;
}

/** Replay embed for a stored VOD link. The url's own platform wins over the passed hint. */
export function getVodEmbed(platformHint: SocialType, vodUrl: string): EmbedSource {
    // A raw HLS manifest (Kick VODs are stored as the master.m3u8) plays in a <video> element,
    // regardless of platform. StreamPlayer checks whether this browser can actually play HLS
    // natively and degrades to the external card when it can't (see its canPlayType guard) —
    // the mobile version instead injects hls.js into the WebView, which is not a dependency here.
    if (isHlsUrl(vodUrl)) {
        return { kind: 'hls', src: vodUrl };
    }

    const platform = detectPlatformFromUrl(vodUrl) ?? platformHint;

    switch (platform) {
        case SocialType.Twitch: {
            const id = twitchVideoId(vodUrl);
            if (!id) return { kind: 'external', url: vodUrl };
            return {
                kind: 'iframe',
                src: `https://player.twitch.tv/?video=${id}&parent=${twitchParent()}&autoplay=false`,
            };
        }

        case SocialType.YouTube: {
            const id = youTubeVideoId(vodUrl);
            if (!id) return { kind: 'external', url: vodUrl };
            return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
        }

        case SocialType.Kick:
            // Kick VODs are embedded only via their .m3u8 (handled above). A non-manifest Kick url
            // here is a legacy/watch-page link — Kick's player page can't be embedded, so open it
            // externally rather than render the "misconfigured" placeholder.
            return { kind: 'external', url: vodUrl };

        default:
            return { kind: 'external', url: vodUrl };
    }
}

/** True when this browser plays HLS manifests natively (Safari / iOS). */
export function canPlayHlsNatively(): boolean {
    if (typeof document === 'undefined') return false;
    const video = document.createElement('video');
    return !!video.canPlayType('application/vnd.apple.mpegurl');
}
