import { useCallback, useEffect, useMemo, useState } from 'react';
import { TEAM_TOURNAMENT_FORMATS, TournamentFormat } from '../../../types/tournament';
import {
    FORMAT_GROUP_OPTIONS,
    REGION_MAPPING,
    dateTimeLocalToISO,
    durationToMinutes,
    minutesToDuration,
    resolveRegionKey,
    toDateTimeLocalValue,
} from './tournamentFormShared';
import type { FormatGroup, TournamentFormMode } from './tournamentFormShared';

/**
 * The single form model behind both CreateTournamentModal and EditTournamentModal.
 *
 * The two mobile modals keep ~35 useState hooks each, duplicated almost line for line; the only
 * genuine differences are the prefill, which fields lock once a tournament exists, how the format
 * picker is presented, and the submit call. Everything else — derived values, validation, payload
 * — lives here once and takes `mode` where the two really diverge.
 */

export interface TournamentFormValues {
    // Basics
    hubId: string;
    name: string;
    maxPlayers: string;
    /** TournamentFormat as a string, exactly as the mobile modals hold it. */
    format: string;
    groupsCount: string;
    qualifiersPerGroup: string;
    swissRounds: string;
    /** '0' = pure Swiss (winner by standings). */
    swissKnockout: string;
    /** Empty = every knockout slot is a direct berth (no play-in). */
    swissDirect: string;
    /** '1' = single, '2' = double elimination for the Groups+Bracket / Swiss knockout phase. */
    knockoutType: string;
    // Description & rules
    description: string;
    rules: string;
    // Players & access
    isTeamTournament: boolean;
    teamSize: string;
    allowReserves: boolean;
    maxReserves: string;
    teamWinCondition: string;
    scopeMode: 'region' | 'country';
    /** Create allows several (only the first is sent); edit holds exactly one. */
    regions: string[];
    countries: string[];
    isExclusive: boolean;
    // Match settings
    requireResultApproval: boolean;
    hasThirdPlaceMatch: boolean;
    doubleRoundRobin: boolean;
    roundDurationValue: string;
    roundDurationUnit: string;
    // Schedule — both hold a local "YYYY-MM-DDTHH:mm" (the datetime-local value)
    startDate: string;
    registrationDeadline: string;
    // Prize
    prize: string;
    prizeCurrency: string;
}

/** Create-mode defaults, matching the mobile useState initializers one for one. */
export const CREATE_FORM_DEFAULTS: TournamentFormValues = {
    hubId: '',
    name: '',
    maxPlayers: '',
    format: String(TournamentFormat.SingleElimination),
    groupsCount: '4',
    qualifiersPerGroup: '2',
    swissRounds: '',
    swissKnockout: '0',
    swissDirect: '',
    knockoutType: '1',
    description: '',
    rules: '',
    isTeamTournament: false,
    teamSize: '',
    allowReserves: false,
    maxReserves: '',
    teamWinCondition: '0',
    scopeMode: 'region',
    regions: ['global'],
    countries: [],
    isExclusive: false,
    requireResultApproval: false,
    hasThirdPlaceMatch: false,
    doubleRoundRobin: false,
    roundDurationValue: '',
    roundDurationUnit: 'Minutes',
    startDate: '',
    registrationDeadline: '',
    prize: '',
    prizeCurrency: '1',
};

/**
 * Edit-mode prefill. Reads both casings for every flag, as the mobile modal does — the overview
 * endpoint has shipped camelCase and PascalCase over time.
 */
