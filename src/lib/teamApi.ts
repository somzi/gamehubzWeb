import i18n from '../i18n';
/**
 * Ported from gamehubz-mobile/src/lib/teamApi.ts.
 *
 * These team routes are NOT in the ENDPOINTS map (they never were on mobile either) — the mobile
 * file calls them as relative paths on the shared axios client, and this port keeps that exactly.
 * `apiClient` carries the baseURL and the auth/refresh interceptors, so a relative path resolves
 * against API_BASE_URL the same way it does on mobile.
 */
import { apiClient, authenticatedFetch } from './api';
import type {
    TeamDto,
    TeamJoinRequestDto,
    TeamMatchDetailsDto,
    TieBreakStatusDto,
} from '../types/team';

// --- Team CRUD ---

export async function createTeam(tournamentId: string, teamName: string, requiresApproval: boolean = false, joinCode?: string | null): Promise<TeamDto> {
    const response = await apiClient.post<TeamDto>(`/api/teams`, {
        tournamentId,
        teamName,
        requiresApproval,
        ...(joinCode ? { joinCode } : {}),
    });
    return response.data;
}

export interface TeamShareSummary {
    teamId: string;
    tournamentId: string;
    teamName: string;
    requiresApproval: boolean;
    memberCount: number;
    teamSize: number | null;
}

/** Resolves a shared /team/{id} link to the team's tournament + basic info. */
export async function getTeamShareSummary(teamId: string): Promise<TeamShareSummary> {
    const response = await apiClient.get(`/api/teams/${teamId}`);
    const d: any = response.data;
    return {
        teamId: d.teamId ?? d.TeamId,
        tournamentId: d.tournamentId ?? d.TournamentId,
        teamName: d.teamName ?? d.TeamName ?? '',
        requiresApproval: d.requiresApproval ?? d.RequiresApproval ?? false,
        memberCount: d.memberCount ?? d.MemberCount ?? 0,
        teamSize: d.teamSize ?? d.TeamSize ?? null,
    };
}

export async function joinTeam(teamId: string, joinCode?: string | null): Promise<TeamDto> {
    const response = await apiClient.post<TeamDto>(`/api/teams/${teamId}/join`, joinCode ? { joinCode } : {});
    return response.data;
}

export async function requestJoinTeam(teamId: string, joinCode?: string | null): Promise<void> {
    await apiClient.post(`/api/teams/${teamId}/request-join`, joinCode ? { joinCode } : {});
}

export async function getTeamJoinRequests(teamId: string): Promise<TeamJoinRequestDto[]> {
    const response = await apiClient.get<TeamJoinRequestDto[]>(`/api/teams/${teamId}/requests`);
    const data = response.data;
    return Array.isArray(data) ? data : (data as unknown as { items: TeamJoinRequestDto[] }).items || [];
}

export async function approveJoinRequest(requestId: string): Promise<void> {
    const response = await authenticatedFetch(`/api/teams/requests/${requestId}/approve`, {
        method: 'PUT',
    });
    if (!response.ok) {
        const text = await response.text().catch(() => i18n.t("team:errors.approveRequest"));
        throw new Error(text);
    }
}

export async function rejectJoinRequest(requestId: string): Promise<void> {
    const response = await authenticatedFetch(`/api/teams/requests/${requestId}/reject`, {
        method: 'PUT',
    });
    if (!response.ok) {
        const text = await response.text().catch(() => i18n.t("hub:members.rejectFailed"));
        throw new Error(text);
    }
}

export async function renameTeam(teamId: string, teamName: string): Promise<TeamDto> {
    const response = await apiClient.put<TeamDto>(`/api/teams/${teamId}/name`, {
        teamName,
    });
    return response.data;
}

export async function deleteTeam(teamId: string): Promise<void> {
    const response = await authenticatedFetch(`/api/teams/${teamId}`, {
        method: 'DELETE',
    });
    if (!response.ok) {
        const text = await response.text().catch(() => 'Failed to delete team');
        throw new Error(text);
    }
}

// --- Members ---

export async function kickMember(teamId: string, userId: string): Promise<void> {
    const response = await authenticatedFetch(`/api/teams/${teamId}/members/${userId}`, {
        method: 'DELETE',
    });
    if (!response.ok) {
        const text = await response.text().catch(() => i18n.t("team:errors.kickMemberApi"));
        throw new Error(text);
    }
}

