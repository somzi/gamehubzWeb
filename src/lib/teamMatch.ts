import i18n from '../i18n';
/**
 * State derivation and payload normalization for the team-match modal.
 *
 * Extracted from gamehubz-mobile/src/components/modals/TeamMatchDetailModal.tsx, which keeps all
 * of this inline. The rules encode backend semantics (two different status enums, the
 * TeamWinCondition tie-break ladder, voided ties), so they belong somewhere readable rather than
 * buried in JSX — and the modal is long enough without them.
 */
import { API_BASE_URL } from './api';
import type {
    SubMatchDto,
    TeamMatchDetailsDto,
    TieBreakStatusDto,
} from '../types/team';

/** Palette the modal is built on — emerald primary, amber pending/tie-break, muted slate for void. */
export const TEAM_MATCH_COLORS = {
    emerald: 'rgb(var(--primary))',
    emeraldSoft: 'rgba(11,132,87,0.10)',
    emeraldRing: 'rgba(11,132,87,0.30)',
    amber: 'rgb(var(--warning))',
    amberSoft: 'rgba(178,106,0,0.10)',
    amberRing: 'rgba(178,106,0,0.30)',
    red: 'rgb(var(--destructive))',
    border: 'rgb(var(--ink) / 0.078)',
    borderStrong: 'rgb(var(--ink) / 0.13)',
    surfaceRaised: '#F2F4F3',
    text: '#111A16',
    textDim: 'rgb(var(--ink-3))',
    textFaint: 'rgb(var(--ink-4))',
    textGhost: 'rgb(var(--ink-5))',
    void: 'rgb(var(--ink-4))',
} as const;

export type TeamState = 'pending' | 'live' | 'completed' | 'tieBreak';
export type SubState = 'pending' | 'completed' | 'awaitingApproval' | 'tieBreak' | 'noShow';

/**
 * Backend TeamMatchStatus: Pending=1, Completed=2, TieBreakRequired=3, Processing=4.
 * Distinct from MatchStatus on sub-matches, where Completed=4 — do not cross-wire.
 */
export function deriveTeamState(
    data: TeamMatchDetailsDto | null,
    tieBreak: TieBreakStatusDto | null,
): TeamState {
    if (tieBreak?.isRequired && !data?.winnerTeamParticipantId) return 'tieBreak';
    if (data?.status === 'TieBreakRequired' || data?.status === 3) return 'tieBreak';
    if (data?.winnerTeamParticipantId || data?.status === 'Completed' || data?.status === 2) return 'completed';
    if (data?.status === 'Processing' || data?.status === 4) return 'live';
    return 'pending';
}

/**
 * Backend MatchStatus on sub-matches: Pending=1, Scheduled=2, Live=3, Completed=4, NoShow=5.
 * NoShow = double walkover: the game is closed and counts for neither team. Checked before the
 * tie-break shape so a voided tie-break game reads "No Show", not another tie-break.
 */
export function deriveSubState(sm: SubMatchDto, approvalRequired: boolean): SubState {
    if (sm.status === 'NoShow' || sm.status === 5) return 'noShow';
    if (sm.isTieBreakMatch && !sm.winnerUserId && (sm.homeScore === null || sm.awayScore === null)) return 'tieBreak';
    const hasResult = sm.homeScore !== null && sm.awayScore !== null;
    if (hasResult && (sm.status === 'Completed' || sm.status === 4 || !!sm.winnerUserId)) return 'completed';
    const proposed = sm.proposedByUserId ?? sm.ProposedByUserId;
    const subPending = sm.status === 'Pending' || sm.status === 1;
    if (approvalRequired && !!proposed && subPending) return 'awaitingApproval';
    return 'pending';
}

export function paletteFor(state: TeamState | SubState) {
    const C = TEAM_MATCH_COLORS;
    switch (state) {
        case 'completed':
            return { accent: C.emerald, soft: C.emeraldSoft, ring: C.emeraldRing, label: i18n.t("match:status.completed") };
        case 'live':
            return { accent: C.emerald, soft: C.emeraldSoft, ring: C.emeraldRing, label: i18n.t("match:status.live") };
        case 'tieBreak':
            return { accent: C.amber, soft: C.amberSoft, ring: C.amberRing, label: i18n.t("match:status.tieBreak") };
        case 'awaitingApproval':
            return { accent: C.amber, soft: C.amberSoft, ring: C.amberRing, label: i18n.t("match:status.awaitingApproval") };
        case 'noShow':
            // Administratively closed, nobody played — muted slate so it reads as "void", not progress.
            return { accent: C.void, soft: 'rgba(100,116,139,0.10)', ring: 'rgba(100,116,139,0.28)', label: i18n.t("match:status.noShow") };
        default:
            return { accent: C.amber, soft: C.amberSoft, ring: C.amberRing, label: i18n.t("match:status.pending") };
    }
}