export function tournamentToFormValues(tournament: Record<string, any> | null | undefined): TournamentFormValues {
    const t = tournament ?? {};
    const countries: string[] = Array.isArray(t.countries ?? t.Countries) ? (t.countries ?? t.Countries) : [];
    const duration = minutesToDuration(t.roundDurationMinutes ?? t.RoundDurationMinutes);

    return {
        hubId: t.hubId || t.HubId || '',
        name: t.name || t.Name || '',
        maxPlayers: String((t.maxPlayers ?? t.MaxPlayers) || ''),
        format: String((t.format ?? t.Format) !== undefined ? (t.format ?? t.Format) : TournamentFormat.SingleElimination),
        groupsCount: String((t.groupsCount ?? t.GroupsCount) || '4'),
        qualifiersPerGroup: String((t.qualifiersPerGroup ?? t.QualifiersPerGroup) || '2'),
        swissRounds: (t.swissRoundsCount ?? t.SwissRoundsCount) ? String(t.swissRoundsCount ?? t.SwissRoundsCount) : '',
        swissKnockout: String((t.swissKnockoutQualifiers ?? t.SwissKnockoutQualifiers) || '0'),
        swissDirect: (t.swissDirectQualifiers ?? t.SwissDirectQualifiers) != null
            ? String(t.swissDirectQualifiers ?? t.SwissDirectQualifiers)
            : '',
        knockoutType: String((t.knockoutEliminationType ?? t.KnockoutEliminationType) || '1'),
        description: t.description || t.Description || '',
        rules: t.rules || t.Rules || '',
        isTeamTournament: Boolean(t.isTeamTournament ?? t.IsTeamTournament),
        teamSize: String((t.teamSize ?? t.TeamSize) ?? ''),
        allowReserves: Boolean(t.allowReserves ?? t.AllowReserves),
        maxReserves: String((t.maxReserves ?? t.MaxReserves) ?? ''),
        teamWinCondition: String((t.teamWinCondition ?? t.TeamWinCondition) ?? '0'),
        scopeMode: countries.length > 0 ? 'country' : 'region',
        regions: [resolveRegionKey(t.region ?? t.Region)],
        countries,
        isExclusive: Boolean(t.isExclusive ?? t.IsExclusive),
        requireResultApproval: Boolean(t.requireResultApproval ?? t.RequireResultApproval),
        hasThirdPlaceMatch: Boolean(t.hasThirdPlaceMatch ?? t.HasThirdPlaceMatch),
        doubleRoundRobin: Boolean(t.doubleRoundRobin ?? t.DoubleRoundRobin),
        roundDurationValue: duration.value,
        roundDurationUnit: duration.unit,
        startDate: toDateTimeLocalValue(t.startDate ?? t.StartDate),
        registrationDeadline: toDateTimeLocalValue(t.registrationDeadline ?? t.RegistrationDeadline),
        prize: String((t.prize ?? t.Prize) || ''),
        prizeCurrency: String((t.prizeCurrency ?? t.PrizeCurrency) || '1'),
    };
}

export interface TournamentFormDerived {
    formatGroup: FormatGroup;
    isSwiss: boolean;
    isLeagueOrGroup: boolean;
    isGroupsBracket: boolean;
    /** Bracket entrants: players for solo, teams for team tournaments. */
    participantCount: number;
    swissKnockoutSize: number;
    swissDirectCount: number;
    swissPlayInPlayers: number;
    groupsTotalQualifiers: number;
    showKnockoutTypeToggle: boolean;
    /** '1' | '2' — for a pure Bracket in create mode the choice IS the format. */
    currentElimType: '1' | '2';
    usesDoubleElimBracket: boolean;
    canShowThirdPlace: boolean;
    showRoundDuration: boolean;
}

