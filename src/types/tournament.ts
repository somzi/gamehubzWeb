import i18n from '../i18n';

/**
 * Ported verbatim from gamehubz-mobile/src/types/tournament.ts. These enums mirror
 * backend enums (GameHubz.DataModels.Enums.*), so re-sync rather than re-derive.
 */

export enum TournamentFormat {
    League = 0,
    GroupsThenSingleElimination = 1,
    GroupsThenDoubleElimination = 2,
    SingleElimination = 3,
    DoubleElimination = 4,
    GroupStageWithKnockout = 5,
    Swiss = 6,
}

export const TEAM_TOURNAMENT_FORMATS = [
    TournamentFormat.SingleElimination,
    TournamentFormat.DoubleElimination,
    TournamentFormat.League,
    TournamentFormat.GroupStageWithKnockout,
] as const;

// Values live here; labels are i18n keys (tournament namespace) resolved by the consuming
// component so a language switch re-renders them — same shape as the mobile file.
export const TOURNAMENT_FORMAT_OPTIONS = [
    { value: String(TournamentFormat.League), labelKey: 'format.league' },
    { value: String(TournamentFormat.SingleElimination), labelKey: 'format.singleBracket' },
    { value: String(TournamentFormat.DoubleElimination), labelKey: 'format.doubleBracket' },
    { value: String(TournamentFormat.GroupStageWithKnockout), labelKey: 'format.groupsBracket' },
    { value: String(TournamentFormat.Swiss), labelKey: 'format.swiss' },
] as const;

// Knockout bracket sizes selectable after the Swiss rounds. 'None' = pure Swiss
// (the standings leader wins the tournament outright).
export const SWISS_KNOCKOUT_OPTIONS = [
    { value: '0', labelKey: 'swissKnockout.none' },
    { value: '2', labelKey: 'swissKnockout.top2' },
    { value: '4', labelKey: 'swissKnockout.top4' },
    { value: '8', labelKey: 'swissKnockout.top8' },
    { value: '16', labelKey: 'swissKnockout.top16' },
    { value: '32', labelKey: 'swissKnockout.top32' },
] as const;

/** Resolves a `tournament:` label key from the option tables above. */
const tt = (key: string) => i18n.t(`tournament:${key}`);

export function getTournamentFormatLabel(format?: number | null) {
    switch (format) {
        case TournamentFormat.League:
            return tt('format.league');
        case TournamentFormat.GroupsThenSingleElimination:
            return tt('format.groupsSingleElim');
        case TournamentFormat.GroupsThenDoubleElimination:
            return tt('format.groupsDoubleElim');
        case TournamentFormat.SingleElimination:
            return tt('format.singleBracket');
        case TournamentFormat.DoubleElimination:
            return tt('format.doubleElimination');
        case TournamentFormat.GroupStageWithKnockout:
            return tt('format.groupsBracket');
        case TournamentFormat.Swiss:
            return tt('format.swiss');
        default:
            return tt('format.unknown');
    }
}

// Mirrors GameHubz.DataModels.Enums.BracketSeedingMode — how a tournament's opening fixtures
// were decided. Null on tournaments generated before the draw picker shipped; those were random.
export enum BracketSeedingMode {
    Random = 1,
    Manual = 2,
    Seeded = 3,
    Pots = 4,
}

export function getBracketSeedingModeLabel(mode?: number | null) {
    switch (mode) {
        case BracketSeedingMode.Manual:
            return tt('seedingMode.manual');
        case BracketSeedingMode.Seeded:
            return tt('seedingMode.seeded');
        case BracketSeedingMode.Pots:
            return tt('seedingMode.pots');
        case BracketSeedingMode.Random:
        default:
            return tt('seedingMode.random');
    }
}

/** One placeable entrant — a player in a solo tournament, a team in a team tournament. */
export interface BracketDrawEntrant {
    participantId: string;
    userId?: string | null;
    teamId?: string | null;
    displayName: string;
    avatarUrl?: string | null;
    seed?: number | null;
}

