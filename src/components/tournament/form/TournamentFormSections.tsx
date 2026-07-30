import { Calendar, DollarSign, FileText, Lock, SlidersHorizontal, Trophy, Users } from 'lucide-react';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { CountryPicker } from '../../ui/CountryPicker';
import { SegmentedToggle } from '../../ui/SegmentedToggle';
import { ChipMultiSelect, Field, FormSelect } from './FormPrimitives';
import { COLORS } from '../../../lib/theme';
import { TEAM_LABELS } from '../../../lib/teamConstants';
import { SWISS_KNOCKOUT_OPTIONS, TEAM_TOURNAMENT_FORMATS, TOURNAMENT_FORMAT_OPTIONS } from '../../../types/tournament';
import {
    DURATION_UNIT_OPTIONS,
    FIELD_INPUT,
    FIELD_LABEL,
    FIELD_MULTILINE,
    FORMAT_GROUP_OPTIONS,
    PRIZE_CURRENCY_OPTIONS,
    REGION_OPTIONS,
    TEAM_WIN_CONDITION_OPTIONS,
    YES_NO_OPTIONS,
    formatScheduleSummaryDate,
} from './tournamentFormShared';
import type { TournamentFormMode } from './tournamentFormShared';
import { FORMAT_GROUP_LABELS } from './useTournamentForm';
import type { TournamentFormApi } from './useTournamentForm';

interface TournamentFormSectionsProps {
    mode: TournamentFormMode;
    form: TournamentFormApi;
    /** Edit only — false once the tournament has started; locks every structural field. */
    canEditAll?: boolean;
    /** Edit only — false once registration is closed; the deadline alone stays locked. */
    canEditDeadline?: boolean;
    /** Create only — the hubs the user can create in. */
    hubs?: { id: string; name: string }[];
    isLoadingHubs?: boolean;
    /** Create only — opened from a specific hub, so the picker is fixed. */
    hubLocked?: boolean;
}

/**
 * Every field of gamehubz-mobile's Create/EditTournamentModal, in the mobile order and wording.
 * The differences between the two forms are exactly the props above plus `mode`:
 *
 *  - create shows the hub picker, the Solo/Team switch and a collapsed format list (Bracket +
 *    Single/Double sub-toggle); edit lists the raw formats and locks the team flag.
 *  - edit greys out the structural fields once play has started (`canEditAll`) and the deadline
 *    once registration closed (`canEditDeadline`).
 *
 * On lg the sections lay out in two columns — the mobile form is a single 1000px-tall column, which
 * on a desktop viewport is mostly scrolling.
 */