function computeDerived(mode: TournamentFormMode, v: TournamentFormValues): TournamentFormDerived {
    // Map format → user-facing group key (create's collapsed picker).
    const formatGroup: FormatGroup =
        v.format === String(TournamentFormat.League) ? 'league' :
        (v.format === String(TournamentFormat.SingleElimination)
            || v.format === String(TournamentFormat.DoubleElimination)) ? 'bracket' :
        v.format === String(TournamentFormat.GroupStageWithKnockout) ? 'groups-bracket' :
        v.format === String(TournamentFormat.Swiss) ? 'swiss' :
        'bracket';

    const isSwiss = v.format === String(TournamentFormat.Swiss);
    const isGroupsBracket = v.format === String(TournamentFormat.GroupStageWithKnockout);
    const isLeagueOrGroup = v.format === String(TournamentFormat.League) || isGroupsBracket;

    const maxPlayersNum = parseInt(v.maxPlayers);
    const teamSizeNum = parseInt(v.teamSize);
    const participantCount = v.isTeamTournament
        ? (teamSizeNum > 0 && maxPlayersNum ? Math.floor(maxPlayersNum / teamSizeNum) : 0)
        : (maxPlayersNum || 0);

    const swissKnockoutSize = isSwiss ? parseInt(v.swissKnockout) || 0 : 0;
    // Empty direct input = every knockout slot is a direct berth (no play-in).
    const swissDirectCount = v.swissKnockout !== '0' && v.swissDirect !== ''
        ? parseInt(v.swissDirect)
        : swissKnockoutSize;
    const swissPlayInPlayers = swissKnockoutSize > 0 && swissDirectCount < swissKnockoutSize
        ? 2 * (swissKnockoutSize - swissDirectCount)
        : 0;

    const groupsTotalQualifiers = (parseInt(v.groupsCount) || 0) * (parseInt(v.qualifiersPerGroup) || 0);

    // The knockout needs >= 4 bracket slots for a real losers bracket, so Groups+Bracket / Swiss
    // gate the toggle on that. Create also shows it for a pure Bracket, where it picks between
    // SingleElim and DoubleElim; edit lists those as separate formats instead, so it doesn't.
    const showKnockoutTypeToggle =
        (mode === 'create' && formatGroup === 'bracket') ||
        (isGroupsBracket && groupsTotalQualifiers >= 4) ||
        (isSwiss && swissKnockoutSize >= 4);

    const currentElimType: '1' | '2' = mode === 'create' && formatGroup === 'bracket'
        ? (v.format === String(TournamentFormat.DoubleElimination) ? '2' : '1')
        : (v.knockoutType === '2' ? '2' : '1');

    // Third place exists whenever the run ends in a single-elimination bracket with real
    // semi-finals. League never has a bracket, a double-elimination bracket decides 3rd via the
    // losers bracket final, and pure Swiss crowns the winner straight from the standings.
    const thirdPlaceEntrants =
        isGroupsBracket ? groupsTotalQualifiers :
        isSwiss ? swissKnockoutSize :
        participantCount;
    const usesDoubleElimBracket = mode === 'create' && formatGroup === 'bracket'
        ? v.format === String(TournamentFormat.DoubleElimination)
        : v.format === String(TournamentFormat.DoubleElimination) || (showKnockoutTypeToggle && v.knockoutType === '2');
    const canShowThirdPlace =
        v.format !== String(TournamentFormat.League) && !usesDoubleElimBracket && thirdPlaceEntrants > 2;

    return {
        formatGroup,
        isSwiss,
        isLeagueOrGroup,
        isGroupsBracket,
        participantCount,
        swissKnockoutSize,
        swissDirectCount,
        swissPlayInPlayers,
        groupsTotalQualifiers,
        showKnockoutTypeToggle,
        currentElimType,
        usesDoubleElimBracket,
        canShowThirdPlace,
        showRoundDuration: isLeagueOrGroup || isSwiss,
    };
}

export interface TournamentFormApi {
    values: TournamentFormValues;
    derived: TournamentFormDerived;
    set: <K extends keyof TournamentFormValues>(key: K, value: TournamentFormValues[K]) => void;
    /** Replace every value at once (open / prop change re-sync). */
    reset: (next: TournamentFormValues) => void;
    /** Create's collapsed format picker writes a group key, expanded back to a TournamentFormat. */
    setFormatGroup: (group: string) => void;
    /** Single/Double for the knockout — writes the format itself for a pure Bracket in create. */
    setElimType: (value: '1' | '2') => void;
    /** Create's multi-select region rule: 'global' is exclusive, an empty selection falls back to it. */
    toggleRegion: (value: string) => void;
    toggleCountry: (code: string) => void;
}