/** Avatar urls may arrive relative; make them absolute against the API host. */
export function formatAvatarUrl(url?: string): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    const baseUrl = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
    const path = url.startsWith('/') ? url : `/${url}`;
    return `${baseUrl}${path}`;
}

/**
 * Ported line-for-line from the normalization block in the mobile modal's `fetchData`. Every field
 * is read in both casings, and sub-match player avatars fall back to the team roster's copy when
 * the sub-match payload omits them.
 */
export function normalizeTeamMatchDetails(raw: any): TeamMatchDetailsDto {
    const home = raw.homeTeam || raw.HomeTeam;
    const away = raw.awayTeam || raw.AwayTeam;
    const tb = raw.tieBreak || raw.TieBreak;
    const agg = raw.aggregateScore || raw.AggregateScore;

    const mapMember = (m: any) => ({
        userId: m.userId || m.UserId || '',
        username: m.username || m.Username || '',
        isCaptain: m.isCaptain || m.IsCaptain || false,
        // Bench players stay eligible as a tie-break representative — it's the captain's call —
        // but the picker labels them so the choice is informed.
        isReserve: m.isReserve || m.IsReserve || false,
        avatarUrl: formatAvatarUrl(m.avatarUrl || m.AvatarUrl),
    });

    const mapTeam = (t: any) => t ? {
        teamId: t.teamId || t.TeamId || '',
        teamName: t.teamName || t.TeamName || '',
        members: (t.members || t.Members || []).map(mapMember),
        captainUserId: t.captainUserId || t.CaptainUserId || '',
        avatarUrl: formatAvatarUrl(t.avatarUrl || t.AvatarUrl),
    } : null;

    const mapRep = (r: any) => r ? {
        userId: r.userId || r.UserId || '',
        username: r.username || r.Username || '',
        isCaptain: r.isCaptain || r.IsCaptain || false,
        avatarUrl: r.avatarUrl || r.AvatarUrl || '',
    } : null;

    return {
        teamMatchId: raw.teamMatchId || raw.TeamMatchId || '',
        status: raw.status ?? raw.Status ?? 'Pending',
        winnerTeamParticipantId: raw.winnerTeamParticipantId || raw.WinnerTeamParticipantId || null,
        homeTeamParticipantId: raw.homeTeamParticipantId || raw.HomeTeamParticipantId || null,
        awayTeamParticipantId: raw.awayTeamParticipantId || raw.AwayTeamParticipantId || null,
        winCondition: (() => {
            const wc = raw.winCondition ?? raw.WinCondition;
            if (wc === 1 || wc === 'AggregateScore') return 'AggregateScore';
            if (wc === 0 || wc === 'MatchWins') return 'MatchWins';
            return null;
        })(),
        homeTeam: mapTeam(home),
        awayTeam: mapTeam(away),
        subMatches: (raw.subMatches || raw.SubMatches || []).map((sm: any) => {
            const hp = sm.homePlayer || sm.HomePlayer;
            const ap = sm.awayPlayer || sm.AwayPlayer;

            // Fall back to team member avatars if the sub-match player avatar is null.
            const homeTeamMember = (home?.members || home?.Members || []).find(
                (m: any) => (m.userId || m.UserId) === (hp?.userId || hp?.UserId),
            );
            const awayTeamMember = (away?.members || away?.Members || []).find(
                (m: any) => (m.userId || m.UserId) === (ap?.userId || ap?.UserId),
            );

            return {
                matchId: sm.matchId || sm.MatchId || '',
                homePlayer: hp ? {
                    userId: hp.userId || hp.UserId || '',
                    username: hp.username || hp.Username || '',
                    isCaptain: hp.isCaptain || hp.IsCaptain || false,
                    avatarUrl: formatAvatarUrl(hp.avatarUrl || hp.AvatarUrl || homeTeamMember?.avatarUrl || homeTeamMember?.AvatarUrl),
                } : null,
                awayPlayer: ap ? {
                    userId: ap.userId || ap.UserId || '',
                    username: ap.username || ap.Username || '',
                    isCaptain: ap.isCaptain || ap.IsCaptain || false,
                    avatarUrl: formatAvatarUrl(ap.avatarUrl || ap.AvatarUrl || awayTeamMember?.avatarUrl || awayTeamMember?.AvatarUrl),
                } : null,
                homeScore: sm.homeScore ?? sm.HomeScore ?? null,
                awayScore: sm.awayScore ?? sm.AwayScore ?? null,
                status: sm.status ?? sm.Status ?? 'Pending',
                winnerUserId: sm.winnerUserId || sm.WinnerUserId || null,
                isTieBreakMatch: sm.isTieBreakMatch || sm.IsTieBreakMatch || false,
                evidences: sm.evidences || sm.Evidences || [],
                // Preserve proposal fields for the approval flow.
                proposedByUserId: sm.proposedByUserId ?? sm.ProposedByUserId ?? null,
                proposedHomeScore: sm.proposedHomeScore ?? sm.ProposedHomeScore ?? null,
                proposedAwayScore: sm.proposedAwayScore ?? sm.ProposedAwayScore ?? null,
            } as SubMatchDto;
        }),
        aggregateScore: agg ? {
            homeTeamWins: agg.homeTeamWins ?? agg.HomeTeamWins ?? 0,
            awayTeamWins: agg.awayTeamWins ?? agg.AwayTeamWins ?? 0,
            homeTeamTotalScore: agg.homeTeamTotalScore ?? agg.HomeTeamTotalScore ?? 0,
            awayTeamTotalScore: agg.awayTeamTotalScore ?? agg.AwayTeamTotalScore ?? 0,
        } : {
            homeTeamWins: 0,
            awayTeamWins: 0,
            homeTeamTotalScore: 0,
            awayTeamTotalScore: 0,
        },
        tieBreak: tb ? {
            isRequired: tb.isRequired || tb.IsRequired || false,
            homeRepresentative: mapRep(tb.homeRepresentative || tb.HomeRepresentative),
            awayRepresentative: mapRep(tb.awayRepresentative || tb.AwayRepresentative),
        } : null,
        evidences: raw.evidences || raw.Evidences || [],
        ...(raw.requireResultApproval !== undefined || raw.RequireResultApproval !== undefined
            ? { requireResultApproval: raw.requireResultApproval ?? raw.RequireResultApproval ?? false }
            : {}),
    } as TeamMatchDetailsDto;
}

