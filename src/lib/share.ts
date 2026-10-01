import i18n from '../i18n';
/**
 * Web port of gamehubz-mobile/src/lib/share.ts.
 *
 * Mobile reaches for `react-native`'s `Share`, falls back to `expo-clipboard`, and announces the
 * result with a Toast (Android) or `Alert.alert` (iOS). The web equivalents are `navigator.share`,
 * `navigator.clipboard` and — because this app has no toast — a `StatusModal` raised by the caller.
 * So the functions here return *what happened* instead of showing UI themselves.
 *
 * The one deliberate contract change: `buildShareUrl` points at this app's own origin rather than
 * mobile's `SHARE_BASE_URL`. That host exists to render a public preview page for people who don't
 * have the mobile app; a web user already *is* on the web app, and `src/App.tsx` resolves all four
 * of the paths below (including `/user/:id`, which redirects to `/player/:id` exactly as the share
 * site's URL shape implies). This is the same decision TournamentDetailsPage and TeamDashboardPage
 * already shipped inline — those two now call in here instead of repeating it.
 */

/** Mobile's public share host. Kept for reference: nothing on the web builds links against it. */
export const SHARE_BASE_URL = 'https://share.codespheresolutions.dev';

type ShareTarget = 'tournament' | 'player' | 'hub' | 'team';

// The share site exposes player profiles as /user/..., while the in-app
// route (and the gamehubz:// deep link) is player/...
const WEB_PATHS: Record<ShareTarget, string> = {
    tournament: 'tournament',
    hub: 'hub',
    player: 'user',
    team: 'team',
};

export function buildShareUrl(target: ShareTarget, id: string) {
    return `${window.location.origin}/${WEB_PATHS[target]}/${id}`;
}

/**
 * What a share attempt actually did, so the caller can decide whether it is worth a modal:
 * `dismissed` is the user closing the share sheet, which is not an error.
 */
export type ShareResult = 'shared' | 'copied' | 'dismissed' | 'failed';

/** A closed share sheet rejects with AbortError — the one rejection that means "nothing to see here". */
export function isShareDismissal(error: unknown): boolean {
    return error instanceof DOMException && error.name === 'AbortError';
}

export async function copyShareLink(url: string): Promise<ShareResult> {
    try {
        await navigator.clipboard.writeText(url);
        return 'copied';
    } catch {
        return 'failed';
    }
}

interface ShareLinkOptions {
    title: string;
    description: string;
    url: string;
}

export async function shareLink({ title, description, url }: ShareLinkOptions): Promise<ShareResult> {
    if (navigator.share) {
        try {
            await navigator.share({ title, text: description, url });
            return 'shared';
        } catch (error) {
            if (isShareDismissal(error)) return 'dismissed';
            // Anything else (no user gesture, permissions policy, no target app) is worth
            // retrying as a clipboard copy rather than reporting a dead end.
        }
    }
    return copyShareLink(url);
}

export function shareTournament(id: string, name?: string) {
    return shareLink({
        title: name || 'Tournament',
        description: name ? i18n.t("common:shareLinks.joinTournament", { name: name }) : i18n.t("common:shareLinks.joinTournamentGeneric"),
        url: buildShareUrl('tournament', id),
    });
}

export function shareHub(id: string, name?: string) {
    return shareLink({
        title: name || 'Hub',
        description: name ? i18n.t("common:shareLinks.checkOutHub", { name: name }) : i18n.t("common:shareLinks.checkOutHubGeneric"),
        url: buildShareUrl('hub', id),
    });
}

export function shareUser(id: string, name?: string) {
    return shareLink({
        title: name || i18n.t("common:shareLinks.playerProfile"),
        description: name ? i18n.t("common:shareLinks.viewPlayer", { name: name }) : i18n.t("common:shareLinks.viewPlayerGeneric"),
        url: buildShareUrl('player', id),
    });
}

export function shareTeam(id: string, name?: string) {
    return shareLink({
        title: name || 'Team',
        description: name ? i18n.t("common:shareLinks.joinTeam", { name: name }) : i18n.t("common:shareLinks.joinTeamGeneric"),
        url: buildShareUrl('team', id),
    });
}