export function useTournamentForm(mode: TournamentFormMode, initial: TournamentFormValues): TournamentFormApi {
    const [values, setValues] = useState<TournamentFormValues>(initial);

    const set = useCallback(<K extends keyof TournamentFormValues>(key: K, value: TournamentFormValues[K]) => {
        setValues(prev => (prev[key] === value ? prev : { ...prev, [key]: value }));
    }, []);

    const reset = useCallback((next: TournamentFormValues) => setValues(next), []);

    const derived = useMemo(() => computeDerived(mode, values), [mode, values]);

    const setFormatGroup = useCallback((group: string) => {
        setValues(prev => {
            if (group === 'league') return { ...prev, format: String(TournamentFormat.League) };
            if (group === 'groups-bracket') return { ...prev, format: String(TournamentFormat.GroupStageWithKnockout) };
            if (group === 'swiss') return { ...prev, format: String(TournamentFormat.Swiss) };
            // Switching INTO 'bracket' keeps the current Single/Double choice; otherwise Single.
            if (prev.format !== String(TournamentFormat.SingleElimination)
                && prev.format !== String(TournamentFormat.DoubleElimination)) {
                return { ...prev, format: String(TournamentFormat.SingleElimination) };
            }
            return prev;
        });
    }, []);

    const setElimType = useCallback((value: '1' | '2') => {
        setValues(prev => {
            const isBracket = prev.format === String(TournamentFormat.SingleElimination)
                || prev.format === String(TournamentFormat.DoubleElimination);
            if (mode === 'create' && isBracket) {
                return {
                    ...prev,
                    format: value === '2'
                        ? String(TournamentFormat.DoubleElimination)
                        : String(TournamentFormat.SingleElimination),
                };
            }
            return { ...prev, knockoutType: value };
        });
    }, [mode]);

    const toggleRegion = useCallback((value: string) => {
        setValues(prev => {
            if (value === 'global') return { ...prev, regions: ['global'] };
            let updated = prev.regions.includes('global')
                ? [value]
                : prev.regions.includes(value)
                    ? prev.regions.filter(r => r !== value)
                    : [...prev.regions, value];
            if (updated.length === 0) updated = ['global'];
            return { ...prev, regions: updated };
        });
    }, []);

    const toggleCountry = useCallback((code: string) => {
        setValues(prev => ({
            ...prev,
            countries: prev.countries.includes(code)
                ? prev.countries.filter(c => c !== code)
                : [...prev.countries, code],
        }));
    }, []);

    // Team tournaments only support a subset of formats — snap back to Single Bracket if the
    // current one isn't allowed. Both mobile modals run this effect.
    useEffect(() => {
        if (!values.isTeamTournament) return;
        const allowed = TEAM_TOURNAMENT_FORMATS.some(f => f === Number(values.format));
        if (!allowed) set('format', String(TournamentFormat.SingleElimination));
    }, [values.isTeamTournament, values.format, set]);

    return { values, derived, set, reset, setFormatGroup, setElimType, toggleRegion, toggleCountry };
}

/**
 * Every validation branch of the two mobile modals, in their original order and wording. Returns
 * the error message to show, or null when the form is submittable.
 *
 * `canEditAll` only matters in edit mode: once a tournament has started, the structural fields are
 * locked, so their checks would fire on values the user can't even change.
 */
