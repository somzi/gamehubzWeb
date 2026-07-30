import { useEffect } from 'react';

export const APP_NAME = 'GameHubz';

/**
 * Sets `document.title` for the lifetime of the calling page.
 *
 * There is no react-helmet here on purpose: one `useEffect` writing one string does the whole
 * job, and a head-management dependency would earn its bundle cost only if this app needed
 * per-route <meta> tags — which it can't use anyway, since crawlers never run our JS (see the
 * "Social previews" note in README.md).
 *
 * Pass `undefined` while the name is still loading and the tab reads plain "GameHubz" until the
 * data lands; pass a static fallback (`tournament?.name ?? 'Tournament'`) to avoid the flicker.
 *
 * The cleanup resets to the bare app name so a page that forgets to call this shows something
 * generic rather than inheriting the previous page's title. Route changes don't flash: React
 * runs the outgoing cleanup and the incoming effect in the same commit.
 */
export function useDocumentTitle(title?: string | null) {
    useEffect(() => {
        document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
        return () => {
            document.title = APP_NAME;
        };
    }, [title]);
}
