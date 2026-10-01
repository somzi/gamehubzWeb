import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { shareUser } from '../../lib/share';
import { getOptimizedCloudinaryUrl } from '../../lib/image';
import { loadShareImage } from '../../lib/posterCanvas';
import type { Painter, PosterDraw } from '../../lib/posterCanvas';
import {
    CONTENT_CENTER,
    ShareCardShell,
    drawEmblemRing,
    drawInitialEmblem,
    drawPillRow,
    drawSideStat,
    drawStandardPoster,
    drawStatsRow,
    sideStatHeight,
} from './ShareCardShell';

/**
 * Web port of gamehubz-mobile/src/components/modals/SharePlayerCardModal.tsx.
 *
 * In-app version of the public share card (ShareController /user/{id} scoreboard page): same
 * banner + avatar + win-rate donut + W/D/L pills, painted onto a canvas so it can be handed to the
 * share sheet or saved as a PNG.
 */

export interface PlayerCardStats {
    matches: number;
    winRate: number; // 0-100
    wins: number;
    draws: number;
    losses: number;
    trophies: number;
}

interface SharePlayerCardModalProps {
    visible: boolean;
    onClose: () => void;
    playerId: string;
    name: string;
    avatarUrl?: string | null;
    stats: PlayerCardStats;
}

const DONUT_SIZE = 116;
const DONUT_RADIUS = 48;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

function drawWinRateDonut(p: Painter, x: number, top: number, rate: number) {
    const cx = x + DONUT_SIZE / 2;
    const cy = top + DONUT_SIZE / 2;

    p.ring(cx, cy, DONUT_RADIUS, 'rgba(148,163,184,0.14)', 10);
    // Skipped at 0%: a zero-length dash with a round cap would still paint a dot.
    if (rate > 0) {
        p.ring(
            cx,
            cy,
            DONUT_RADIUS,
            p.linear(x, top, x + DONUT_SIZE, top + DONUT_SIZE, ['#2DD4ED', '#3B82F6']),
            10,
            {
                dash: [(rate / 100) * DONUT_CIRCUMFERENCE, DONUT_CIRCUMFERENCE],
                round: true,
                rotate: -Math.PI / 2,
            },
        );
    }

    const blockTop = cy - (28 + 2 + 12) / 2;
    p.text(`${rate}%`, cx, blockTop + 14, { size: 26, weight: 800, color: '#F8FAFC', align: 'center' });
    p.text(i18n.t("common:app.winRate"), cx, blockTop + 36, {
        size: 9,
        weight: 700,
        color: '#64748B',
        align: 'center',
        tracking: 1.4,
    });
}

function playerPoster(
    name: string,
    stats: PlayerCardStats,
    avatar: HTMLImageElement | null,
): PosterDraw {
    const rate = Math.max(0, Math.min(100, Math.round(stats.winRate)));
    const initial = (name || 'G').trim().charAt(0).toUpperCase() || 'G';

    return p =>
        drawStandardPoster(p, {
            glowA: '#22D3EE',
            glowB: '#3B82F6',
            hairlineColors: ['rgba(45,212,237,0.55)', 'rgba(148,163,184,0.14)', 'rgba(59,130,246,0.5)'],
            bannerColors: ['#0E7490', '#2563EB', '#1E3A8A'],
            content: (pp, x, w, top) => {
                let y = top;

                y += drawEmblemRing(pp, CONTENT_CENTER, y, ['#2DD4ED', '#3B82F6'], (ep, ix, iy, size, radius) => {
                    if (avatar) {
                        ep.roundRect(ix, iy, size, size, radius, '#1A1D2E');
                        ep.imageCover(avatar, ix, iy, size, size, radius);
                    } else {
                        drawInitialEmblem(ep, initial, ix, iy, size, radius, ['#2DD4ED', '#3B82F6'], '#06121C');
                    }
                });

                y += 16;
                const fitted = pp.fitText(name, w, 30, 800, 0.55);
                pp.text(fitted.text, CONTENT_CENTER, y + 18, {
                    size: fitted.size,
                    weight: 800,
                    color: '#F8FAFC',
                    align: 'center',
                });
                y += 36;

                // Matches | win-rate donut | trophies
                const matchesStat = {
                    icon: 'gamepad2' as const,
                    iconColor: 'rgba(45,212,237,0.65)',
                    value: stats.matches,
                    label: i18n.t("common:share.statMatches"),
                };
                const trophiesStat = {
                    icon: 'trophy' as const,
                    iconColor: 'rgba(251,191,36,0.8)',
                    value: stats.trophies,
                    label: i18n.t("common:share.statTrophies"),
                    valueColor: '#FBBF24',
                };
                y += 26;
                y += drawStatsRow(pp, x, w, y, [
                    { kind: 'flex', height: sideStatHeight(matchesStat), draw: (cp, cx, cw, ct) => drawSideStat(cp, matchesStat, cx, cw, ct) },
                    { kind: 'fixed', width: DONUT_SIZE, marginX: 8, height: DONUT_SIZE, draw: (cp, cx, _cw, ct) => drawWinRateDonut(cp, cx, ct, rate) },
                    { kind: 'flex', height: sideStatHeight(trophiesStat), draw: (cp, cx, cw, ct) => drawSideStat(cp, trophiesStat, cx, cw, ct) },
                ]);

                y += 24;
                y += drawPillRow(pp, x, w, y, [
                    { value: stats.wins, label: i18n.t("common:share.statWins"), background: 'rgba(52,211,153,0.08)', border: 'rgba(52,211,153,0.22)', valueColor: '#34D399', labelColor: 'rgba(52,211,153,0.7)' },
                    { value: stats.draws, label: i18n.t("common:share.statDraws"), background: 'rgba(148,163,184,0.06)', border: 'rgba(148,163,184,0.18)', valueColor: '#94A3B8', labelColor: '#64748B' },
                    { value: stats.losses, label: i18n.t("common:share.statLosses"), background: 'rgba(248,113,113,0.07)', border: 'rgba(248,113,113,0.22)', valueColor: '#F87171', labelColor: 'rgba(248,113,113,0.7)' },
                ]);

                return y - top;
            },
        });
}

export function SharePlayerCardModal({ visible, onClose, playerId, name, avatarUrl, stats }: SharePlayerCardModalProps) {
    useTranslation();
    // No memoization: the shell reads this through a ref and only calls it when the modal opens,
    // so a fresh closure per render costs nothing and always sees the current props.
    const buildPoster = async () => {
        // The 100-unit emblem box is captured at 3×, so ask Cloudinary for ~300px.
        const url = avatarUrl ? getOptimizedCloudinaryUrl(avatarUrl, 300) : '';
        const avatar = url ? await loadShareImage(url) : null;
        return playerPoster(name, stats, avatar);
    };

    return (
        <ShareCardShell
            visible={visible}
            onClose={onClose}
            headerTitle={i18n.t("common:app.playerCard")}
            dialogTitle={i18n.t("common:app.playerDialogTitle", { name: name })}
            fileName={name || i18n.t("common:player")}
            onShareLink={() => shareUser(playerId, name)}
            buildPoster={buildPoster}
        />
    );
}