export function validateTournamentForm(
    mode: TournamentFormMode,
    v: TournamentFormValues,
    d: TournamentFormDerived,
    canEditAll = true,
): string | null {
    if (mode === 'create') {
        if (!v.name || !v.hubId) return 'Tournament name and Hub are required';
    } else if (!v.name.trim()) {
        return 'Tournament name is required';
    }

    if (!v.maxPlayers || isNaN(parseInt(v.maxPlayers)) || parseInt(v.maxPlayers) <= 0) {
        return 'Valid Max Players count is required (must be greater than 0)';
    }

    if (mode === 'create' && v.scopeMode === 'country' && v.countries.length === 0) {
        return 'Please select at least one country for a country-based tournament';
    }

    if (v.isTeamTournament) {
        const allowedTeamFormat = TEAM_TOURNAMENT_FORMATS.some(f => f === Number(v.format));
        // Create checks the sizes first and the format last; edit the other way round. Both end up
        // reporting the same single blocking problem, so the shared order follows edit's.
        if (mode === 'edit' && !allowedTeamFormat) {
            return 'Team tournaments only support Single Bracket, Double Bracket, League, or Groups + Bracket';
        }

        if (mode === 'create' || canEditAll) {
            const ts = parseInt(v.teamSize);
            if (!v.teamSize || isNaN(ts) || ts < 2 || ts > 11) return 'Team size must be between 2 and 11';
            const mp = parseInt(v.maxPlayers);
            if (mp < ts * 2) {
                return `Max Players must be at least ${ts * 2} (Team Size × 2) to allow a minimum of 2 teams`;
            }
            if (v.allowReserves) {
                const mr = parseInt(v.maxReserves);
                if (!v.maxReserves || isNaN(mr) || mr < 1 || mr > 11) return 'Reserves per team must be between 1 and 11';
            }
        }

        if (mode === 'create' && !allowedTeamFormat) {
            return 'Team tournaments only support Single Bracket, Double Bracket, League, or Groups + Bracket';
        }
    }

    if (mode === 'edit' && canEditAll && v.scopeMode === 'country' && v.countries.length === 0) {
        return 'Please select at least one country for a country-based tournament';
    }

    if (v.format === String(TournamentFormat.DoubleElimination) && d.participantCount > 0 && d.participantCount < 4) {
        return 'Double Elimination requires at least 4 players — raise Max Players';
    }

    // Groups + Bracket pads the knockout up to the next power of two with byes (single- and
    // double-elimination alike), so any qualifier count >= 2 works.
    if (v.format === String(TournamentFormat.GroupStageWithKnockout) && d.groupsTotalQualifiers < 2) {
        return 'Groups + Bracket needs at least 2 total qualifiers (Groups × Qualifiers/Group).';
    }

    if (d.isSwiss && d.swissKnockoutSize > 0) {
        if (d.swissKnockoutSize > d.participantCount) {
            return `Knockout qualifiers (${d.swissKnockoutSize}) cannot exceed Max Players (${d.participantCount})`;
        }
        if (isNaN(d.swissDirectCount) || d.swissDirectCount < 0 || d.swissDirectCount > d.swissKnockoutSize) {
            return `Direct qualifiers must be between 0 and ${d.swissKnockoutSize}`;
        }
        if (d.swissPlayInPlayers > 0 && d.swissDirectCount + d.swissPlayInPlayers > d.participantCount) {
            return `Play-in needs ${d.swissDirectCount + d.swissPlayInPlayers} players (${d.swissDirectCount} direct + ${d.swissPlayInPlayers} play-in) but Max Players is ${d.participantCount}`;
        }
    }

    // Only create demands a schedule — an existing tournament already has one.
    if (mode === 'create') {
        if (!v.startDate || !v.registrationDeadline) return 'Please set both Registration Deadline and Start Date';

        const now = new Date();
        const start = new Date(v.startDate.replace(' ', 'T'));
        const deadline = new Date(v.registrationDeadline.replace(' ', 'T'));

        if (deadline < now) return 'Registration deadline cannot be in the past';
        if (start < deadline) return 'Start date cannot be earlier than the registration deadline';
    }

    return null;
}

