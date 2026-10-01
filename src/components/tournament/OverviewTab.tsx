import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { PrivateInviteCard } from './PrivateInviteCard';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, ShieldHalf, Timer } from 'lucide-react';
import { Button } from '../ui/Button';
import { CountryListModal } from '../modals/CountryListModal';
import { dateLocale } from '../../i18n';
import { parseUtcDate } from '../../lib/utils';
import { TEAM_LABELS } from '../../lib/teamConstants';
import { getCountryName } from '../../lib/countries';
import { getBracketSeedingModeLabel, getTournamentRegionShort } from '../../types/tournament';
import type { TournamentOverview } from '../../types/tournament';
import type { TeamDto } from '../../types/team';

interface OverviewTabProps {
    tournament: TournamentOverview;
    canManage: boolean;
    userTeam: TeamDto | null;
    isLoadingTeams: boolean;
    /** True while open/close registration is in flight — mobile reuses the page spinner here. */
    isRegistrationBusy: boolean;
    onOpenRegistration: () => void;
    onCloseRegistration: () => void;
}

/**
 * Overview tab of the tournament details page. Mobile stacks three collapsibles; on the web the
 * description and rules are read as open text in the main column, and the reference facts sit in
 * a details list beside them. Prize, entrants, start and format already lead the page in the hero.
 */