/** Payload of GET /api/tournament/{id}/draw/options — the shape the draw has to fill. */
export interface BracketDrawOptions {
    tournamentId: string;
    format: number;
    isTeamTournament: boolean;
    entrantCount: number;
    /** Elimination formats: entrant count rounded up to a power of two. */
    bracketSize?: number | null;
    byeCount?: number | null;
    groupsCount?: number | null;
    qualifiersPerGroup?: number | null;
    /** Group formats: how many pots a pot draw uses — ceil(entrants / groups). */
    potCount?: number | null;
    supportedModes: BracketSeedingMode[];
    entrants: BracketDrawEntrant[];
}

/** The organiser's arrangement, sent with createBracket. Exactly one shape is used per mode. */
export interface BracketDrawPlan {
    /** Elimination + Manual: one entry per bracket slot in bracket order; null = bye. */
    slots?: (string | null)[];
    /** Groups + Manual: group index (0 = Group A) → participant ids. */
    groups?: string[][];
    /** Groups + Pots: pot index (0 = pot 1) → participant ids. */
    pots?: string[][];
}

/**
 * Seed order of a standard bracket: index = slot, value = the seed that belongs there
 * (1 v N, 2 v N-1 …). Mirrors BracketService.GetStandardSeedOrder so the app can work out
 * which slots the byes belong in without a round-trip.
 */
export function getStandardSeedOrder(bracketSize: number): number[] {
    let order = [1];
    let count = 1;

    while (count < bracketSize) {
        const next: number[] = [];
        for (let i = 0; i < count; i++) {
            next.push(order[i]);
            next.push(count * 2 + 1 - order[i]);
        }
        order = next;
        count *= 2;
    }

    return order;
}

// Mirrors GameHubz.DataModels.Enums.MatchStage (backend). Only ThirdPlace is consumed by the app today.
export enum MatchStage {
    GroupStage = 1,
    RoundOf64 = 2,
    RoundOf32 = 3,
    RoundOf16 = 4,
    QuarterFinal = 5,
    SemiFinal = 6,
    ThirdPlace = 7,
    Final = 8,
    WinnersBracket = 9,
    LosersBracket = 10,
    GrandFinal = 11,
    // DE reset final (LB champion beat the WB champion in the Grand Final). Rendered after the GF.
    GrandFinalReset = 17,
    RoundOf128 = 12,
    RoundOf256 = 13,
    RoundOf512 = 14,
    RoundOf1024 = 15,
    PlayIn = 16,
}

export enum TournamentRegion {
    Global = 0,
    NorthAmerica = 1,
    Europe = 2,
    Asia = 3,
    SouthAmerica = 4,
    Africa = 5,
    Oceania = 6,
}

/**
 * Region label, matching the switch in gamehubz-mobile/src/screens/TournamentsScreen.tsx.
 * Anything unrecognised (including a missing value) reads as Global, as on mobile.
 *
 * Named `getTournamentRegionName` (not `getRegionName`) so it can't be confused with the
 * `getRegionName` in lib/countries.ts, which maps the *user's* RegionType enum.
 */
export function getTournamentRegionName(region?: number | null): string {
    switch (region) {
        case TournamentRegion.NorthAmerica: return i18n.t('auth:region.northAmerica');
        case TournamentRegion.Europe: return i18n.t('auth:region.europe');
        case TournamentRegion.Asia: return i18n.t('auth:region.asia');
        case TournamentRegion.SouthAmerica: return i18n.t('auth:region.southAmerica');
        case TournamentRegion.Africa: return i18n.t('auth:region.africa');
        case TournamentRegion.Oceania: return i18n.t('auth:region.oceania');
        case TournamentRegion.Global:
        default: return tt('details.regionGlobal');
    }
}

/**
 * Short region code used by the details Overview panel (mobile inlines this ladder in the
 * General Info "Region" row). Distinct from the long labels above on purpose.
 */
export function getTournamentRegionShort(region?: number | null): string {
    switch (region) {
        case TournamentRegion.Europe: return 'EU';
        case TournamentRegion.NorthAmerica: return 'NA';
        case TournamentRegion.Asia: return i18n.t("auth:region.asia");
        case TournamentRegion.SouthAmerica: return 'SA';
        case TournamentRegion.Africa: return 'AFR';
        case TournamentRegion.Oceania: return 'OCE';
        default: return tt('details.regionGlobal');
    }
}