/**
 * The PascalCase body both modals POST to /api/tournament. The caller adds what only it knows:
 * create wraps the result in `{ ...payload, inputDto, modelSave }`, edit adds `Id` and
 * `AllowStructuralEdits: true`.
 */
export function buildTournamentPayload(
    mode: TournamentFormMode,
    v: TournamentFormValues,
    d: TournamentFormDerived,
    status: number,
): Record<string, unknown> {
    const roundDurationMinutes = d.showRoundDuration
        ? durationToMinutes(v.roundDurationValue, v.roundDurationUnit)
        : null;

    return {
        HubId: v.hubId,
        Name: mode === 'edit' ? v.name.trim() : v.name,
        Description: v.description || '',
        Rules: v.rules || '',
        Status: status,
        MaxPlayers: parseInt(v.maxPlayers) || 0,
        StartDate: dateTimeLocalToISO(v.startDate),
        RegistrationDeadline: dateTimeLocalToISO(v.registrationDeadline),
        // Create parses the prize as a float, edit as an int — kept as-is so neither changes
        // behaviour for existing payloads.
        Prize: (mode === 'create' ? parseFloat(v.prize) : parseInt(v.prize)) || 0,
        PrizeCurrency: parseInt(v.prizeCurrency) || 1,
        Region: REGION_MAPPING[v.regions[0]] ?? 0,
        // Country-scoped when the country tab is active; backend derives Region from the first.
        Countries: v.scopeMode === 'country' ? v.countries : null,
        Format: parseInt(v.format),
        GroupsCount: d.isGroupsBracket ? parseInt(v.groupsCount) : null,
        QualifiersPerGroup: d.isGroupsBracket ? parseInt(v.qualifiersPerGroup) : null,
        SwissRoundsCount: d.isSwiss && v.swissRounds ? parseInt(v.swissRounds) : null,
        SwissKnockoutQualifiers: d.isSwiss && d.swissKnockoutSize > 0 ? d.swissKnockoutSize : null,
        SwissDirectQualifiers: d.isSwiss && d.swissKnockoutSize > 0 && d.swissDirectCount < d.swissKnockoutSize
            ? d.swissDirectCount
            : null,
        // Single (1) / Double (2) elimination for the Groups+Bracket / Swiss knockout phase. Null
        // when not applicable — including a pure Bracket, where the format itself carries it.
        // Backend treats null as single.
        KnockoutEliminationType: d.showKnockoutTypeToggle && !(mode === 'create' && d.formatGroup === 'bracket')
            ? parseInt(v.knockoutType)
            : null,
        RoundDurationMinutes: roundDurationMinutes,
        IsTeamTournament: v.isTeamTournament,
        TeamSize: v.isTeamTournament ? (parseInt(v.teamSize) || null) : null,
        // Bench slots on top of the lineup. Null when the option is off so the backend treats the
        // roster as the lineup, exactly as before reserves existed.
        AllowReserves: v.isTeamTournament ? v.allowReserves : false,
        MaxReserves: v.isTeamTournament && v.allowReserves ? (parseInt(v.maxReserves) || null) : null,
        TeamWinCondition: parseInt(v.teamWinCondition) || 0,
        // Forced off when the current format can't host one so a format switch clears a stale flag.
        HasThirdPlaceMatch: d.canShowThirdPlace ? v.hasThirdPlaceMatch : false,
        RequireResultApproval: v.requireResultApproval,
        IsExclusive: v.isExclusive,
        DoubleRoundRobin: d.isLeagueOrGroup ? v.doubleRoundRobin : false,
    };
}

/** Collapsed-header recaps so a skimmed form still reads at a glance. */
export const FORMAT_GROUP_LABELS: Record<FormatGroup, string> = FORMAT_GROUP_OPTIONS.reduce(
    (acc, o) => ({ ...acc, [o.value]: o.label }),
    {} as Record<FormatGroup, string>,
);