/**
 * "Who's ahead / who won", single source of truth. The backend's WinnerTeamParticipantId is
 * authoritative; without it, mirror BracketService.ProcessTeamMatchResultInner for the
 * tournament's win condition. A null win condition (older payload) keeps the legacy heuristic.
 */
export function resolveWinnerSide(
    data: TeamMatchDetailsDto | null,
    opts: { homeWins: number; awayWins: number; homeTotal: number; awayTotal: number; isAggregateCondition: boolean; winCondition: string | null },
): 'home' | 'away' | null {
    const { homeWins, awayWins, homeTotal, awayTotal, isAggregateCondition, winCondition } = opts;

    const wid = data?.winnerTeamParticipantId ? String(data.winnerTeamParticipantId).toLowerCase() : null;
    if (wid) {
        const homePid = data?.homeTeamParticipantId ? String(data.homeTeamParticipantId).toLowerCase() : null;
        const awayPid = data?.awayTeamParticipantId ? String(data.awayTeamParticipantId).toLowerCase() : null;
        if (homePid && wid === homePid) return 'home';
        if (awayPid && wid === awayPid) return 'away';
        // Older payloads carry team ids only — keep the previous comparison as a fallback.
        if (data?.homeTeam?.teamId && wid === String(data.homeTeam.teamId).toLowerCase()) return 'home';
        if (data?.awayTeam?.teamId && wid === String(data.awayTeam.teamId).toLowerCase()) return 'away';
    }
    if (isAggregateCondition) {
        if (homeTotal !== awayTotal) return homeTotal > awayTotal ? 'home' : 'away';
        if (homeWins !== awayWins) return homeWins > awayWins ? 'home' : 'away';
        return null;
    }
    if (homeWins !== awayWins) return homeWins > awayWins ? 'home' : 'away';
    // Legacy heuristic when the win condition is unknown.
    if (winCondition === null && homeTotal !== awayTotal) return homeTotal > awayTotal ? 'home' : 'away';
    return null;
}

/** A sub-match is terminal — completed or closed as a no-show (which counts for neither team). */
export function isSubMatchDone(sm: SubMatchDto): boolean {
    if (sm.status === 'NoShow' || sm.status === 5) return true;
    const hasResult = sm.homeScore !== null && sm.awayScore !== null;
    return hasResult && (sm.status === 'Completed' || sm.status === 4 || !!sm.winnerUserId);
}

/**
 * Closed with no winner and not a single game actually played (every game a no-show double
 * walkover). Gets its own footer — "Match Draw" would be wrong here.
 */
export function isVoidedTie(data: TeamMatchDetailsDto | null, tieBreak: TieBreakStatusDto | null): boolean {
    return !!data
        && deriveTeamState(data, tieBreak) === 'completed'
        && !data.winnerTeamParticipantId
        && (data.subMatches?.length ?? 0) > 0
        && (data.subMatches ?? []).every(sm => sm.status === 'NoShow' || sm.status === 5);
}