/**
 * Card status derived from the raw TournamentStatus int: 3 = Live, 4 = Completed,
 * everything else (0 Draft / 1 RegistrationOpen / 2 RegistrationClosed) reads as Upcoming.
 * Same switch as the mobile tournaments list — do not "improve" it here.
 *
 * `opensAt`: a tournament the v2 feed returns as Draft (0) with a registration opening time is one
 * waiting for its scheduled registration — the card then shows that time instead of the start date.
 */
export function getTournamentStatus(
    status?: number | null,
    opensAt?: string | null,
): 'live' | 'upcoming' | 'completed' | 'scheduled' {
    switch (status) {
        case 3: return 'live';
        case 4: return 'completed';
        case 0: return opensAt ? 'scheduled' : 'upcoming';
        default: return 'upcoming';
    }
}

/**
 * One row of GET /api/User/{id}/tournaments. The backend has shipped both camelCase and
 * PascalCase variants of this payload over time, so every field is optional in both
 * casings and readers fall back across them.
 */
export interface TournamentListItem {
    id?: string;
    Id?: string;
    tournamentId?: string;
    name?: string;
    Name?: string;
    description?: string;
    Description?: string;
    status?: number;
    Status?: number;
    startDate?: string;
    StartDate?: string;
    region?: number;
    Region?: number;
    prize?: number;
    Prize?: number;
    prizeCurrency?: number;
    PrizeCurrency?: number;
    numberOfParticipants?: number;
    NumberOfParticipants?: number;
    participantsCount?: number;
    tournamentParticipants?: unknown[];
    hubName?: string;
    HubName?: string;
    hubAvatarUrl?: string;
    HubAvatarUrl?: string;
    /** v2 feed: set while registration waits for a scheduled opening (status 0). */
    isPrivate?: boolean;
    IsPrivate?: boolean;
    registrationOpensAt?: string | null;
    RegistrationOpensAt?: string | null;
}

// ─── Tournament details (GET /api/tournament/{id}/overview/v3) ───────────────

/**
 * Raw TournamentStatus label, matching `getStatusText` in the mobile details screen.
 * 0 Open · 1 Upcoming · 2 Reg. Closed · 3 Live · 4 Completed.
 */
export function getTournamentStatusText(status?: number | null): string {
    switch (Number(status)) {
        case 0: return tt('details.statusOpen');
        case 1: return tt('details.statusUpcoming');
        case 2: return tt('details.statusRegClosed');
        case 3: return tt('details.statusLive');
        case 4: return tt('details.statusCompleted');
        default: return tt('details.statusIdle');
    }
}

/**
 * The camelCase-normalized overview the details page works with. The mobile screen builds this
 * exact object inline in `fetchTournamentDetails`; `normalizeTournamentOverview` below is that
 * same mapping, extracted so every tab reads one shape instead of guessing at casing.
 */
export interface TournamentOverview {
    id: string;
    name: string;
    status: number;
    maxPlayers: number;
    numberOfParticipants: number;
    format: number;
    createdBy?: string;
    canManage: boolean;
    groupsCount?: number;
    qualifiersPerGroup?: number;
    /** Null on tournaments generated before the draw picker shipped (all of those were random). */
    bracketSeedingMode: number | null;
    prize?: number;
    prizeCurrency?: number;
    registrationOpensAt?: string | null;
    startDate?: string;
    region?: number;
    countries: string[] | null;
    countryNames: string[] | null;
    countryFlags: string[] | null;
    description?: string;
    rules?: string;
    registrationDeadline?: string;
    hubId?: string;
    hubName?: string;
    isTeamTournament: boolean;
    teamSize: number | null;
    allowReserves: boolean;
    maxReserves: number | null;
    /** TeamWinCondition enum: MatchWins=0, AggregateScore=1 (null when omitted). */
    teamWinCondition: number | string | null;
    isPrivate: boolean;
    requireMatchCheckIn: boolean;
    checkInGraceMinutes: number | null;
    requireResultVerification: boolean;
    isExclusive: boolean;
    hasExclusiveAccess: boolean;
    hasUserRegistered: boolean;
    /** Everything else the payload carried, so nothing is lost on the way through. */
    [key: string]: unknown;
}

/**
 * Ported line-for-line from the normalization block in
 * gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx (fetchTournamentDetails).
 * Note the deliberate mix of `||` and `??`: it mirrors the mobile file, where `||` is used for
 * ids/strings and `??` for flags and numerics that may legitimately be 0/false.
 */
