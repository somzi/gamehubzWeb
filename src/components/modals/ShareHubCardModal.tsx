import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { shareHub } from '../../lib/share';
import { getOptimizedCloudinaryUrl } from '../../lib/image';
import { loadShareImage } from '../../lib/posterCanvas';
import type { PosterDraw } from '../../lib/posterCanvas';
import {
    CONTENT_CENTER,
    STAT_RING_SIZE,
    ShareCardShell,
    drawEmblemRing,
    drawInitialEmblem,
    drawPillRow,
    drawSideStat,
    drawStandardPoster,
    drawStatRing,
    drawStatsRow,
    sideStatHeight,
} from './ShareCardShell';

/**
 * Web port of gamehubz-mobile/src/components/modals/ShareHubCardModal.tsx.
 *
 * Same premium poster style as the player card but in the hub's emerald accent: logo emblem,
 * name + verified badge, followers ring flanked by tournaments / access, and an owner pill.
 */

export interface HubCardStats {
    followers: number;
    tournaments: number;
}

interface ShareHubCardModalProps {
    visible: boolean;
    onClose: () => void;
    hubId: string;
    name: string;
    avatarUrl?: string | null;
    isVerified?: boolean;
    isPublic?: boolean;
    ownerName?: string | null;
    stats: HubCardStats;
}

type HubPosterData = Omit<ShareHubCardModalProps, 'visible' | 'onClose' | 'hubId'>;

const NAME_LINE_H = 34;
const BADGE_SIZE = 22;

function hubPoster(data: HubPosterData, avatar: HTMLImageElement | null): PosterDraw {
    const { name, isVerified, isPublic, ownerName, stats } = data;
    const initial = (name || 'H').trim().charAt(0).toUpperCase() || 'H';
    const ownerPill = ownerName
        ? {
            value: ownerName,
            label: i18n.t("common:app.hubOwner"),
            background: 'rgba(52,211,153,0.08)',
            border: 'rgba(52,211,153,0.22)',
            valueColor: '#34D399',
            labelColor: 'rgba(52,211,153,0.7)',
            valueSize: 16,
        }
        : null;

    return p =>
        drawStandardPoster(p, {
            glowA: '#34D399',
            glowB: '#10B981',
            hairlineColors: ['rgba(52,211,153,0.55)', 'rgba(148,163,184,0.14)', 'rgba(16,185,129,0.5)'],
            bannerColors: ['#065F46', '#059669', '#0F766E'],
            content: (pp, x, w, top) => {
                let y = top;

                y += drawEmblemRing(pp, CONTENT_CENTER, y, ['#34D399', '#2DD4ED'], (ep, ix, iy, size, radius) => {
                    if (avatar) {
                        ep.roundRect(ix, iy, size, size, radius, '#1A1D2E');
                        ep.imageCover(avatar, ix, iy, size, size, radius);
                    } else {
                        drawInitialEmblem(ep, initial, ix, iy, size, radius, ['#34D399', '#10B981'], '#052E22');
                    }
                });

                // Name + verified badge, centred as one row (mobile's gap: 8).
                y += 16;
                const badgeSpace = isVerified ? BADGE_SIZE + 8 : 0;
                const fitted = pp.fitText(name, w - 16 - badgeSpace, 28, 800, 0.55);
                const nameW = pp.width(fitted.text, fitted.size, 800);
                const rowStart = CONTENT_CENTER - (nameW + badgeSpace) / 2;
                pp.text(fitted.text, rowStart, y + NAME_LINE_H / 2, {
                    size: fitted.size,
                    weight: 800,
                    color: '#F8FAFC',
                });
                if (isVerified) {
                    const badgeCx = rowStart + nameW + 8 + BADGE_SIZE / 2;
                    const badgeCy = y + NAME_LINE_H / 2;
                    pp.circle(badgeCx, badgeCy, BADGE_SIZE / 2, '#0EA5E9');
                    pp.icon('check', badgeCx, badgeCy, 14, '#FFFFFF', 3);
                }
                y += NAME_LINE_H;

                // Tournaments | followers ring | access
                const tournamentsStat = {
                    icon: 'trophy' as const,
                    iconColor: 'rgba(251,191,36,0.8)',
                    value: stats.tournaments,
                    label: i18n.t("common:share.statTournaments"),
                    valueColor: '#FBBF24',
                };
                const accessStat = {
                    icon: (isPublic ? 'globe' : 'lock') as 'globe' | 'lock',
                    iconColor: 'rgba(52,211,153,0.75)',
                    value: i18n.t(isPublic ? 'hub:profile.public' : 'hub:profile.private'),
                    label: i18n.t("hub:profile.accessLabel"),
                    valueSize: 18,
                };
                y += 26;
                y += drawStatsRow(pp, x, w, y, [
                    { kind: 'flex', height: sideStatHeight(tournamentsStat), draw: (cp, cx, cw, ct) => drawSideStat(cp, tournamentsStat, cx, cw, ct) },
                    {
                        kind: 'fixed',
                        width: STAT_RING_SIZE,
                        marginX: 8,
                        height: STAT_RING_SIZE,
                        draw: (cp, cx, _cw, ct) => drawStatRing(cp, cx, ct, stats.followers.toLocaleString(), i18n.t('common:share.statMembers'), ['#34D399', '#2DD4ED']),
                    },
                    { kind: 'flex', height: sideStatHeight(accessStat), draw: (cp, cx, cw, ct) => drawSideStat(cp, accessStat, cx, cw, ct) },
                ]);

                if (ownerPill) {
                    y += 24;
                    y += drawPillRow(pp, x, w, y, [ownerPill]);
                }

                return y - top;
            },
        });
}

export function ShareHubCardModal({ visible, onClose, hubId, ...data }: ShareHubCardModalProps) {
    useTranslation();
    const { name, avatarUrl, isVerified, isPublic, ownerName, stats } = data;

    // No memoization: the shell reads this through a ref and only calls it when the modal opens,
    // so a fresh closure per render costs nothing and always sees the current props.
    const buildPoster = async () => {
        // The 100-unit emblem box is captured at 3×, so ask Cloudinary for ~300px.
        const url = avatarUrl ? getOptimizedCloudinaryUrl(avatarUrl, 300) : '';
        const avatar = url ? await loadShareImage(url) : null;
        return hubPoster({ name, avatarUrl, isVerified, isPublic, ownerName, stats }, avatar);
    };

    return (
        <ShareCardShell
            visible={visible}
            onClose={onClose}
            headerTitle={i18n.t("common:app.hubCard")}
            dialogTitle={i18n.t("common:app.hubDialogTitle", { name: name })}
            fileName={name || i18n.t("hub:profile.headerHub")}
            onShareLink={() => shareHub(hubId, name)}
            buildPoster={buildPoster}
        />
    );
}
