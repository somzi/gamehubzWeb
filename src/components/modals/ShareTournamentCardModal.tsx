import { shareTournament } from '../../lib/share';
import { getCurrencyLabel } from '../../lib/utils';
import { getTournamentRegionShort } from '../../types/tournament';
import type { Painter, PosterDraw } from '../../lib/posterCanvas';
import {
    CONTENT_CENTER,
    ShareCardShell,
    drawEmblemRing,
    drawPillRow,
    drawSideStat,
    drawStandardPoster,
    drawStatsRow,
    sideStatHeight,
} from './ShareCardShell';
import type { SideStatSpec, StatPillSpec } from './ShareCardShell';

/**
 * Web port of gamehubz-mobile/src/components/modals/ShareTournamentCardModal.tsx.
 *
 * The player-card poster style in a violet/gold "champion" theme: trophy emblem, name + status
 * chip, prize (or participants) ring, and mode / date pills. Prize takes the center ring when
 * there is one.
 *
 * One deviation from mobile: the short region codes come from `getTournamentRegionShort` in
 * types/tournament.ts instead of the mobile card's local `REGION_SHORT` map. The two produce
 * identical strings, and the rest of this app already uses the shared helper.
 */

interface ShareTournamentCardModalProps {
    visible: boolean;
    onClose: () => void;
    tournamentId: string;
    name: string;
    /** TournamentStatus: 0 Open, 1 Upcoming, 2 Reg. Closed, 3 Live, 4 Completed */
    status: number;
    isTeam: boolean;
    /** Registered players — or teams when isTeam. */
    participants: number;
    teamSize?: number | null;
    /** Raw prize amount as the API returns it; null/undefined when there is no prize. */
    prize?: string | number | null;
    prizeCurrency?: number | string | null;
    format?: number | null;
    startDate?: string | null;
    region?: number | null;
    countries?: string[] | null;
    countryFlags?: string[] | null;
    hubName?: string | null;
}

type TournamentPosterData = Omit<ShareTournamentCardModalProps, 'visible' | 'onClose' | 'tournamentId'>;

const STATUS_META: Record<number, { label: string; color: string; bg: string; border: string }> = {
    0: { label: 'OPEN', color: '#818CF8', bg: 'rgba(99,102,241,0.12)', border: 'rgba(99,102,241,0.35)' },
    1: { label: 'UPCOMING', color: '#818CF8', bg: 'rgba(99,102,241,0.12)', border: 'rgba(99,102,241,0.35)' },
    2: { label: 'REG. CLOSED', color: '#FBBF24', bg: 'rgba(251,191,36,0.10)', border: 'rgba(251,191,36,0.3)' },
    3: { label: 'LIVE', color: '#10B981', bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.35)' },
    4: { label: 'COMPLETED', color: '#94A3B8', bg: 'rgba(148,163,184,0.10)', border: 'rgba(148,163,184,0.25)' },
};

// getTournamentFormatLabel's full labels don't fit a stat column — short forms only.
const FORMAT_SHORT: Record<number, string> = {
    0: 'League',
    1: 'Groups + SE',
    2: 'Groups + DE',
    3: 'Single Elim',
    4: 'Double Elim',
    5: 'Groups + KO',
    6: 'Swiss',
};

const NAME_LINE_H = 32;
const CHIP_H = 22;

function drawStatusChip(p: Painter, centerX: number, top: number, meta: { label: string; color: string; bg: string; border: string }) {
    const labelW = p.width(meta.label, 10, 800, 1.6);
    const width = 12 + 6 + 6 + labelW + 12;
    const x = centerX - width / 2;
    p.roundRect(x, top, width, CHIP_H, CHIP_H / 2, meta.bg);
    p.strokeRoundRect(x, top, width, CHIP_H, CHIP_H / 2, meta.border, 1);
    p.circle(x + 12 + 3, top + CHIP_H / 2, 3, meta.color);
    p.text(meta.label, x + 12 + 6 + 6, top + CHIP_H / 2, {
        size: 10,
        weight: 800,
        color: meta.color,
        tracking: 1.6,
    });
    return CHIP_H;
}