export function normalizeTournamentOverview(rawData: any): TournamentOverview {
    return {
        ...rawData,
        id: rawData.id || rawData.Id,
        name: rawData.name || rawData.Name,
        status: rawData.status !== undefined ? rawData.status : rawData.Status,
        maxPlayers: rawData.maxPlayers || rawData.MaxPlayers,
        numberOfParticipants: rawData.numberOfParticipants || rawData.NumberOfParticipants,
        format: rawData.format !== undefined ? rawData.format : rawData.Format,
        createdBy: rawData.createdBy || rawData.CreatedBy || rawData.createdby,
        canManage: rawData.canManage ?? rawData.CanManage ?? false,
        groupsCount: rawData.groupsCount || rawData.GroupsCount,
        qualifiersPerGroup: rawData.qualifiersPerGroup || rawData.QualifiersPerGroup,
        bracketSeedingMode: rawData.bracketSeedingMode ?? rawData.BracketSeedingMode ?? null,
        prize: rawData.prize || rawData.Prize,
        prizeCurrency: rawData.prizeCurrency || rawData.PrizeCurrency,
        startDate: rawData.startDate || rawData.StartDate,
        region: rawData.region !== undefined ? rawData.region : rawData.Region,
        countries: rawData.countries || rawData.Countries || null,
        countryNames: rawData.countryNames || rawData.CountryNames || null,
        countryFlags: rawData.countryFlags || rawData.CountryFlags || null,
        description: rawData.description || rawData.Description,
        rules: rawData.rules || rawData.Rules,
        // Three spellings in the wild — the backend has shipped RegistrationDeadLine too.
        registrationDeadline: rawData.registrationDeadline || rawData.RegistrationDeadLine || rawData.registrationDeadLine,
        hubId: rawData.hubId || rawData.HubId,
        hubName: rawData.hubName || rawData.HubName,
        isTeamTournament: rawData.isTeamTournament ?? rawData.IsTeamTournament ?? false,
        teamSize: rawData.teamSize ?? rawData.TeamSize ?? null,
        allowReserves: rawData.allowReserves ?? rawData.AllowReserves ?? false,
        maxReserves: rawData.maxReserves ?? rawData.MaxReserves ?? null,
        teamWinCondition: rawData.teamWinCondition ?? rawData.TeamWinCondition ?? null,
        isPrivate: rawData.isPrivate ?? rawData.IsPrivate ?? false,
        requireMatchCheckIn: rawData.requireMatchCheckIn ?? rawData.RequireMatchCheckIn ?? false,
        checkInGraceMinutes: rawData.checkInGraceMinutes ?? rawData.CheckInGraceMinutes ?? null,
        requireResultVerification: rawData.requireResultVerification ?? rawData.RequireResultVerification ?? false,
        isExclusive: rawData.isExclusive ?? rawData.IsExclusive ?? false,
        hasExclusiveAccess: rawData.hasExclusiveAccess ?? rawData.HasExclusiveAccess ?? false,
        hasUserRegistered: rawData.hasUserRegistered ?? rawData.HasUserRegistered ?? false,
    };
}

/** One row of GET /api/TournamentParticipant/tournament/{id}. Both casings, as the mobile reader. */
export interface TournamentParticipantItem {
    participantId?: string;
    id?: string;
    userId?: string;
    UserId?: string;
    username?: string;
    Username?: string;
    avatarUrl?: string;
    AvatarUrl?: string;
}

/** One row of GET /api/tournamentRegistration/tournament/{id}/pending. */
export interface PendingRegistrationItem {
    id?: string;
    Id?: string;
    registrationId?: string;
    userId?: string;
    UserId?: string;
    username?: string;
    Username?: string;
    avatarUrl?: string;
    AvatarUrl?: string;
    isTeamRegistration?: boolean;
    IsTeamRegistration?: boolean;
    teamId?: string;
    TeamId?: string;
    teamName?: string;
    TeamName?: string;
    captainUserId?: string;
    CaptainUserId?: string;
    [key: string]: unknown;
}

/** The all-zero GUID the participant repo projects when a registration carries no user. */
export const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';
