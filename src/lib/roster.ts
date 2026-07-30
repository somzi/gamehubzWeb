/**
 * Team roster arithmetic, ported verbatim from the helpers at the top of
 * gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx. Extracted into its own module here
 * because the web version splits that screen across several files and all of them need it.
 */

export const isMemberOnBench = (m: any) => Boolean(m?.isReserve ?? m?.IsReserve);

export interface RosterInfo {
    members: any[];
    teamSize: number;
    allowReserves: boolean;
    maxReserves: number;
    memberCount: number;
    starterCount: number;
    reserveCount: number;
    rosterCapacity: number;
    /** The team can field a side — what registration and bracket generation actually require. */
    isLineupFull: boolean;
    /** A free slot is left anywhere on the roster, lineup or bench. */
    hasRoom: boolean;
}

/**
 * Splits a team payload into the lineup (the TeamSize players who actually get a fixture) and the
 * optional bench. Once reserves exist, `memberCount >= teamSize` stops being a usable "is this team
 * ready / can I still join" test — a squad of 3 starters + 2 reserves has 5 members for a lineup of
 * 3 — so every team card derives both numbers here instead. Falls back to "everyone is a starter"
 * when the payload predates reserves, which keeps a no-reserves tournament reading exactly as before.
 */
export const rosterInfo = (t: any, fallback?: any): RosterInfo => {
    const members: any[] = t?.members || t?.Members || [];
    // Some team endpoints answer without the tournament's roster shape (or with teamSize 0), so fall
    // back to the tournament we already hold rather than silently reading the bench as absent.
    const teamSize = Number(t?.teamSize || t?.TeamSize || fallback?.teamSize || fallback?.TeamSize || 0);
    const allowReserves = Boolean(
        t?.allowReserves ?? t?.AllowReserves ?? fallback?.allowReserves ?? fallback?.AllowReserves
    );
    const maxReserves = allowReserves
        ? Number(t?.maxReserves ?? t?.MaxReserves ?? fallback?.maxReserves ?? fallback?.MaxReserves ?? 0)
        : 0;
    const memberCount = Number(t?.memberCount ?? t?.MemberCount ?? members.length ?? 0);

    const starterCount = Number(
        t?.starterCount ?? t?.StarterCount ?? (members.length > 0 ? members.filter((m) => !isMemberOnBench(m)).length : memberCount)
    );
    const reserveCount = Number(t?.reserveCount ?? t?.ReserveCount ?? members.filter(isMemberOnBench).length);
    const rosterCapacity = teamSize + maxReserves;

    return {
        members,
        teamSize,
        allowReserves,
        maxReserves,
        memberCount,
        starterCount,
        reserveCount,
        rosterCapacity,
        isLineupFull: teamSize > 0 && starterCount >= teamSize,
        hasRoom: teamSize > 0 && memberCount < rosterCapacity,
    };
};

/**
 * Team registrations arrive one row per team member, so the Requests list collapses them to the
 * first row per teamId (rows with no teamId — solo registrations — pass through untouched).
 * Same reduce the mobile screen runs inline in three places.
 */
export function dedupeTeamRegistrations<T extends Record<string, any>>(rows: T[]): T[] {
    return rows.reduce((acc: T[], current: T) => {
        const teamId = current.teamId || current.TeamId;
        if (teamId) {
            const exists = acc.find(item => (item.teamId || item.TeamId) === teamId);
            if (!exists) acc.push(current);
        } else {
            acc.push(current);
        }
        return acc;
    }, []);
}
