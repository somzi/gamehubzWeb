import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Copy-to-clipboard plus a short-lived `copied` flag for inline feedback. Ported from
 * gamehubz-mobile/src/hooks/useCopyToClipboard.ts (expo-clipboard → navigator.clipboard).
 *
 * Shared by the chat bubbles (match chat + DMs): both flash a <CopiedOverlay /> pill so the
 * confirmation stays inside the bubble.
 *
 * The reset timer is cleared on unmount — a bubble can leave the list mid-flash, and that would
 * otherwise set state on a torn-down component.
 */
export function useCopyToClipboard(resetDelay = 1200) {
    const [copied, setCopied] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    const copy = useCallback(
        (text: string): void => {
            void (async () => {
                try {
                    await writeClipboard(text);
                    setCopied(true);
                    if (timerRef.current) clearTimeout(timerRef.current);
                    timerRef.current = setTimeout(() => setCopied(false), resetDelay);
                } catch (err) {
                    console.warn('Copy failed', err);
                }
            })();
        },
        [resetDelay],
    );

    return { copied, copy };
}

/**
 * navigator.clipboard needs a secure context (https or localhost). A LAN dev build served over
 * plain http has none, so fall back to the old execCommand path there rather than failing silently.
 */
async function writeClipboard(text: string): Promise<void> {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return;
    }

    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
        if (!document.execCommand('copy')) throw new Error('execCommand copy failed');
    } finally {
        document.body.removeChild(area);
    }
}