export function OverviewTab({
    tournament,
    canManage,
    userTeam,
    isLoadingTeams,
    isRegistrationBusy,
    onOpenRegistration,
    onCloseRegistration,
}: OverviewTabProps) {
    useTranslation();
    const navigate = useNavigate();
    const [showCountriesModal, setShowCountriesModal] = useState(false);

    const status = Number(tournament.status);
    const countries = tournament.countries || [];
    const deadline = tournament.registrationDeadline && [0, 1, 2].includes(status)
        // parseUtcDate, not new Date(): backend timestamps carry no Z suffix, so raw parsing reads
        // the UTC clock as local and shows a shifted deadline.
        ? parseUtcDate(tournament.registrationDeadline).toLocaleString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : null;

    const details: { label: string; value: ReactNode; onClick?: () => void }[] = [
        { label: i18n.t('tournament:details.maxPlayersLabel'), value: tournament.maxPlayers ? String(tournament.maxPlayers) : i18n.t('tournament:details.noLimit') },
        { label: i18n.t('web:tournamentPage.mode'), value: i18n.t(tournament.isTeamTournament ? 'web:tournamentPage.modeTeam' : 'web:tournamentPage.modeSolo') },
        ...(tournament.isTeamTournament ? [{ label: i18n.t('tournament:details.teamSizeLabel'), value: `${tournament.teamSize || '?'}v${tournament.teamSize || '?'}` }] : []),
        ...(tournament.isTeamTournament && tournament.teamWinCondition !== null ? [{
            label: i18n.t('tournament:form.winCondition'),
            value: i18n.t(tournament.teamWinCondition === 1 || tournament.teamWinCondition === 'AggregateScore' ? 'web:tournamentPage.aggregateScore' : 'web:tournamentPage.matchWins'),
        }] : []),
        // Only once the bracket exists (InProgress / Completed). A started tournament with no
        // recorded mode predates the draw picker, and every one of those was random.
        ...(status === 3 || status === 4 ? [{ label: i18n.t('bracket:bracketDraw'), value: getBracketSeedingModeLabel(tournament.bracketSeedingMode) }] : []),
        countries.length === 1
            ? { label: i18n.t('web:tournamentPage.country'), value: `${tournament.countryFlags?.[0] ? tournament.countryFlags[0] + ' ' : ''}${getCountryName(countries[0], tournament.countryNames?.[0])}` }
            : countries.length > 1
                ? { label: i18n.t('tournament:details.countriesLabel'), value: i18n.t('tournament:form.summaryCountries', { count: countries.length }), onClick: () => setShowCountriesModal(true) }
                : { label: i18n.t('web:redesign.region'), value: getTournamentRegionShort(tournament.region) },
        ...(tournament.isExclusive ? [{ label: i18n.t('web:tournamentPage.access'), value: <span className="text-highlight">{i18n.t('web:tournamentPage.exclusiveMembers')}</span> }] : []),
    ];

    return (
        <div className="grid items-start gap-x-12 gap-y-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] xl:px-10 2xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-10">
                {tournament.isPrivate && canManage && status < 3 && <PrivateInviteCard tournamentId={tournament.id} tournamentName={tournament.name} />}

                {/* My Team */}
                {tournament.isTeamTournament && !isLoadingTeams && userTeam && (
                    <button
                        type="button"
                        onClick={() => navigate(`/tournament/${tournament.id}/team`)}
                        className="group flex w-full items-center gap-4 rounded-xl border border-team/25 bg-team/[0.05] px-5 py-4 text-left transition-colors hover:border-team/40 hover:bg-team/[0.08]"
                    >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-team text-team-foreground"><ShieldHalf size={22} /></span>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-base font-semibold text-ink">{TEAM_LABELS.MY_TEAM_BUTTON}</span>
                            <span className="mt-0.5 block text-sm text-team">{i18n.t("tournament:details.manageYourRoster")}</span>
                        </span>
                        <ChevronRight size={18} className="shrink-0 text-team transition-transform group-hover:translate-x-0.5" />
                    </button>
                )}

                <section>
                    <h2 className="desktop-section-title">{i18n.t("hub:list.description")}</h2>
                    <p className="mt-3 max-w-[70ch] whitespace-pre-line text-[15px] leading-7 text-ink-2">{tournament.description || i18n.t("tournament:details.descriptionFallback")}</p>
                </section>

                <section>
                    <h2 className="desktop-section-title">{i18n.t("tournament:details.rulesTitle")}</h2>
                    {/* whitespace-pre-line: rules come back as newline-separated plain text. */}
                    <div className="mt-3 max-w-[70ch] whitespace-pre-line border-l-2 border-ink/10 pl-5 text-[15px] leading-7 text-ink-2">{tournament.rules || i18n.t("tournament:details.rulesFallback")}</div>
                </section>
            </div>

            <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
                {deadline && (
                    <div className="flex items-center gap-3 rounded-xl border border-warning/25 bg-warning/[0.06] px-4 py-3.5">
                        <Timer size={18} className="shrink-0 text-warning" />
                        <div className="min-w-0">
                            <p className="text-[13px] text-ink-3">{i18n.t("tournament:form.registrationDeadline")}</p>
                            <p className="text-sm font-semibold text-ink">{deadline}</p>
                        </div>
                    </div>
                )}

                <section className="web-panel">
                    <h2 className="border-b border-ink/[0.08] px-5 py-3.5 text-sm font-semibold text-ink">{i18n.t('web:tournamentPage.details')}</h2>
                    <dl className="divide-y divide-ink/[0.07] px-5">
                        {details.map(row => {
                            const value = <dd className="min-w-0 text-right text-sm font-medium text-ink">{row.value}</dd>;
                            return <div key={row.label} className="flex items-center justify-between gap-4 py-3">
                                <dt className="shrink-0 text-sm text-ink-3">{row.label}</dt>
                                {row.onClick
                                    ? <button type="button" onClick={row.onClick} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:text-primary-bright">{row.value}<ChevronRight size={14} /></button>
                                    : value}
                            </div>;
                        })}
                        {tournament.hubName && tournament.hubId && (
                            <div className="flex items-center justify-between gap-4 py-3">
                                <dt className="shrink-0 text-sm text-ink-3">{i18n.t("common:shareLinks.hub")}</dt>
                                <dd className="min-w-0 truncate text-right"><Link to={`/hub/${tournament.hubId}`} className="text-sm font-semibold text-primary hover:text-primary-bright">{tournament.hubName}</Link></dd>
                            </div>
                        )}
                    </dl>
                </section>

                {/* Organizer: open or close registration. */}
                {canManage && (status === 0 || status === 1) && (
                    <Button variant="destructive" className="w-full" onClick={onCloseRegistration} loading={isRegistrationBusy}>
                        {i18n.t("tournament:details.closeRegistration")}
                    </Button>
                )}
                {canManage && status === 2 && (
                    <Button className="w-full" onClick={onOpenRegistration} loading={isRegistrationBusy}>
                        {i18n.t("tournament:details.openRegistration")}
                    </Button>
                )}
            </aside>

            {/* Eligible countries (expanded from the details summary) */}
            <CountryListModal
                visible={showCountriesModal}
                onClose={() => setShowCountriesModal(false)}
                codes={countries}
                title={i18n.t("common:ui.eligibleCountries")}
            />
        </div>
    );
}