function tournamentPoster(data: TournamentPosterData): PosterDraw {
    const { name, status, isTeam, participants, teamSize, prize, prizeCurrency, format, startDate, countries, countryFlags, hubName } = data;

    const statusMeta = STATUS_META[status] ?? STATUS_META[1];
    const participantsLabel = isTeam ? 'TEAMS' : 'PLAYERS';
    const prizeText = prize != null && String(prize).trim() !== '' ? String(prize).trim() : null;
    const formatLabel = FORMAT_SHORT[Number(format)] ?? 'Custom';
    const currencyLabel = getCurrencyLabel(prizeCurrency);

    let regionValue = getTournamentRegionShort(data.region);
    let regionLabel = 'REGION';
    if (countries && countries.length === 1) {
        regionValue = `${countryFlags?.[0] ? `${countryFlags[0]} ` : ''}${countries[0]}`;
        regionLabel = 'COUNTRY';
    } else if (countries && countries.length > 1) {
        regionValue = String(countries.length);
        regionLabel = 'COUNTRIES';
    }

    const dateValue = startDate
        ? new Date(startDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
        : 'TBD';
    const modeValue = isTeam ? (teamSize ? `${teamSize}v${teamSize}` : 'Team') : 'Solo';

    // Prize takes the center column when there is one; otherwise participants do.
    const participantsStat: SideStatSpec = { icon: 'users', iconColor: 'rgba(129,140,248,0.75)', value: participants, label: participantsLabel };
    const formatStat: SideStatSpec = { icon: 'list', iconColor: 'rgba(167,139,250,0.75)', value: formatLabel, label: 'FORMAT', valueSize: 15 };
    const stats: SideStatSpec[] = prizeText
        ? [
            participantsStat,
            { icon: 'trophy', iconColor: 'rgba(251,191,36,0.8)', value: prizeText, label: `${currencyLabel.toUpperCase()} PRIZE`, valueColor: '#FBBF24' },
            formatStat,
        ]
        : [
            formatStat,
            participantsStat,
            { icon: 'globe', iconColor: 'rgba(52,211,153,0.75)', value: regionValue, label: regionLabel, valueSize: 16 },
        ];

    const pills: StatPillSpec[] = [
        { value: modeValue, label: 'MODE', background: 'rgba(45,212,237,0.08)', border: 'rgba(45,212,237,0.22)', valueColor: '#2DD4ED', labelColor: 'rgba(45,212,237,0.7)', valueSize: 16 },
        { value: dateValue, label: 'DATE', background: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.25)', valueColor: '#A78BFA', labelColor: 'rgba(167,139,250,0.7)', valueSize: 16 },
    ];
    if (prizeText) {
        pills.push({ value: regionValue, label: regionLabel, background: 'rgba(148,163,184,0.06)', border: 'rgba(148,163,184,0.18)', valueColor: '#94A3B8', labelColor: '#64748B', valueSize: 16 });
    }

    return p =>
        drawStandardPoster(p, {
            glowA: '#8B5CF6',
            glowB: '#F59E0B',
            hairlineColors: ['rgba(167,139,250,0.55)', 'rgba(148,163,184,0.14)', 'rgba(245,158,11,0.45)'],
            bannerColors: ['#4C1D95', '#6D28D9', '#4338CA'],
            content: (pp, x, w, top) => {
                let y = top;

                y += drawEmblemRing(pp, CONTENT_CENTER, y, ['#A78BFA', '#FBBF24'], (ep, ix, iy, size, radius) => {
                    ep.roundRect(ix, iy, size, size, radius, ep.linear(ix, iy, ix + size, iy + size, ['#1E1B4B', '#0B111D']));
                    ep.icon('trophy', ix + size / 2, iy + size / 2, 44, '#FBBF24', 2);
                });

                y += 16;
                const fitted = pp.fitLines(name, w, 26, 800, 2, 0.7);
                fitted.lines.forEach((line, i) => {
                    pp.text(line, CONTENT_CENTER, y + NAME_LINE_H * i + NAME_LINE_H / 2, {
                        size: fitted.size,
                        weight: 800,
                        color: '#F8FAFC',
                        align: 'center',
                    });
                });
                y += NAME_LINE_H * fitted.lines.length;

                y += 10;
                y += drawStatusChip(pp, CONTENT_CENTER, y, statusMeta);

                y += 24;
                y += drawStatsRow(
                    pp,
                    x,
                    w,
                    y,
                    stats.map(spec => ({
                        kind: 'flex' as const,
                        height: sideStatHeight(spec),
                        draw: (cp: Painter, cx: number, cw: number, ct: number) => drawSideStat(cp, spec, cx, cw, ct),
                    })),
                );

                y += 24;
                y += drawPillRow(pp, x, w, y, pills);

                if (hubName) {
                    y += 16;
                    const prefix = 'HOSTED BY ';
                    const hub = hubName.toUpperCase();
                    const prefixW = pp.width(prefix, 9, 700, 1.5);
                    const hubW = pp.width(hub, 9, 700, 1.5);
                    const startX = CONTENT_CENTER - (prefixW + 1.5 + hubW) / 2;
                    pp.text(prefix, startX, y + 6, { size: 9, weight: 700, color: '#64748B', tracking: 1.5 });
                    pp.text(hub, startX + prefixW + 1.5, y + 6, { size: 9, weight: 700, color: '#A78BFA', tracking: 1.5 });
                    y += 12;
                }

                return y - top;
            },
        });
}

export function ShareTournamentCardModal({ visible, onClose, tournamentId, ...data }: ShareTournamentCardModalProps) {
    const { name } = data;
    // No memoization: the shell reads this through a ref and only calls it when the modal opens,
    // so a fresh closure per render costs nothing and always sees the current props.
    // Nothing async here — this card has no remote image — but the shell's contract is a promise.
    const buildPoster = async () => tournamentPoster(data);

    return (
        <ShareCardShell
            visible={visible}
            onClose={onClose}
            headerTitle="Tournament Card"
            dialogTitle={`${name} — GameHubz tournament`}
            fileName={name || 'tournament'}
            onShareLink={() => shareTournament(tournamentId, name)}
            buildPoster={buildPoster}
        />
    );
}