export function TournamentFormSections({
    mode,
    form,
    canEditAll = true,
    canEditDeadline = true,
    hubs = [],
    isLoadingHubs = false,
    hubLocked = false,
}: TournamentFormSectionsProps) {
    const { values: v, derived: d, set } = form;
    const isCreate = mode === 'create';
    // Create has nothing to lock: the tournament doesn't exist yet.
    const structuralEditable = isCreate || canEditAll;

    const regionLabel = v.regions.includes('global')
        ? 'Global (No Restrictions)'
        : v.regions.length === 1
            ? REGION_OPTIONS.find(r => r.value === v.regions[0])?.label ?? 'Region'
            : `${v.regions.length} Regions Selected`;
    const currencyLabel = PRIZE_CURRENCY_OPTIONS.find(c => c.value === v.prizeCurrency)?.label || 'Currency';
    const formatLabel = isCreate
        ? FORMAT_GROUP_LABELS[d.formatGroup] || 'Select Format'
        : TOURNAMENT_FORMAT_OPTIONS.find(f => f.value === v.format)?.label || 'Select Format';
    const hubLabel = isLoadingHubs
        ? 'Loading hubs...'
        : hubs.length === 0
            ? 'No hubs found'
            : hubs.find(h => h.id === v.hubId)?.name || 'Select Hub';

    // Team tournaments only support a subset of formats, so edit's raw list is filtered to those.
    const formatOptions = v.isTeamTournament
        ? TOURNAMENT_FORMAT_OPTIONS.filter(o => TEAM_TOURNAMENT_FORMATS.some(f => f === Number(o.value)))
        : TOURNAMENT_FORMAT_OPTIONS;

    // Collapsed-header recaps.
    const basicsSummary = [
        v.name.trim() || (isCreate ? 'No name yet' : 'Unnamed'),
        formatLabel,
        v.maxPlayers ? `${v.maxPlayers} players` : null,
    ].filter(Boolean).join(' · ');
    const detailsSummary = (v.description.trim() || v.rules.trim()) ? 'Added' : 'Optional';
    const accessSummary = [
        v.isTeamTournament ? TEAM_LABELS.MODE_TEAM : TEAM_LABELS.MODE_SOLO,
        v.isTeamTournament && v.allowReserves && v.maxReserves ? `+${v.maxReserves} reserves` : null,
        v.scopeMode === 'region'
            ? regionLabel
            : `${v.countries.length} ${v.countries.length === 1 ? 'country' : 'countries'}`,
        v.isExclusive ? 'Exclusive' : null,
    ].filter(Boolean).join(' · ');
    const matchSettingsSummary = [
        v.requireResultApproval ? 'Result approval' : null,
        d.canShowThirdPlace && v.hasThirdPlaceMatch ? 'Third place' : null,
        d.isLeagueOrGroup && v.doubleRoundRobin ? 'Double round robin' : null,
    ].filter(Boolean).join(' · ') || 'Defaults';
    const scheduleSummary = isCreate
        ? (v.startDate && v.registrationDeadline ? `Starts ${v.startDate.replace('T', ' ')}` : 'Not set yet')
        : (v.startDate ? `Starts ${formatScheduleSummaryDate(v.startDate)}` : 'Not set');
    const prizeSummary = isCreate
        ? (v.prize ? `${v.prize} ${currencyLabel}` : 'Optional')
        : (v.prize && v.prize !== '0' ? `${v.prize} ${currencyLabel}` : 'None');

    return (
        <>
            {/* Started tournaments lock structural fields — say so instead of leaving mysteriously
                disabled inputs. */}
            {!isCreate && !canEditAll && (
                <div className="flex flex-row items-start gap-2.5 bg-amber-500/[0.06] border border-amber-500/20 rounded-2xl p-3.5 lg:col-span-2">
                    <Lock size={14} className="text-warning mt-0.5 shrink-0" />
                    <p className="text-xs leading-4 text-[#FCD34D]">
                        The tournament has started — only the description, rules and result approval can still be changed.
                    </p>
                </div>
            )}

            {/* ── Basics: hub, name, size, format ── */}
            <CollapsibleSection icon={<Trophy size={17} />} title="Basics" defaultOpen summary={basicsSummary}>
                <div className="flex flex-col gap-4">
                    {isCreate && (
                        <FormSelect
                            label="Hub"
                            options={hubs.map(h => ({ value: h.id, label: h.name }))}
                            value={v.hubId}
                            onSelect={val => set('hubId', val)}
                            placeholder={hubLabel}
                            isLoading={isLoadingHubs}
                            locked={hubLocked}
                        />
                    )}

                    <Field label="Tournament Name *" htmlFor="tf-name">
                        <input
                            id="tf-name"
                            className={FIELD_INPUT}
                            placeholder="Enter tournament name"
                            value={v.name}
                            disabled={!structuralEditable}
                            onChange={e => set('name', e.target.value)}
                        />
                    </Field>

                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Max Players *" htmlFor="tf-max-players">
                            <input
                                id="tf-max-players"
                                className={FIELD_INPUT}
                                placeholder="e.g. 16"
                                inputMode="numeric"
                                value={v.maxPlayers}
                                disabled={!structuralEditable}
                                onChange={e => set('maxPlayers', e.target.value)}
                            />
                        </Field>
                        {isCreate ? (
                            <FormSelect
                                label="Format"
                                options={FORMAT_GROUP_OPTIONS}
                                value={d.formatGroup}
                                onSelect={form.setFormatGroup}
                                placeholder={formatLabel}
                            />
                        ) : (
                            <FormSelect
                                label="Format"
                                options={formatOptions}
                                value={v.format}
                                onSelect={val => set('format', val)}
                                placeholder={formatLabel}
                                disabled={!canEditAll}
                            />
                        )}
                    </div>

                    {/* Groups + Bracket: groups count and qualifiers-per-group drive the knockout size. */}
                    {d.isGroupsBracket && (
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="Groups Count"
                                htmlFor="tf-groups"
                                hint="How many groups players will be split into."
                            >
                                <input
                                    id="tf-groups"
                                    className={FIELD_INPUT}
                                    placeholder="e.g. 4"
                                    inputMode="numeric"
                                    value={v.groupsCount}
                                    disabled={!structuralEditable}
                                    onChange={e => set('groupsCount', e.target.value)}
                                />
                            </Field>
                            <Field
                                label="Qualifiers / Group"
                                htmlFor="tf-qualifiers"
                                hint="How many players from each group advance to the knockout bracket."
                            >
                                <input
                                    id="tf-qualifiers"
                                    className={FIELD_INPUT}
                                    placeholder="e.g. 2"
                                    inputMode="numeric"
                                    value={v.qualifiersPerGroup}
                                    disabled={!structuralEditable}
                                    onChange={e => set('qualifiersPerGroup', e.target.value)}
                                />
                            </Field>
                        </div>
                    )}

                    {/* Swiss: rounds count + knockout-stage size + optional direct-qualifiers play-in. */}
                    {d.isSwiss && (
                        <div className="flex flex-col gap-4">
                            <div>
                                <div className="grid grid-cols-2 gap-3">
                                    <Field label="Swiss Rounds" htmlFor="tf-swiss-rounds">
                                        <input
                                            id="tf-swiss-rounds"
                                            className={FIELD_INPUT}
                                            placeholder="Auto"
                                            inputMode="numeric"
                                            value={v.swissRounds}
                                            disabled={!structuralEditable}
                                            onChange={e => set('swissRounds', e.target.value)}
                                        />
                                    </Field>
                                    <FormSelect
                                        label="Knockout Stage"
                                        options={SWISS_KNOCKOUT_OPTIONS}
                                        value={v.swissKnockout}
                                        onSelect={val => set('swissKnockout', val)}
                                        placeholder="None"
                                        disabled={!structuralEditable}
                                    />
                                </div>
                                <p className="text-[11px] text-slate-500 mt-2">
                                    Everyone plays every round against opponents on a similar score. Leave rounds empty for the standard count.
                                </p>
                            </div>

                            {d.swissKnockoutSize > 0 && (
                                <Field
                                    label="Direct Qualifiers (optional play-in)"
                                    htmlFor="tf-swiss-direct"
                                    hint={
                                        d.swissPlayInPlayers > 0 && !isNaN(d.swissDirectCount)
                                            ? `Top ${d.swissDirectCount} go straight to the bracket. Standings ${d.swissDirectCount + 1}–${d.swissDirectCount + d.swissPlayInPlayers} play one play-in round (best vs worst) for the remaining ${d.swissKnockoutSize - d.swissDirectCount} spots.`
                                            : `Top ${d.swissKnockoutSize} from the standings are seeded into the bracket (1 vs ${d.swissKnockoutSize}, 2 vs ${d.swissKnockoutSize - 1}, …).`
                                    }
                                >
                                    <input
                                        id="tf-swiss-direct"
                                        className={FIELD_INPUT}
                                        placeholder={`All ${d.swissKnockoutSize} direct — enter fewer to add a play-in`}
                                        inputMode="numeric"
                                        value={v.swissDirect}
                                        disabled={!structuralEditable}
                                        onChange={e => set('swissDirect', e.target.value)}
                                    />
                                </Field>
                            )}
                        </div>
                    )}

                    {/* Bracket / Groups+Bracket / Swiss: Single vs Double elimination for the knockout. */}
                    {d.showKnockoutTypeToggle && (
                        <Field
                            label="Knockout Bracket"
                            hint="Single: one loss and you're out. Double: a losers bracket gives everyone a second chance before elimination."
                        >
                            <SegmentedToggle
                                label="Knockout Bracket"
                                options={[
                                    { value: '1', label: 'Single' },
                                    { value: '2', label: 'Double' },
                                ]}
                                value={d.currentElimType}
                                onChange={val => form.setElimType(val as '1' | '2')}
                                disabled={!structuralEditable}
                            />
                        </Field>
                    )}
                </div>
            </CollapsibleSection>

            {/* ── Description & Rules (always editable) ── */}
            <CollapsibleSection
                icon={<FileText size={17} />}
                title="Description & Rules"
                color="#94A3B8"
                summary={detailsSummary}
            >
                <div className="flex flex-col gap-4">
                    <Field label="Description" htmlFor="tf-description">
                        <textarea
                            id="tf-description"
                            className={FIELD_MULTILINE}
                            placeholder="Describe your tournament..."
                            value={v.description}
                            onChange={e => set('description', e.target.value)}
                        />
                    </Field>
                    <Field label="Rules" htmlFor="tf-rules">
                        <textarea
                            id="tf-rules"
                            className={FIELD_MULTILINE}
                            placeholder={isCreate ? 'Enter tournament rules (e.g., Best of 3...)' : 'Tournament rules...'}
                            value={v.rules}
                            onChange={e => set('rules', e.target.value)}
                        />
                    </Field>
                </div>
            </CollapsibleSection>

            {/* ── Players & Access ── */}
            <CollapsibleSection
                icon={<Users size={17} />}
                title="Players & Access"
                color="#818CF8"
                summary={accessSummary}
            >
                <div className="flex flex-col gap-4">
                    {/* Solo/Team can only be chosen at creation — it is locked forever after. */}
                    {isCreate && (
                        <Field label={TEAM_LABELS.MODE_LABEL}>
                            <SegmentedToggle
                                label={TEAM_LABELS.MODE_LABEL}
                                options={[
                                    { value: 'solo', label: TEAM_LABELS.MODE_SOLO },
                                    { value: 'team', label: TEAM_LABELS.MODE_TEAM },
                                ]}
                                value={v.isTeamTournament ? 'team' : 'solo'}
                                onChange={val => set('isTeamTournament', val === 'team')}
                            />
                        </Field>
                    )}

                    {v.isTeamTournament && (
                        <div className="grid grid-cols-2 gap-3">
                            <Field label={`${TEAM_LABELS.TEAM_SIZE_LABEL} *`} htmlFor="tf-team-size">
                                <input
                                    id="tf-team-size"
                                    className={FIELD_INPUT}
                                    placeholder={TEAM_LABELS.TEAM_SIZE_PLACEHOLDER}
                                    inputMode="numeric"
                                    value={v.teamSize}
                                    disabled={!structuralEditable}
                                    onChange={e => set('teamSize', e.target.value)}
                                />
                            </Field>
                            <FormSelect
                                label="Win Condition"
                                options={TEAM_WIN_CONDITION_OPTIONS}
                                value={v.teamWinCondition}
                                onSelect={val => set('teamWinCondition', val)}
                                placeholder="Select"
                                disabled={!structuralEditable}
                            />
                        </div>
                    )}

                    {/* Reserves: bench slots on top of the lineup, with the captain free to trade a
                        starter for a reserve between rounds. */}
                    {v.isTeamTournament && (
                        <div>
                            <span className={FIELD_LABEL}>Allow Reserves</span>
                            <SegmentedToggle
                                label="Allow Reserves"
                                options={YES_NO_OPTIONS}
                                value={v.allowReserves ? 'yes' : 'no'}
                                onChange={val => set('allowReserves', val === 'yes')}
                                disabled={!structuralEditable}
                            />
                            {v.allowReserves ? (
                                <div className="mt-3">
                                    <label htmlFor="tf-max-reserves" className={FIELD_LABEL}>Reserves Per Team *</label>
                                    <input
                                        id="tf-max-reserves"
                                        className={FIELD_INPUT}
                                        placeholder="e.g. 2"
                                        inputMode="numeric"
                                        value={v.maxReserves}
                                        disabled={!structuralEditable}
                                        onChange={e => set('maxReserves', e.target.value)}
                                    />
                                    <p className="text-[11px] text-slate-500 mt-2">
                                        Extra squad slots on top of the {v.teamSize || 'lineup'} players who play. Teams can
                                        fill anywhere from 0 up to this many — the bench is optional. Captains swap a reserve
                                        in for a starter between rounds, and the reserve always takes that player's exact game.
                                    </p>
                                </div>
                            ) : (
                                <p className="text-[11px] text-slate-500 mt-2">
                                    When OFF, the roster is the lineup — every member plays.
                                </p>
                            )}
                        </div>
                    )}

                    {/* Tournament Scope: region-based or country-based */}
                    <div>
                        <span className={FIELD_LABEL}>Tournament Scope</span>
                        <SegmentedToggle
                            label="Tournament Scope"
                            options={[
                                { value: 'region', label: 'By Region' },
                                { value: 'country', label: 'By Country' },
                            ]}
                            value={v.scopeMode}
                            onChange={val => set('scopeMode', val as 'region' | 'country')}
                            disabled={!structuralEditable}
                        />
                        <div className="mt-3">
                            {v.scopeMode === 'region' ? (
                                // Create picks several regions (only the first is sent, as on mobile);
                                // edit holds exactly one.
                                isCreate ? (
                                    <ChipMultiSelect
                                        options={REGION_OPTIONS}
                                        values={v.regions}
                                        onToggle={form.toggleRegion}
                                    />
                                ) : (
                                    <FormSelect
                                        options={REGION_OPTIONS}
                                        value={v.regions[0]}
                                        onSelect={val => set('regions', [val])}
                                        placeholder={regionLabel}
                                        disabled={!canEditAll}
                                    />
                                )
                            ) : (
                                <CountryPicker
                                    placeholder="Select countries"
                                    multiple
                                    values={v.countries}
                                    onToggle={form.toggleCountry}
                                    locked={!structuralEditable}
                                />
                            )}
                        </div>
                    </div>

                    <Field
                        label="Exclusive Members Only"
                        hint="When ON, only hub members with the Exclusive role (or admins/owner) can see and join this tournament."
                    >
                        <SegmentedToggle
                            label="Exclusive Members Only"
                            options={YES_NO_OPTIONS}
                            value={v.isExclusive ? 'yes' : 'no'}
                            onChange={val => set('isExclusive', val === 'yes')}
                            disabled={!structuralEditable}
                        />
                    </Field>
                </div>
            </CollapsibleSection>

            {/* ── Match Settings ── */}
            <CollapsibleSection
                icon={<SlidersHorizontal size={17} />}
                title="Match Settings"
                color="#38BDF8"
                summary={matchSettingsSummary}
            >
                <div className="flex flex-col gap-4">
                    {/* Approval can be toggled any time — even mid-tournament — since it only affects
                        how future results are confirmed, not the bracket structure. */}
                    <Field
                        label="Require Result Approval"
                        hint={
                            isCreate
                                ? 'When ON, the opposing participant must confirm a reported result. The hub owner or admin can override.'
                                : 'Opponent must confirm a reported result. Owner / admin can override.'
                        }
                    >
                        <SegmentedToggle
                            label="Require Result Approval"
                            options={YES_NO_OPTIONS}
                            value={v.requireResultApproval ? 'yes' : 'no'}
                            onChange={val => set('requireResultApproval', val === 'yes')}
                        />
                    </Field>

                    {/* Third Place Match — hidden for League, double-elim brackets, and pure Swiss */}
                    {d.canShowThirdPlace && (
                        <Field
                            label="Third Place Match"
                            hint={
                                isCreate
                                    ? 'Adds a third place match between the semi-final losers. Skipped if the bracket ends up with fewer than 4 entrants.'
                                    : 'Adds a third place match between the semi-final losers. Skipped if the bracket ends up with fewer than 4 entrants. Takes effect when the bracket is generated.'
                            }
                        >
                            <SegmentedToggle
                                label="Third Place Match"
                                options={YES_NO_OPTIONS}
                                value={v.hasThirdPlaceMatch ? 'yes' : 'no'}
                                onChange={val => set('hasThirdPlaceMatch', val === 'yes')}
                                disabled={!structuralEditable}
                            />
                        </Field>
                    )}

                    {/* Double round robin — every pair plays twice (home + away). League / Groups+Bracket. */}
                    {d.isLeagueOrGroup && (
                        <Field
                            label="Double Round Robin"
                            hint="Every pair plays twice — one home leg and one away leg. Doubles the match count."
                        >
                            <SegmentedToggle
                                label="Double Round Robin"
                                options={YES_NO_OPTIONS}
                                value={v.doubleRoundRobin ? 'yes' : 'no'}
                                onChange={val => set('doubleRoundRobin', val === 'yes')}
                                disabled={!structuralEditable}
                            />
                        </Field>
                    )}

                    {d.showRoundDuration && (
                        <Field
                            label="Round Duration (optional)"
                            hint={isCreate ? 'How long each round stays open before results are due.' : undefined}
                        >
                            <div className="grid grid-cols-2 gap-3">
                                <input
                                    aria-label="Round duration"
                                    className={FIELD_INPUT}
                                    placeholder="e.g. 2"
                                    inputMode="numeric"
                                    value={v.roundDurationValue}
                                    disabled={!structuralEditable}
                                    onChange={e => set('roundDurationValue', e.target.value)}
                                />
                                <FormSelect
                                    options={DURATION_UNIT_OPTIONS}
                                    value={v.roundDurationUnit}
                                    onSelect={val => set('roundDurationUnit', val)}
                                    disabled={!structuralEditable}
                                />
                            </div>
                        </Field>
                    )}
                </div>
            </CollapsibleSection>

            {/* ── Schedule ── */}
            <CollapsibleSection icon={<Calendar size={17} />} title="Schedule" defaultOpen summary={scheduleSummary}>
                <div className="grid grid-cols-2 gap-3">
                    <Field label={isCreate ? 'Reg. Deadline *' : 'Reg. Deadline'} htmlFor="tf-deadline">
                        <input
                            id="tf-deadline"
                            type="datetime-local"
                            className={FIELD_INPUT}
                            value={v.registrationDeadline}
                            disabled={!isCreate && !canEditDeadline}
                            onChange={e => set('registrationDeadline', e.target.value)}
                        />
                    </Field>
                    <Field label={isCreate ? 'Start Date *' : 'Start Date'} htmlFor="tf-start">
                        <input
                            id="tf-start"
                            type="datetime-local"
                            className={FIELD_INPUT}
                            value={v.startDate}
                            disabled={!structuralEditable}
                            onChange={e => set('startDate', e.target.value)}
                        />
                    </Field>
                </div>
                <p className="text-[11px] text-slate-500 mt-2">Times are shown in your local timezone</p>
            </CollapsibleSection>

            {/* ── Prize Pool ── */}
            <CollapsibleSection
                icon={<DollarSign size={17} />}
                title="Prize Pool"
                color={COLORS.warning}
                summary={prizeSummary}
            >
                <div className="flex flex-row gap-3">
                    <Field label="Amount" htmlFor="tf-prize" className="flex-1">
                        <input
                            id="tf-prize"
                            className={FIELD_INPUT}
                            placeholder={isCreate ? 'e.g. 500' : 'Amount'}
                            inputMode="numeric"
                            value={v.prize}
                            disabled={!structuralEditable}
                            onChange={e => set('prize', e.target.value)}
                        />
                    </Field>
                    <FormSelect
                        label="Currency"
                        options={PRIZE_CURRENCY_OPTIONS}
                        value={v.prizeCurrency}
                        onSelect={val => set('prizeCurrency', val)}
                        placeholder={currencyLabel}
                        disabled={!structuralEditable}
                        className="w-32 shrink-0"
                    />
                </div>
            </CollapsibleSection>
        </>
    );
}
