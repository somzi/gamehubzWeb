import type { MatchOverviewDto } from '../types/dashboard';
import { parseUtcDate } from './utils';

function timestamp(value?: string | null) {
    if (!value) return Number.POSITIVE_INFINITY;
    const time = parseUtcDate(value).getTime();
    return Number.isFinite(time) ? time : Number.POSITIVE_INFINITY;
}

/** Preserve the home endpoint's buckets, without mutating cached rows or inventing dates. */
export function homeOverview(matches: MatchOverviewDto[], now: number) {
    const open = matches.filter(match => !match.isRoundLocked);
    const compareDeadline = (a: MatchOverviewDto, b: MatchOverviewDto) => {
        const first = timestamp(a.roundDeadline), second = timestamp(b.roundDeadline);
        return first === second ? 0 : first - second;
    };
    const attention = open.filter(match => !match.scheduledTime).sort(compareDeadline);
    const scheduled = open.filter(match => !!match.scheduledTime).sort((a, b) => {
        const first = timestamp(a.scheduledTime), second = timestamp(b.scheduledTime);
        return first === second ? compareDeadline(a, b) : first - second;
    });
    // A pending check-in takes priority, including a match that has just started.
    const ready = scheduled.find(match => {
        const state = match.checkIn;
        if (!state?.enabled || state.isHome == null) return false;
        const mine = state.isHome ? state.homeCheckedInOn : state.awayCheckedInOn;
        const deadline = timestamp(state.checkInDeadline);
        return !mine && Number.isFinite(deadline) && (!state.checkInOpensAt || timestamp(state.checkInOpensAt) <= now) && deadline > now;
    });
    const next = ready ?? scheduled.find(match => Number.isFinite(timestamp(match.scheduledTime)) && timestamp(match.scheduledTime) >= now);
    return { attention, scheduled, next };
}
