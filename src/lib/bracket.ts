/**
 * Bracket-structure helpers, ported from the top-level helpers and the bracket-admin block of
 * gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx. Pure functions over the structure
 * payload — no React — so the details page and the bracket tab can share them.
 */
import { TournamentFormat } from '../types/tournament';
import type { SwapTeam } from '../components/modals/SwapBracketModal';
import type { TournamentStage } from '../types/bracket';

/**
 * Backend MatchStatus: Pending=1, Scheduled=2, Live=3, Completed=4, NoShow=5. A fixture is
 * "done" once it's Completed or closed as a no-show — anything below still has to be played.
 */
export const isMatchDecided = (m: any) => {
    const status = Number(m?.status ?? m?.Status);
    return status === 4 || status === 5;
};

/** Every match in a stage, whether it hangs off rounds (brackets) or groups (group/league/Swiss). */
export const stageMatches = (stage: any): any[] => [
    ...(stage?.rounds ?? []).flatMap((r: any) => r?.matches ?? []),
    ...(stage?.groups ?? []).flatMap((g: any) => g?.matches ?? []),
];

/**
 * Stages come back in play order (groups → play-in → knockout), so always landing on index 0
 * meant a Groups+Bracket tournament whose group phase is over still opened on the finished
 * groups table with the live bracket a tap away. Pick the first stage that still has matches
 * left to play; once everything is decided, fall back to the last stage that has content
 * (the final bracket) rather than the groups it started from.
 *
 * Stages with no matches yet are skipped — a knockout stage exists in the structure before the
 * groups finish, and jumping to its empty "waiting for the previous stage" state would be worse
 * than showing the groups still being played.
 */
export const pickDefaultStageIndex = (stages: any[]): number => {
    let lastWithContent = 0;
    for (let i = 0; i < stages.length; i++) {
        const stage = stages[i];
        const matches = stageMatches(stage);
        if (matches.length === 0) continue;
        // A double-elim losers bracket (StageType 5) is a side branch — the title is decided in
        // the winners bracket, so it's never the right stage to land a finished tournament on.
        if (Number(stage?.type ?? stage?.Type) !== 5) lastWithContent = i;
        if (matches.some((m) => !isMatchDecided(m))) return i;
    }
    return lastWithContent;
};

/**
 * Formats where the organiser actually has an opening arrangement to choose (mirrors
 * BracketService.SupportedSeedingModes). League and Swiss only ever draw at random, so they skip
 * the picker and generate straight away.
 */
export const SEEDING_CHOICE_FORMATS: number[] = [
    TournamentFormat.SingleElimination,
    TournamentFormat.DoubleElimination,
    TournamentFormat.GroupStageWithKnockout,
];

const stageTypeOf = (s: any) => s.type ?? s.Type;

/**
 * What the Reset / Draw Bracket controls need to know about a Groups+Bracket tournament.
 * Ported from `renderBracketAdminActions` — the same rules, minus the rendering.
 */
export interface KnockoutState {
    hasGroupStage: boolean;
    /** Every knockout match across single-elim, DE winners and DE losers stages. */
    knockoutMatches: any[];
    knockoutDrawn: boolean;
    anyKnockoutPlayed: boolean;
    groupComplete: boolean;
}

export function readKnockoutState(stages: TournamentStage[]): KnockoutState {
    const hasGroupStage = stages.some(s => stageTypeOf(s) === 1); // StageType.GroupStage

    // Knockout stages: SingleEliminationBracket (3), DE Winners Bracket (4), DE Losers Bracket (5).
    // Include LB so a played LB fixture on a DE tournament also disables Reset.
    const knockoutMatches = stages
        .filter((s: any) => stageTypeOf(s) === 3 || stageTypeOf(s) === 4 || stageTypeOf(s) === 5)
        .flatMap((s: any) => (s.rounds ?? s.Rounds ?? []).flatMap((r: any) => r.matches ?? r.Matches ?? []));

    // Any 2-sided knockout match past Pending — Live (3), Completed (4) or NoShow (5) — means the
    // result is either in flight or already recorded, so a reset would silently discard it. Byes
    // have one side null and hold a Completed status from the draw; excluding them via home/away
    // guards keeps the button live right after a fresh draw. Backend enforces the same rule.
    const anyKnockoutPlayed = knockoutMatches.some((m: any) => {
        const home = m.home ?? m.Home;
        const away = m.away ?? m.Away;
        const st = m.status ?? m.Status;
        return home && away && (st === 3 || st === 4 || st === 5);
    });

    const groupStage = stages.find((s: any) => stageTypeOf(s) === 1);
    const groupMatches = ((groupStage as any)?.groups ?? (groupStage as any)?.Groups ?? [])
        .flatMap((g: any) => g.matches ?? g.Matches ?? []);
    // NoShow (5) counts as played-out here: nobody is ever going to play that fixture, so it must
    // not hold the group stage open and hide the Draw Bracket button (the backend's own
    // round-completion check treats NoShow as terminal).
    const groupComplete = groupMatches.length > 0
        && groupMatches.every((m: any) => { const st = m.status ?? m.Status; return st === 3 || st === 4 || st === 5; });

    return {
        hasGroupStage,
        knockoutMatches,
        knockoutDrawn: knockoutMatches.length > 0,
        anyKnockoutPlayed,
        groupComplete,
    };
}

/**
 * First-round knockout teams a manual swap can touch: both teams of an unplayed real match, plus
 * teams sitting on a bye (the backend re-seeds those via a regenerate). Played real matches are
 * excluded — the swap only works before play.
 */
export function getSwappableBracketTeams(stages: TournamentStage[]): SwapTeam[] {
    const out: SwapTeam[] = [];
    const seen = new Set<string>();
    const add = (p: any) => {
        const pid = p?.participantId ?? p?.ParticipantId;
        if (!pid || seen.has(pid)) return;
        seen.add(pid);
        out.push({ id: pid, name: p.teamName ?? p.username ?? p.Username ?? p.name ?? 'Team', seed: p.seed ?? p.Seed });
    };
    stages
        .filter((s: any) => stageTypeOf(s) === 3 || stageTypeOf(s) === 4) // single-elim / DE winners bracket
        .forEach((s: any) => (s.rounds ?? s.Rounds ?? []).forEach((r: any) => (r.matches ?? r.Matches ?? []).forEach((m: any) => {
            const round = m.round ?? m.Round ?? 1;
            if (round !== 1) return;
            const status = m.status ?? m.Status;
            const home = m.home ?? m.Home;
            const away = m.away ?? m.Away;
            if (home && away) {
                if (status === 3 || status === 4) return; // real match already played
                add(home);
                add(away);
            } else {
                add(home ?? away); // bye — include the lone team
            }
        })));
    return out;
}
