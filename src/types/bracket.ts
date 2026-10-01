/**
 * Shapes returned by GET /api/tournament/{id}/structure/v3, as consumed by the bracket
 * components. These mirror the (locally declared) interfaces inside
 * gamehubz-mobile/src/components/bracket/*.tsx — the mobile files each redeclare them; the web
 * port declares them once here so the bracket, the losers bracket and the groups agree.
 *
 * Only the fields the UI reads are typed. Anything else on the payload rides along untyped,
 * which is deliberate: the backend adds fields (team live scores, proposal ids) faster than the
 * client needs them, and several arrive in both casings.
 */

export interface BracketParticipant {
    participantId: string;
    userId: string;
    username: string;
    score: number | null;
    isWinner: boolean;
    seed: number;
    /** Team tournaments: the team's name, used by the swap picker. */
    teamName?: string;
    /** Profile photo of the player behind the slot; absent on team slots and on older backends. */
    avatarUrl?: string | null;
}

export interface BracketMatchData {
    id: string;
    order: number;
    status: number;
    startTime: string | null;
    nextMatchId: string | null;
    home: BracketParticipant | null;
    away: BracketParticipant | null;
    /** MatchStage enum — ThirdPlace / GrandFinal / GrandFinalReset are pulled out of the tree. */
    stage?: number;
    round?: number;
    roundDeadline?: string | null;
    isRoundLocked?: boolean;
    matchOpensAt?: string | null;
    proposedByUserId?: string | null;
    canRevert?: boolean;
    nextMatchLoserBracketId?: string | null;
    [key: string]: unknown;
}

export interface BracketRound {
    roundNumber: number;
    name: string;
    roundDeadline?: string | null;
    roundOpenAt?: string | null;
    matches: BracketMatchData[];
}

export interface GroupStanding {
    position: number;
    participantId: string;
    userId: string;
    /**
     * Authoritative display name from the backend (LeagueStandingDto.Name): team name for team
     * groups, username for solo groups. Prefer this over the userId→match lookup, which can't
     * resolve team rows (their userId is empty).
     */
    name?: string;
    username?: string;
    points: number;
    matchesPlayed: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDifference: number;
    /** Swiss only: sum of opponents' points (Buchholz). Null on non-Swiss groups. */
    opponentPointsSum?: number | null;
}

export interface BracketGroup {
    groupId: string;
    name: string;
    standings: GroupStanding[];
    matches: BracketMatchData[];
}

/**
 * Mirrors GameHubz.DataModels.Enums.StageType. Only the values the client branches on are named.
 */
export enum StageType {
    GroupStage = 1,
    League = 2,
    SingleEliminationBracket = 3,
    WinnersBracket = 4,
    LosersBracket = 5,
    Swiss = 6,
    PlayIn = 7,
}

export interface TournamentStage {
    stageId?: string;
    name?: string;
    type?: number;
    Type?: number;
    rounds?: BracketRound[];
    groups?: BracketGroup[];
    [key: string]: unknown;
}

/** Payload of GET /api/tournament/{id}/structure/v3. */
export interface TournamentStructure {
    stages: TournamentStage[];
    /** Used by the match modal to grant the hub owner privileged actions (phase 5d). */
    hubOwnerId?: string;
    /** Whether the caller may manage — OR'd with the overview's canManage on the details page. */
    canManage: boolean;
    /** Tournament-level "results require approval" flag, mirrored onto the structure response. */
    requireResultApproval: boolean;
}

/** The round/stage identity the schedule modal edits. */
export interface RoundScheduleTarget {
    bestOf?: number | null;
    tiebreakBestOf?: number | null;
    roundNumber: number;
    currentDeadline?: string | null;
    roundOpenAt?: string | null;
    /**
     * In double-elimination the Winners and Losers brackets are separate stages that share round
     * numbers, so without the stageId the backend would apply the deadline to both brackets' round N.
     */
    stageId?: string | null;
}
