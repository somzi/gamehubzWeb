import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, DollarSign, FileText, Lock, LockOpen, SlidersHorizontal, Trophy, Users, X } from 'lucide-react';
import { CollapsibleSection } from '../../ui/CollapsibleSection';
import { CountryPicker } from '../../ui/CountryPicker';
import { SegmentedToggle } from '../../ui/SegmentedToggle';
import { MatchFormatPicker } from '../../match/MatchFormatPicker';
import { ChipMultiSelect, Field, FormSelect } from './FormPrimitives';
import { COLORS } from '../../../lib/theme';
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
import type { TournamentFormApi } from './useTournamentForm';

interface TournamentFormSectionsProps {
    mode: TournamentFormMode;
    form: TournamentFormApi;
    /** Edit only — false once the tournament has started; locks every structural field. */
    canEditAll?: boolean;
    /** Edit only — false once registration is closed; the deadline alone stays locked. */
    canEditDeadline?: boolean;
    /**
     * Edit only — a tournament still waiting for its scheduled registration opening. The only state
     * in which the opening time can be moved; once registration is live the field is history.
     */
    isScheduled?: boolean;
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
 *    once registration closed (`canEditDeadline`). The series format stays editable throughout:
 *    matches already reported keep the format they were played under.
 *
 * On lg the sections lay out in two columns — the mobile form is a single 1000px-tall column, which
 * on a desktop viewport is mostly scrolling.
 */
export function TournamentFormSections({
    mode,
    form,
    canEditAll = true,
    canEditDeadline = true,
    isScheduled = false,
    hubs = [],
    isLoadingHubs = false,
    hubLocked = false,
}: TournamentFormSectionsProps) {
    const { t } = useTranslation('tournament');
    const { t: tTeam } = useTranslation('team');
    const { t: tw } = useTranslation('web');
    const { values: v, derived: d, set } = form;
    const isCreate = mode === 'create';
    // Create has nothing to lock: the tournament doesn't exist yet.
    const structuralEditable = isCreate || canEditAll;

    // Labels resolved per render rather than at module scope, so switching language re-renders them.
    const yesNoOptions = useMemo(() => YES_NO_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) })), [t]);
    const regionOptions = useMemo(() => REGION_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) })), [t]);
    const durationUnitOptions = useMemo(() => DURATION_UNIT_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) })), [t]);
    const teamWinConditionOptions = useMemo(
        () => TEAM_WIN_CONDITION_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) })), [t]);
    const formatGroupOptions = useMemo(() => FORMAT_GROUP_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) })), [t]);
    const tournamentFormatOptions = useMemo(
        () => TOURNAMENT_FORMAT_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) })), [t]);
    const swissKnockoutOptions = useMemo(
        () => SWISS_KNOCKOUT_OPTIONS.map(o => ({ value: o.value, label: t(o.labelKey) })), [t]);

    const regionLabel = v.regions.includes('global')
        ? t('scope.global')
        : v.regions.length === 1
            ? regionOptions.find(r => r.value === v.regions[0])?.label ?? t('form.region')
            : t('form.regionsSelected', { count: v.regions.length });
    const currencyLabel = PRIZE_CURRENCY_OPTIONS.find(c => c.value === v.prizeCurrency)?.label || t('form.currency');
    const formatLabel = isCreate
        ? formatGroupOptions.find(f => f.value === d.formatGroup)?.label || t('form.selectFormat')
        : tournamentFormatOptions.find(f => f.value === v.format)?.label || t('form.selectFormat');
    const hubLabel = isLoadingHubs
        ? t('form.loadingHubs')
        : hubs.length === 0
            ? t('form.noHubsFound')
            : hubs.find(h => h.id === v.hubId)?.name || t('form.selectHub');

    // Team tournaments only support a subset of formats, so edit's raw list is filtered to those.
    const formatOptions = v.isTeamTournament
        ? tournamentFormatOptions.filter(o => TEAM_TOURNAMENT_FORMATS.some(f => f === Number(o.value)))
        : tournamentFormatOptions;

    // What the phase before a separate knockout is called, for the format labels.
    const firstPhaseLabel = d.isSwiss ? t('form.swissRounds') : t('form.groupStage');

    // Collapsed-header recaps.
    const basicsSummary = [
        v.name.trim() || (isCreate ? t('form.summaryNoName') : t('form.summaryUnnamed')),
        formatLabel,
        v.maxPlayers ? t('form.summaryPlayers', { count: Number(v.maxPlayers) }) : null,
    ].filter(Boolean).join(' · ');
    const detailsSummary = (v.description.trim() || v.rules.trim()) ? t('form.summaryAdded') : t('form.summaryOptional');
    const accessSummary = [
        v.isTeamTournament ? tTeam('modeTeam') : tTeam('modeSolo'),
        v.isTeamTournament && v.allowReserves && v.maxReserves ? t('form.summaryReserves', { count: Number(v.maxReserves) }) : null,
        v.scopeMode === 'region' ? regionLabel : t('form.summaryCountries', { count: v.countries.length }),
        v.isExclusive ? t('form.summaryExclusive') : null,
    ].filter(Boolean).join(' · ');
    const matchSettingsSummary = [
        v.bestOf > 1
            ? `Bo${v.bestOf} · ${v.seriesWinCondition === 1 ? t('form.summaryTotalScore') : t('form.summaryGamesWon')}`
            : t('form.summarySingleGame'),
        v.requireResultApproval ? t('form.summaryResultApproval') : null,
        v.allowScheduleOutsideApp ? null : t('form.summaryCalendarOnly'),
        d.canShowThirdPlace && v.hasThirdPlaceMatch ? t('form.summaryThirdPlace') : null,
        d.isLeagueOrGroup && v.doubleRoundRobin ? t('form.summaryDoubleRoundRobin') : null,
    ].filter(Boolean).join(' · ') || t('form.summaryDefaults');
    const scheduleSummary = isCreate
        ? (v.startDate && v.registrationDeadline
            ? (v.registrationOpensAt
                ? t('form.summaryOpensStarts', {
                    opens: formatScheduleSummaryDate(v.registrationOpensAt),
                    starts: formatScheduleSummaryDate(v.startDate),
                })
                : t('form.summaryStarts', { starts: formatScheduleSummaryDate(v.startDate) }))
            : t('form.summaryNotSet'))
        : (v.startDate
            ? (isScheduled && v.registrationOpensAt
                ? t('form.summaryOpensAt', { opens: formatScheduleSummaryDate(v.registrationOpensAt) })
                : t('form.summaryStartsAt', { starts: formatScheduleSummaryDate(v.startDate) }))
            : t('form.summaryNotSetShort'));
    const prizeSummary = isCreate
        ? (v.prize ? `${v.prize} ${currencyLabel}` : t('form.summaryOptional'))
        : (v.prize && v.prize !== '0' ? `${v.prize} ${currencyLabel}` : t('form.none'));

    // The opening field only exists while it can do something: always on create, and on edit only
    // for a tournament still waiting to open.
    const showOpensField = isCreate || isScheduled;

    return (
        <>
            {/* Started tournaments lock structural fields — say so instead of leaving mysteriously
                disabled inputs. */}
            {!isCreate && !canEditAll && (
                <div className="flex flex-row items-start gap-2.5 bg-amber-500/[0.06] border border-amber-500/20 rounded-xl p-3.5 lg:col-span-2">
                    <Lock size={14} className="text-warning mt-0.5 shrink-0" />
                    <p className="text-xs leading-4 text-warning">{tw('tournamentForm.lockedNotice')}</p>
                </div>
            )}

            {/* ── Basics: hub, name, size, format ── */}
            <CollapsibleSection icon={<Trophy size={17} />} title={t('form.sectionBasicInfo')} defaultOpen summary={basicsSummary}>
                <div className="flex flex-col gap-4">
                    {isCreate && (
                        <FormSelect
                            label={t('form.hub')}
                            options={hubs.map(h => ({ value: h.id, label: h.name }))}
                            value={v.hubId}
                            onSelect={val => set('hubId', val)}
                            placeholder={hubLabel}
                            isLoading={isLoadingHubs}
                            locked={hubLocked}
                        />
                    )}

                    <Field label={t('form.name')} htmlFor="tf-name">
                        <input
                            id="tf-name"
                            className={FIELD_INPUT}
                            placeholder={t('form.namePlaceholder')}
                            value={v.name}
                            disabled={!structuralEditable}
                            onChange={e => set('name', e.target.value)}
                        />
                    </Field>

                    <div className="grid grid-cols-2 gap-3">
                        <Field label={t('form.maxPlayers')} htmlFor="tf-max-players">
                            <input
                                id="tf-max-players"
                                className={FIELD_INPUT}
                                placeholder={t('form.egMaxPlayers')}
                                inputMode="numeric"
                                value={v.maxPlayers}
                                disabled={!structuralEditable}
                                onChange={e => set('maxPlayers', e.target.value)}
                            />
                        </Field>
                        {isCreate ? (
                            <FormSelect
                                label={t('form.format')}
                                options={formatGroupOptions}
                                value={d.formatGroup}
                                onSelect={form.setFormatGroup}
                                placeholder={formatLabel}
                            />
                        ) : (
                            <FormSelect
                                label={t('form.format')}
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
                            <Field label={t('form.groupsCount')} htmlFor="tf-groups" hint={t('form.groupsCountHint')}>
                                <input
                                    id="tf-groups"
                                    className={FIELD_INPUT}
                                    placeholder={t('form.egGroups')}
                                    inputMode="numeric"
                                    value={v.groupsCount}
                                    disabled={!structuralEditable}
                                    onChange={e => set('groupsCount', e.target.value)}
                                />
                            </Field>
                            <Field label={t('form.qualifiersPerGroup')} htmlFor="tf-qualifiers" hint={t('form.qualifiersPerGroupHint')}>
                                <input
                                    id="tf-qualifiers"
                                    className={FIELD_INPUT}
                                    placeholder={t('form.egQualifiers')}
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
                                    <Field label={t('form.swissRounds')} htmlFor="tf-swiss-rounds">
                                        <input
                                            id="tf-swiss-rounds"
                                            className={FIELD_INPUT}
                                            placeholder={t('form.swissRoundsPlaceholder')}
                                            inputMode="numeric"
                                            value={v.swissRounds}
                                            disabled={!structuralEditable}
                                            onChange={e => set('swissRounds', e.target.value)}
                                        />
                                    </Field>
                                    <FormSelect
                                        label={t('form.knockoutStage')}
                                        options={swissKnockoutOptions}
                                        value={v.swissKnockout}
                                        onSelect={val => set('swissKnockout', val)}
                                        placeholder={t('form.none')}
                                        disabled={!structuralEditable}
                                    />
                                </div>
                                <p className="text-[11px] text-ink-4 mt-2">{t('form.swissRoundsHint')}</p>
                            </div>

                            {d.swissKnockoutSize > 0 && (
                                <Field
                                    label={t('form.directQualifiers')}
                                    htmlFor="tf-swiss-direct"
                                    hint={
                                        d.swissPlayInPlayers > 0 && !isNaN(d.swissDirectCount)
                                            ? t(isCreate ? 'form.swissPlayInHint' : 'form.swissPlayInHintShort', {
                                                direct: d.swissDirectCount,
                                                from: d.swissDirectCount + 1,
                                                to: d.swissDirectCount + d.swissPlayInPlayers,
                                                spots: d.swissKnockoutSize - d.swissDirectCount,
                                            })
                                            : t('form.swissDirectHint', { size: d.swissKnockoutSize, second: d.swissKnockoutSize - 1 })
                                    }
                                >
                                    <input
                                        id="tf-swiss-direct"
                                        className={FIELD_INPUT}
                                        placeholder={t('form.directQualifiersPlaceholder', { count: d.swissKnockoutSize })}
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
                        <Field label={t('form.knockoutBracket')} hint={t('form.knockoutHint')}>
                            <SegmentedToggle
                                label={t('form.knockoutBracket')}
                                options={[
                                    { value: '1', label: t('form.single') },
                                    { value: '2', label: t('form.double') },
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
                title={t('form.sectionDescriptionRules')}
                color="rgb(var(--ink-3))"
                summary={detailsSummary}
            >
                <div className="flex flex-col gap-4">
                    <Field label={t('form.description')} htmlFor="tf-description">
                        <textarea
                            id="tf-description"
                            className={FIELD_MULTILINE}
                            placeholder={t('form.descriptionPlaceholder')}
                            value={v.description}
                            onChange={e => set('description', e.target.value)}
                        />
                    </Field>
                    <Field label={t('form.rules')} htmlFor="tf-rules">
                        <textarea
                            id="tf-rules"
                            className={FIELD_MULTILINE}
                            placeholder={isCreate ? t('form.rulesPlaceholder') : t('form.rulesPlaceholderShort')}
                            value={v.rules}
                            onChange={e => set('rules', e.target.value)}
                        />
                    </Field>
                </div>
            </CollapsibleSection>

            {/* ── Players & Access ── */}
            <CollapsibleSection
                icon={<Users size={17} />}
                title={t('form.sectionPlayersAccess')}
                color="rgb(var(--info))"
                summary={accessSummary}
            >
                <div className="flex flex-col gap-4">
                    {/* Solo/Team can only be chosen at creation — it is locked forever after. */}
                    {isCreate && (
                        <Field label={tTeam('modeLabel')}>
                            <SegmentedToggle
                                label={tTeam('modeLabel')}
                                options={[
                                    { value: 'solo', label: tTeam('modeSolo') },
                                    { value: 'team', label: tTeam('modeTeam') },
                                ]}
                                value={v.isTeamTournament ? 'team' : 'solo'}
                                onChange={val => set('isTeamTournament', val === 'team')}
                            />
                        </Field>
                    )}

                    {v.isTeamTournament && (
                        <div className="grid grid-cols-2 gap-3">
                            <Field label={`${tTeam('teamSizeLabel')} *`} htmlFor="tf-team-size">
                                <input
                                    id="tf-team-size"
                                    className={FIELD_INPUT}
                                    placeholder={tTeam('teamSizePlaceholder')}
                                    inputMode="numeric"
                                    value={v.teamSize}
                                    disabled={!structuralEditable}
                                    onChange={e => set('teamSize', e.target.value)}
                                />
                            </Field>
                            <FormSelect
                                label={t('form.winCondition')}
                                options={teamWinConditionOptions}
                                value={v.teamWinCondition}
                                onSelect={val => set('teamWinCondition', val)}
                                placeholder={t('form.select')}
                                disabled={!structuralEditable}
                            />
                        </div>
                    )}

                    {/* Reserves: bench slots on top of the lineup, with the captain free to trade a
                        starter for a reserve between rounds. */}
                    {v.isTeamTournament && (
                        <div>
                            <span className={FIELD_LABEL}>{t('form.allowReserves')}</span>
                            <SegmentedToggle
                                label={t('form.allowReserves')}
                                options={yesNoOptions}
                                value={v.allowReserves ? 'yes' : 'no'}
                                onChange={val => set('allowReserves', val === 'yes')}
                                disabled={!structuralEditable}
                            />
                            {v.allowReserves ? (
                                <div className="mt-3">
                                    <label htmlFor="tf-max-reserves" className={FIELD_LABEL}>{t('form.reservesPerTeam')}</label>
                                    <input
                                        id="tf-max-reserves"
                                        className={FIELD_INPUT}
                                        placeholder={t('form.egReserves')}
                                        inputMode="numeric"
                                        value={v.maxReserves}
                                        disabled={!structuralEditable}
                                        onChange={e => set('maxReserves', e.target.value)}
                                    />
                                    <p className="text-[11px] text-ink-4 mt-2">
                                        {t('form.reservesDetailHint', { lineup: v.teamSize || t('form.lineupWord') })}
                                    </p>
                                </div>
                            ) : (
                                <p className="text-[11px] text-ink-4 mt-2">{t('form.reservesHint')}</p>
                            )}
                        </div>
                    )}

                    {/* Tournament Scope: region-based or country-based */}
                    <div>
                        <span className={FIELD_LABEL}>{t('form.tournamentScope')}</span>
                        <SegmentedToggle
                            label={t('form.tournamentScope')}
                            options={[
                                { value: 'region', label: t('form.byRegion') },
                                { value: 'country', label: t('form.byCountry') },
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
                                        options={regionOptions}
                                        values={v.regions}
                                        onToggle={form.toggleRegion}
                                    />
                                ) : (
                                    <FormSelect
                                        options={regionOptions}
                                        value={v.regions[0]}
                                        onSelect={val => set('regions', [val])}
                                        placeholder={regionLabel}
                                        disabled={!canEditAll}
                                    />
                                )
                            ) : (
                                <CountryPicker
                                    placeholder={t('form.selectCountries')}
                                    multiple
                                    values={v.countries}
                                    onToggle={form.toggleCountry}
                                    locked={!structuralEditable}
                                />
                            )}
                        </div>
                    </div>

                    <Field label={t('form.visibility')} hint={isCreate ? t('form.visibilityPrivateHint') : t('form.visibilityPrivateEditHint')}>
                        <SegmentedToggle label={t('form.visibility')} options={[{ value: 'public', label: t('form.visibilityPublic') }, { value: 'private', label: t('form.visibilityPrivate') }]} value={v.isPrivate ? 'private' : 'public'} onChange={val => set('isPrivate', val === 'private')} />
                    </Field>
                    <Field label={t('form.exclusiveOnly')} hint={t('form.exclusiveHint')}>
                        <SegmentedToggle
                            label={t('form.exclusiveOnly')}
                            options={yesNoOptions}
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
                title={t('form.sectionMatchSettings')}
                color="#0B7FB8"
                summary={matchSettingsSummary}
            >
                <div className="flex flex-col gap-4">
                    {/* How a single match is played — the format everything else in this section
                        builds on, so it comes first. Editable at any point in the tournament:
                        matches already reported keep the format they were played under. */}
                    <MatchFormatPicker
                        bestOf={v.bestOf}
                        onBestOfChange={val => set('bestOf', val)}
                        winCondition={v.seriesWinCondition}
                        onWinConditionChange={val => set('seriesWinCondition', val)}
                        tiebreakBestOf={v.tiebreakBestOf}
                        onTiebreakBestOfChange={val => set('tiebreakBestOf', val)}
                        hasKnockout={d.hasKnockoutPhase}
                        hasSeparateKnockoutPhase={d.hasSeparateKnockoutPhase}
                        firstPhaseLabel={firstPhaseLabel}
                        knockoutBestOf={v.knockoutBestOf}
                        onKnockoutBestOfChange={val => set('knockoutBestOf', val)}
                        isTeamTournament={v.isTeamTournament}
                    />

                    {/* "Agreed outside the app" — on by default. Off, every kick-off has to come from
                        the two availability lists meeting in the calendar. Safe to switch
                        mid-tournament: it only gates matches still waiting for a time. */}
                    <Field label={t('form.allowOutsideApp')} hint={t('form.allowOutsideAppHint')}>
                        <SegmentedToggle label={t('form.allowOutsideApp')} options={yesNoOptions} value={v.allowScheduleOutsideApp ? 'yes' : 'no'} onChange={val => set('allowScheduleOutsideApp', val === 'yes')} />
                    </Field>
                    {/* Chat after availability — a player's match chat stays shut until their side
                        has marked its free hours, so times get arranged in the calendar first. */}
                    <Field label={t('form.chatAfterAvailability')} hint={t('form.chatAfterAvailabilityHint')}>
                        <SegmentedToggle label={t('form.chatAfterAvailability')} options={yesNoOptions} value={v.requireAvailabilityForChat ? 'yes' : 'no'} onChange={val => set('requireAvailabilityForChat', val === 'yes')} />
                    </Field>
                    <Field label={t('form.readyCheck')} hint={t('form.readyCheckHint')}>
                        <SegmentedToggle label={t('form.readyCheck')} options={yesNoOptions} value={v.requireMatchCheckIn ? 'yes' : 'no'} onChange={val => set('requireMatchCheckIn', val === 'yes')} />
                    </Field>
                    {v.requireMatchCheckIn && <Field label={t('form.checkInGrace')} hint={t('form.checkInGraceHint')}>
                        <input type="number" min={1} max={180} value={v.checkInGraceMinutes} onChange={e => set('checkInGraceMinutes', e.target.value)} className={FIELD_INPUT} aria-label={t('form.checkInGrace')} />
                    </Field>}
                    <Field label={t('form.resultVerification')} hint={t('form.resultVerificationHint')}>
                        <SegmentedToggle label={t('form.resultVerification')} options={yesNoOptions} value={v.requireResultVerification ? 'yes' : 'no'} onChange={val => set('requireResultVerification', val === 'yes')} />
                    </Field>
                    {/* Approval can be toggled any time — even mid-tournament — since it only affects
                        how future results are confirmed, not the bracket structure. */}
                    <Field
                        label={t('form.requireApproval')}
                        hint={isCreate ? t('form.requireApprovalHint') : t('form.requireApprovalHintShort')}
                    >
                        <SegmentedToggle
                            label={t('form.requireApproval')}
                            options={yesNoOptions}
                            value={v.requireResultApproval ? 'yes' : 'no'}
                            onChange={val => set('requireResultApproval', val === 'yes')}
                        />
                    </Field>

                    {/* Third Place Match — hidden for League, double-elim brackets, and pure Swiss */}
                    {d.canShowThirdPlace && (
                        <Field
                            label={t('form.thirdPlaceMatch')}
                            hint={isCreate ? t('form.thirdPlaceHint') : t('form.thirdPlaceHintEdit')}
                        >
                            <SegmentedToggle
                                label={t('form.thirdPlaceMatch')}
                                options={yesNoOptions}
                                value={v.hasThirdPlaceMatch ? 'yes' : 'no'}
                                onChange={val => set('hasThirdPlaceMatch', val === 'yes')}
                                disabled={!structuralEditable}
                            />
                        </Field>
                    )}

                    {/* Double round robin — every pair plays twice (home + away). League / Groups+Bracket. */}
                    {d.isLeagueOrGroup && (
                        <Field label={t('form.doubleRoundRobin')} hint={t('form.doubleRoundRobinHint')}>
                            <SegmentedToggle
                                label={t('form.doubleRoundRobin')}
                                options={yesNoOptions}
                                value={v.doubleRoundRobin ? 'yes' : 'no'}
                                onChange={val => set('doubleRoundRobin', val === 'yes')}
                                disabled={!structuralEditable}
                            />
                        </Field>
                    )}

                    {d.showRoundDuration && (
                        <Field label={t('form.roundDuration')} hint={isCreate ? t('form.roundDurationHint') : undefined}>
                            <div className="grid grid-cols-2 gap-3">
                                <input
                                    aria-label={t('form.roundDuration')}
                                    className={FIELD_INPUT}
                                    placeholder={t('form.egQualifiers')}
                                    inputMode="numeric"
                                    value={v.roundDurationValue}
                                    disabled={!structuralEditable}
                                    onChange={e => set('roundDurationValue', e.target.value)}
                                />
                                <FormSelect
                                    options={durationUnitOptions}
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
            <CollapsibleSection icon={<Calendar size={17} />} title={t('form.sectionSchedule')} defaultOpen summary={scheduleSummary}>
                <div className="grid grid-cols-2 gap-3">
                    <Field label={isCreate ? t('form.regDeadline') : t('form.regDeadlinePlain')} htmlFor="tf-deadline">
                        <input
                            id="tf-deadline"
                            type="datetime-local"
                            className={FIELD_INPUT}
                            value={v.registrationDeadline}
                            disabled={!isCreate && !canEditDeadline}
                            onChange={e => set('registrationDeadline', e.target.value)}
                        />
                    </Field>
                    <Field label={isCreate ? t('form.startDate') : t('form.startDatePlain')} htmlFor="tf-start">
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

                {showOpensField && (
                    <div className="mt-3">
                        <label htmlFor="tf-opens" className={FIELD_LABEL}>{t('form.registrationOpens')}</label>
                        <div className="relative">
                            <LockOpen
                                size={15}
                                className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                                style={{ color: COLORS.info }}
                            />
                            <input
                                id="tf-opens"
                                type="datetime-local"
                                className={`${FIELD_INPUT} pl-10 ${isCreate && v.registrationOpensAt ? 'pr-12' : ''}`}
                                value={v.registrationOpensAt}
                                onChange={e => {
                                    // Edit: the time can be moved but not removed — dropping it would
                                    // leave a draft nothing ever opens ("Open Registration" starts early).
                                    if (!isCreate && !e.target.value) return;
                                    set('registrationOpensAt', e.target.value);
                                }}
                            />
                            {/* Empty = open the moment the tournament is created. The native control's
                                own clear is inconsistent across browsers, so offer one explicitly. */}
                            {isCreate && v.registrationOpensAt && (
                                <button
                                    type="button"
                                    onClick={() => set('registrationOpensAt', '')}
                                    aria-label={t('form.openImmediately')}
                                    title={t('form.openImmediately')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl flex items-center justify-center text-ink-3 hover:text-ink hover:bg-ink/10 transition-colors"
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>
                        <p className="text-[11px] text-ink-4 mt-2 leading-4">
                            {isCreate ? t('form.scheduleHint') : t('form.opensClosedNotice')}
                        </p>
                    </div>
                )}
                <p className="text-[11px] text-ink-4 mt-2">{tw('localTimezoneHint')}</p>
            </CollapsibleSection>

            {/* ── Prize Pool ── */}
            <CollapsibleSection
                icon={<DollarSign size={17} />}
                title={t('form.sectionPrizePool')}
                color={COLORS.warning}
                summary={prizeSummary}
            >
                <div className="flex flex-row gap-3">
                    <Field label={t('form.amount')} htmlFor="tf-prize" className="flex-1">
                        <input
                            id="tf-prize"
                            className={FIELD_INPUT}
                            placeholder={isCreate ? t('form.egPrize') : t('form.amountPlaceholder')}
                            inputMode="numeric"
                            value={v.prize}
                            disabled={!structuralEditable}
                            onChange={e => set('prize', e.target.value)}
                        />
                    </Field>
                    <FormSelect
                        label={t('form.currency')}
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
