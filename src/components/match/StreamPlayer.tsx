import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { getPlatformMeta } from '../../lib/stream';
import type { EmbedSource } from '../../lib/stream';
import { HlsVideo } from './HlsVideo';
import { withAlpha } from '../../lib/utils';
import { SocialType } from '../../types/auth';

interface StreamPlayerProps {
    source: EmbedSource;
    /** Shown on the play poster and on the "open externally" fallback card. */
    title?: string;
    /** Optional context for the play poster (platform badge + LIVE pill). */
    platform?: SocialType;
    live?: boolean;
    /**
     * Controlled mode (optional). When provided, the parent manages play state so multiple
     * StreamPlayers can coordinate — used by MatchStreamPanel to ensure only one card plays at a
     * time, avoiding double audio / wasted bandwidth.
     */
    isPlaying?: boolean;
    onPlayClick?: () => void;
}

/**
 * Web port of gamehubz-mobile/src/components/match/StreamPlayer.tsx.
 *
 * The RN WebView becomes an `<iframe>` (Twitch / YouTube / Kick players) or a `<video>` (raw HLS
 * manifests). The mesh-gradient play poster is the same two-radial idea, expressed as CSS
 * radial-gradients instead of react-native-svg.
 */
export function StreamPlayer({ source, title = i18n.t("match:player.openStream"), platform, live, isPlaying, onPlayClick }: StreamPlayerProps) {
    useTranslation();
    // Uncontrolled fallback: internal "started" state when the parent doesn't pass isPlaying.
    const [internalStarted, setInternalStarted] = useState(false);
    const controlled = isPlaying !== undefined;
    const started = controlled ? isPlaying! : internalStarted;
    const handlePlay = controlled
        ? (onPlayClick ?? (() => { }))
        : () => setInternalStarted(true);

    // HLS plays everywhere: natively on Safari, via hls.js elsewhere (see HlsVideo). No
    // browser-capability fork is needed here any more.
    const effectiveSource: EmbedSource = source;

    if (effectiveSource.kind === 'external') {
        return (
            <div className="rounded-2xl border border-white/[0.06] bg-card p-5 flex flex-col items-center">
                <span className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-3 text-primary">
                    <ExternalLink size={22} />
                </span>
                <p className="text-sm font-bold text-white text-center">{i18n.t("match:player.cantPlayInApp")}</p>
                {!!effectiveSource.reason && (
                    <p className="text-xs text-slate-500 text-center mt-1">{effectiveSource.reason}</p>
                )}
                <a
                    href={effectiveSource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 bg-primary rounded-2xl py-3 px-6 flex flex-row items-center gap-2 hover:opacity-90 transition-opacity"
                >
                    <Play size={16} className="text-primary-foreground" />
                    <span className="text-xs font-semibold text-primary-foreground uppercase tracking-widest">{title}</span>
                </a>
            </div>
        );
    }

    if (!started) {
        const meta = platform !== undefined ? getPlatformMeta(platform) : null;
        const accent = meta?.color ?? '#10B981';

        return (
            <button
                type="button"
                onClick={handlePlay}
                aria-label={title}
                className="relative w-full rounded-2xl overflow-hidden flex items-center justify-center hover:opacity-95 transition-opacity"
                style={{
                    aspectRatio: '16 / 9',
                    backgroundColor: '#0A0F1C',
                    // Mesh gradient — two soft radials anchored to opposite corners. Reads as an
                    // organic glow rather than a flat colour band.
                    backgroundImage: [
                        `radial-gradient(85% 85% at 18% 22%, ${withAlpha(accent, 0.22)} 0%, ${withAlpha(accent, 0.04)} 55%, ${withAlpha(accent, 0)} 100%)`,
                        `radial-gradient(60% 60% at 100% 100%, ${withAlpha(accent, 0.10)} 0%, ${withAlpha(accent, 0)} 100%)`,
                    ].join(', '),
                }}
            >
                {/* 1px inner top-highlight — the embossed "lens cap" trick */}
                <span aria-hidden className="absolute top-0 left-0 right-0 h-px bg-white/[0.06]" />

                {/* Refined white play button — drop shadow makes it float above the gradient */}
                <span
                    className="relative flex items-center justify-center text-[#101214]"
                    style={{
                        width: 56,
                        height: 56,
                        borderRadius: 28,
                        backgroundColor: '#FFFFFF',
                        border: '1px solid rgba(255,255,255,0.4)',
                        boxShadow: '0 8px 22px rgba(0,0,0,0.5)',
                    }}
                >
                    {/* marginLeft nudges the triangle to look optically centered */}
                    <Play size={22} fill="currentColor" style={{ marginLeft: 3 }} />
                </span>

                {/* LIVE pill in the top-right — small, out of the way of the play button */}
                {live && (
                    <span className="absolute top-3 right-3 flex flex-row items-center gap-1 bg-red-500/20 border border-red-500/40 px-2 py-1 rounded-md">
                        <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-red-500" />
                        <span className="text-[9px] font-semibold text-red-300 uppercase tracking-widest">{i18n.t("match:status.live")}</span>
                    </span>
                )}
            </button>
        );
    }

    return (
        <div
            className="rounded-2xl overflow-hidden border border-white/[0.06]"
            style={{ aspectRatio: '16 / 9', backgroundColor: '#000' }}
        >
            {effectiveSource.kind === 'hls' ? (
                <HlsVideo src={effectiveSource.src} className="w-full h-full bg-black" />
            ) : (
                <iframe
                    src={effectiveSource.src}
                    title={title}
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                />
            )}
        </div>
    );
}
