import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { PrivateInviteCard } from './PrivateInviteCard';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Calendar,
    ChevronRight,
    Flag,
    Gamepad2,
    Globe,
    House,
    Info,
    ListOrdered,
    Medal,
    Network,
    ScrollText,
    ShieldCheck,
    ShieldHalf,
    Sparkles,
    Timer,
    Trophy,
    Users,
    UsersRound,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { CollapsibleCard, InfoRow, QuoteBlock } from '../ui/CollapsibleCard';
import { CountryListModal } from '../modals/CountryListModal';
import { getCurrencyLabel, parseUtcDate } from '../../lib/utils';
import { TEAM_LABELS } from '../../lib/teamConstants';
import { getCountryName } from '../../lib/countries';
import {
    getBracketSeedingModeLabel,
    getTournamentFormatLabel,
    getTournamentRegionShort,
} from '../../types/tournament';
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
 * Overview tab of the tournament details page — ported from the `activeTab === 'overview'` block
 * of gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx.
 *
 * On desktop the three collapsibles sit in a two-column grid (General Info on the left, the two
 * text panels on the right); below `lg` they stack exactly as on the phone.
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

    const [isGeneralInfoOpen, setIsGeneralInfoOpen] = useState(true);
    const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
    const [isRulesOpen, setIsRulesOpen] = useState(false);
    const [showCountriesModal, setShowCountriesModal] = useState(false);

    const status = Number(tournament.status);
    const countries = tournament.countries || [];

    return (
        <div className="px-4 py-4 pb-12">
            {tournament.isPrivate && canManage && status < 3 && <PrivateInviteCard tournamentId={tournament.id} tournamentName={tournament.name} />}
            {/* Manager: close registration while it's still open (status 0/1). */}
            {canManage && (status === 0 || status === 1) && (
                <Button
                    variant="destructive"
                    className="w-full sm:w-auto sm:min-w-[16rem] mb-4"
                    onClick={onCloseRegistration}
                    loading={isRegistrationBusy}
                >
                    {i18n.t("tournament:details.closeRegistration")}{' '}</Button>
            )}

            {/* Manager: re-open it once closed (status 2). */}
            {canManage && status === 2 && (
                <Button
                    className="w-full sm:w-auto sm:min-w-[16rem] mb-4"
                    onClick={onOpenRegistration}
                    loading={isRegistrationBusy}
                >
                    {i18n.t("tournament:details.openRegistration")}{' '}</Button>
            )}

            {/* Registration deadline alert */}
            {tournament.registrationDeadline && [0, 1, 2].includes(status) && (
                <div className="w-full bg-[#181010]/80 p-4 rounded-2xl border border-red-500/10 flex flex-row items-center gap-3 mb-4">
                    <span className="w-10 h-10 shrink-0 rounded-xl bg-red-500/10 flex items-center justify-center text-destructive">
                        <Timer size={20} />
                    </span>
                    <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                        <span className="text-[9px] text-slate-500 font-semibold uppercase tracking-widest">
                            {i18n.t("tournament:form.registrationDeadline")}{' '}</span>
                        <span className="text-base font-semibold text-white">
                            {(() => {
                                // parseUtcDate, not new Date(): backend timestamps carry no Z suffix, so
                                // raw parsing reads the UTC clock as local and shows a shifted deadline.
                                const d = parseUtcDate(tournament.registrationDeadline!);
                                return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}`;
                            })()}
                        </span>
                    </div>
                </div>
            )}

            {/* My Team */}
            {tournament.isTeamTournament && !isLoadingTeams && userTeam && (
                <button
                    type="button"
                    onClick={() => navigate(`/tournament/${tournament.id}/team`)}
                    className="w-full mb-4 rounded-[24px] overflow-hidden border text-left transition-transform active:scale-[0.99]"
                    style={{
                        background: 'linear-gradient(to right, #1A233A, #181B1F)',
                        borderColor: 'rgba(0,229,160,0.3)',
                    }}
                >
                    <div className="px-5 py-4 flex flex-row items-center justify-between gap-3">
                        <div className="flex flex-row items-center gap-4 min-w-0">
                            <span
                                className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center"
                                style={{
                                    backgroundColor: 'rgba(0,229,160,0.10)',
                                    border: '1px solid rgba(0,229,160,0.20)',
                                    color: '#00E5A0',
                                    boxShadow: '0 1px 3px rgba(0,229,160,0.2)',
                                }}
                            >
                                <ShieldHalf size={24} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-white font-semibold text-lg tracking-wide truncate">
                                    {TEAM_LABELS.MY_TEAM_BUTTON}
                                </p>
                                <p className="text-[11px] font-bold tracking-widest uppercase mt-0.5" style={{ color: 'rgba(0,229,160,0.8)' }}>
                                    {i18n.t("tournament:details.manageYourRoster")}{' '}</p>
                            </div>
                        </div>
                        <span className="w-10 h-10 shrink-0 bg-white/5 border border-white/5 rounded-full flex items-center justify-center" style={{ color: '#00E5A0' }}>
                            <ChevronRight size={18} />
                        </span>
                    </div>
                </button>
            )}

            <div className="grid gap-0 lg:grid-cols-2 lg:gap-4 lg:items-start">
                {/* General Info */}
                <CollapsibleCard
                    icon={<Info size={17} />}
                    iconColor="#F59E0B"
                    title={i18n.t("hub:profile.generalInfo")}
                    isOpen={isGeneralInfoOpen}
                    onToggle={() => setIsGeneralInfoOpen(!isGeneralInfoOpen)}
                >
                    <InfoRow
                        icon={<Trophy size={15} />}
                        iconColor="#F59E0B"
                        label={i18n.t("tournament:form.sectionPrizePool")}
                        value={tournament.prize && Number(tournament.prize) > 0
                            ? `${tournament.prize} ${getCurrencyLabel(tournament.prizeCurrency)}`
                            : 'No Prize'}
                    />
                    <InfoRow
                        icon={<Users size={15} />}
                        iconColor="#818CF8"
                        label={i18n.t("tournament:details.maxPlayersLabel")}
                        value={String(tournament.maxPlayers || i18n.t("tournament:details.noLimit"))}
                    />
                    <InfoRow
                        icon={<ListOrdered size={15} />}
                        iconColor="#A78BFA"
                        label={i18n.t("common:share.statFormat")}
                        value={getTournamentFormatLabel(Number(tournament.format))}
                    />
                    {/* Only once the bracket exists (InProgress / Completed). A started tournament with
                        no recorded mode predates the draw picker, and every one of those was random. */}
                    {(status === 3 || status === 4) && (
                        <InfoRow
                            icon={<Network size={15} />}
                            iconColor="#22D3EE"
                            label={i18n.t("bracket:bracketDraw")}
                            value={getBracketSeedingModeLabel(tournament.bracketSeedingMode)}
                        />
                    )}
                    <InfoRow
                        icon={<Gamepad2 size={15} />}
                        iconColor="#34D399"
                        label={i18n.t("common:share.statMode")}
                        value={tournament.isTeamTournament ? 'Team' : 'Solo'}
                    />
                    {tournament.isTeamTournament && (
                        <InfoRow
                            icon={<UsersRound size={15} />}
                            iconColor="#F472B6"
                            label={i18n.t("tournament:details.teamSizeLabel")}
                            value={`${tournament.teamSize || '?'}v${tournament.teamSize || '?'}`}
                        />
                    )}
                    {tournament.isTeamTournament && tournament.teamWinCondition !== null && (
                        <InfoRow
                            icon={<Medal size={15} />}
                            iconColor="#FBBF24"
                            label={i18n.t("tournament:form.winCondition")}
                            value={(tournament.teamWinCondition === 1 || tournament.teamWinCondition === 'AggregateScore')
                                ? 'Aggregate Score'
                                : 'Match Wins'}
                        />
                    )}
                    <InfoRow
                        icon={<Calendar size={15} />}
                        iconColor="#60A5FA"
                        label={i18n.t("tournament:form.startDatePlain")}
                        value={tournament.startDate
                            ? parseUtcDate(tournament.startDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
                            : 'TBD'}
                    />
                    {countries.length > 0 ? (
                        countries.length === 1 ? (
                            <InfoRow
                                icon={<Flag size={15} />}
                                iconColor="#34D399"
                                label={i18n.t("profile:edit.countryLabel")}
                                value={`${tournament.countryFlags?.[0] ? tournament.countryFlags[0] + ' ' : ''}${getCountryName(countries[0], tournament.countryNames?.[0])}`}
                            />
                        ) : (
                            <InfoRow
                                icon={<Flag size={15} />}
                                iconColor="#34D399"
                                label={i18n.t("tournament:details.countriesLabel")}
                                value={i18n.t('tournament:form.summaryCountries', { count: countries.length })}
                                onClick={() => setShowCountriesModal(true)}
                            />
                        )
                    ) : (
                        <InfoRow
                            icon={<Globe size={15} />}
                            iconColor="#34D399"
                            label={i18n.t("auth:register.regionLabel")}
                            value={getTournamentRegionShort(tournament.region)}
                        />
                    )}
                    {tournament.isExclusive && (
                        <InfoRow
                            icon={<Sparkles size={15} />}
                            iconColor="#E879F9"
                            label={i18n.t("common:share.statAccess")}
                            value={<span className="text-[14px] font-semibold text-fuchsia-300 truncate">Exclusive members</span>}
                        />
                    )}
                    {tournament.hubName && tournament.hubId && (
                        <InfoRow
                            icon={<House size={15} />}
                            iconColor="#A5B4FC"
                            label={i18n.t("common:shareLinks.hub")}
                            value={<span className="text-[14px] font-semibold text-emerald-300 text-right line-clamp-2">{tournament.hubName}</span>}
                            onClick={() => navigate(`/hub/${tournament.hubId}`)}
                        />
                    )}
                </CollapsibleCard>

                <div>
                    {/* Description */}
                    <CollapsibleCard
                        icon={<ScrollText size={17} />}
                        iconColor="#FBBF24"
                        title={i18n.t("hub:list.description")}
                        isOpen={isDescriptionOpen}
                        onToggle={() => setIsDescriptionOpen(!isDescriptionOpen)}
                    >
                        <QuoteBlock accentColor="#FBBF24">
                            {tournament.description || i18n.t("tournament:details.descriptionFallback")}
                        </QuoteBlock>
                    </CollapsibleCard>

                    {/* Rules & Regulations */}
                    <CollapsibleCard
                        icon={<ShieldCheck size={17} />}
                        iconColor="#A78BFA"
                        title={i18n.t("tournament:details.rulesTitle")}
                        isOpen={isRulesOpen}
                        onToggle={() => setIsRulesOpen(!isRulesOpen)}
                    >
                        <QuoteBlock accentColor="#A78BFA">
                            {tournament.rules || i18n.t("tournament:details.rulesFallback")}
                        </QuoteBlock>
                    </CollapsibleCard>
                </div>
            </div>

            {/* Eligible countries (expanded from the General Info summary) */}
            <CountryListModal
                visible={showCountriesModal}
                onClose={() => setShowCountriesModal(false)}
                codes={countries}
                title={i18n.t("common:ui.eligibleCountries")}
            />
        </div>
    );
}