/**
 * Captain-only lineup change: the reserve takes the starter's exact game, so a substitution can
 * never rearrange the randomly-drawn match-ups. Games already played keep the player who played
 * them; only fixtures still to come move across.
 */
export async function swapLineupMember(
    teamId: string,
    starterUserId: string,
    reserveUserId: string,
): Promise<TeamDto> {
    const response = await apiClient.put<TeamDto>(`/api/teams/${teamId}/lineup`, {
        starterUserId,
        reserveUserId,
    });
    return response.data;
}

export async function leaveTeam(teamId: string): Promise<void> {
    const response = await authenticatedFetch(`/api/teams/${teamId}/leave`, {
        method: 'DELETE',
    });
    if (!response.ok) {
        const text = await response.text().catch(() => i18n.t("team:errors.leaveTeam"));
        throw new Error(text);
    }
}

// --- Tournament Teams ---

export async function getTournamentTeams(tournamentId: string): Promise<TeamDto[]> {
    try {
        const response = await apiClient.get<TeamDto[]>(
            `/api/tournament/${tournamentId}/finalTeams`
        );
        const data = response.data;
        return Array.isArray(data) ? data : (data as unknown as { items: TeamDto[] }).items || [];
    } catch {
        return [];
    }
}

export async function getPendingTournamentTeams(tournamentId: string): Promise<TeamDto[]> {
    const response = await apiClient.get<TeamDto[]>(
        `/api/tournament/${tournamentId}/teams`
    );
    const data = response.data;
    return Array.isArray(data) ? data : (data as unknown as { items: TeamDto[] }).items || [];
}

/**
 * The signed-in user's team in a tournament. The endpoint has returned both a bare object and a
 * one-entry array over time, so the caller-matching fallback the mobile dashboard does inline
 * lives here: pick the team this user captains or plays in, else the first row.
 */
export async function getMyTeam(tournamentId: string, userId: string | undefined): Promise<TeamDto> {
    const response = await apiClient.get<TeamDto | TeamDto[]>(`/api/tournament/${tournamentId}/myTeam`);
    const data = response.data;
    if (!Array.isArray(data)) return data;

    const me = userId?.toLowerCase();
    const mine = data.find(t => {
        const captainId = (t.captainUserId || t.CaptainUserId)?.toLowerCase();
        if (captainId && captainId === me) return true;
        const members = t.members || t.Members || [];
        return members.some(m => (m.userId || m.UserId)?.toLowerCase() === me);
    });
    return mine || data[0];
}

export async function getTeamsToJoin(tournamentId: string): Promise<TeamDto[]> {
    const response = await apiClient.get<TeamDto[]>(
        `/api/tournament/${tournamentId}/teams/me`
    );
    const data = response.data;
    return Array.isArray(data) ? data : (data as unknown as { items: TeamDto[] }).items || [];
}

// --- Match Details ---

export async function getMatchDetails(
    matchId: string
): Promise<TeamMatchDetailsDto> {
    const url = `/api/match/${matchId}/team/details`;
    const response = await apiClient.get<TeamMatchDetailsDto>(url);
    return response.data;
}

// --- Tie-Break ---

// Both tie-break endpoints answer with the team-match Status string and no IsRequired flag,
// while the UI keys its tie-break banner off isRequired — so derive it here. Without this a
// single poll tick (or a submitted nomination) blanks the banner out mid-flow.
function normalizeTieBreakStatus(raw: any): TieBreakStatusDto {
    const status = raw?.status ?? raw?.Status;
    return {
        ...raw,
        isRequired: raw?.isRequired ?? raw?.IsRequired ?? status === 'TieBreakRequired',
        homeRepresentative: raw?.homeRepresentative ?? raw?.HomeRepresentative ?? null,
        awayRepresentative: raw?.awayRepresentative ?? raw?.AwayRepresentative ?? null,
    };
}

export async function submitTieBreakRepresentative(
    teamMatchId: string,
    userId: string
): Promise<TieBreakStatusDto> {
    const response = await apiClient.post<TieBreakStatusDto>(
        `/api/team-matches/${teamMatchId}/tiebreak/representative`,
        { userId }
    );
    return normalizeTieBreakStatus(response.data);
}

export async function getTieBreakStatus(
    teamMatchId: string
): Promise<TieBreakStatusDto> {
    const response = await apiClient.get<TieBreakStatusDto>(
        `/api/team-matches/${teamMatchId}/tiebreak/status`
    );
    return normalizeTieBreakStatus(response.data);
}
