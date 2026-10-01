import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useRef, useState } from 'react';
import { canPlayHlsNatively } from '../../lib/stream';

type Mode = 'probing' | 'hls' | 'native' | 'error';

/**
 * `<video>` that can play an HLS manifest anywhere, not just where the browser decodes HLS itself.
 *
 * **hls.js is preferred over native playback, deliberately.** The obvious order — "use native when
 * the browser claims it can" — does not work: `canPlayType('application/vnd.apple.mpegurl')`
 * returns the truthy `"maybe"` in Chromium, which cannot actually play HLS. Since `canPlayType`
 * can't tell a real implementation from a hopeful one, we go the other way: if Media Source
 * Extensions exist (`Hls.isSupported()`), hls.js drives playback. Native is the fallback for the
 * one case where MSE is missing but HLS works — iOS Safari.
 *
 * hls.js is `import()`ed rather than imported statically so its ~150 kB only downloads when someone
 * actually presses play on an HLS replay. A Twitch/YouTube/Kick *live* embed is an iframe and never
 * touches this path.
 */
export function HlsVideo({ src, className }: { src: string; className?: string }) {
    useTranslation();
    const videoRef = useRef<HTMLVideoElement>(null);
    const [mode, setMode] = useState<Mode>('probing');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let destroyed = false;
        // Typed loosely: the instance type lives inside the dynamically imported module, and naming
        // it here would pull hls.js into the static graph and defeat the lazy load.
        let hls: { destroy: () => void } | null = null;

        setMode('probing');
        setError(null);

        (async () => {
            let Hls: typeof import('hls.js').default;
            try {
                ({ default: Hls } = await import('hls.js'));
            } catch {
                // Chunk failed to load — fall back to whatever the browser can do on its own.
                if (destroyed) return;
                if (canPlayHlsNatively()) setMode('native');
                else {
                    setMode('error');
                    setError(i18n.t("web:copy.videoLoadFailed"));
                }
                return;
            }
            if (destroyed) return;

            if (!Hls.isSupported()) {
                // No MSE. Native HLS (iOS Safari) is the only remaining option.
                if (canPlayHlsNatively()) {
                    setMode('native');
                } else {
                    setMode('error');
                    setError(i18n.t("web:copy.videoUnsupported"));
                }
                return;
            }

            const video = videoRef.current;
            if (!video) return;

            const instance = new Hls({
                // A VOD replay is not latency-sensitive; a slightly bigger buffer rides out the
                // bandwidth dips that would otherwise stall playback mid-match.
                maxBufferLength: 30,
            });
            hls = instance;
            setMode('hls');
            instance.loadSource(src);
            instance.attachMedia(video);
            instance.on(Hls.Events.ERROR, (_evt, data) => {
                // Non-fatal errors are hls.js's normal recovery chatter — it retries on its own.
                if (!data.fatal) return;
                setMode('error');
                setError(i18n.t("web:copy.playbackFailed"));
            });
        })();

        return () => {
            destroyed = true;
            hls?.destroy();
        };
    }, [src]);

    if (mode === 'error') {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-black px-6">
                <p className="text-xs text-slate-400 text-center">{error}</p>
                <a
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] font-semibold uppercase tracking-widest text-primary hover:text-primary-bright transition-colors"
                >
                    {i18n.t("web:copy.openExternal")}{' '}</a>
            </div>
        );
    }

    return (
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <video
            ref={videoRef}
            // Only set src for native playback. Under hls.js the source comes from loadSource, and
            // an src here would make the browser try (and fail) to decode the manifest as well.
            src={mode === 'native' ? src : undefined}
            controls
            autoPlay
            playsInline
            className={className}
        />
    );
}
