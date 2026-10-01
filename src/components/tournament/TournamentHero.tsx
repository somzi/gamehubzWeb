import i18n from '../../i18n';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Hourglass, Lock } from 'lucide-react';
import { dateLocale } from '../../i18n';
import { getCurrencySymbol, parseUtcDate } from '../../lib/utils';
import { Button } from '../ui/Button';
import { TEAM_LABELS } from '../../lib/teamConstants';
import { TournamentRegion, getTournamentFormatLabel } from '../../types/tournament';
import type { TournamentOverview } from '../../types/tournament';
import type { TournamentParticipantItem } from '../../types/tournament';
import type { TeamDto } from '../../types/team';
import type { User } from '../../types/auth';
import { getCountryName } from '../../lib/countries';

/**
 * Hero block of the tournament details page: status, hub, the name as the page title, a strip
 * of scoreboard figures (prize, entrants, start, format) and the join / register / restricted /
 * pending-approval call-out.
 *
 * Ported from the hero section of gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx
 * (the `{/* Hero Section *\/}` block). The eligibility ladder is copied literally — it mirrors
 * the backend feed filter, so any "simplification" here would surface a Join button the server
 * would then reject.
 */

const STATUS_PILLS: Record<number, { label: string; tone: string }> = {
    0: { get label() { return i18n.t("tournament:details.statusOpen"); }, tone: 'bg-info/[0.08] text-info' },
    1: { get label() { return i18n.t("tournament:details.statusUpcoming"); }, tone: 'bg-info/[0.08] text-info' },
    2: { get label() { return i18n.t("tournament:details.statusRegClosed"); }, tone: 'bg-warning/[0.1] text-warning' },
    3: { get label() { return i18n.t("tournament:details.statusLive"); }, tone: 'bg-live/[0.08] text-live' },
    4: { get label() { return i18n.t("tournament:details.statusCompleted"); }, tone: 'bg-ink/[0.06] text-ink-3' },
};

interface TournamentHeroProps {
    tournament: TournamentOverview;
    inviteCode?: string | null;
    user: User | null;
    participants: TournamentParticipantItem[];
    teams: TeamDto[];
    userTeam: TeamDto | null;
    isLoadingTeams: boolean;
    /** From the v3 overview (hasUserRegistered) — registration submitted but not approved yet. */
    isUserRegistered: boolean;
    isJoining: boolean;
    onJoin: () => void;
    onRegisterTeam: () => void;
}

export function TournamentHero({
    tournament,
    inviteCode,
    user,
    participants,
    teams,
    userTeam,
    isLoadingTeams,
    isUserRegistered,
    isJoining,
    onJoin,
    onRegisterTeam,
}: TournamentHeroProps) {
    const { t } = useTranslation('tournament');
    const pill = STATUS_PILLS[Number(tournament.status)];

    const isParticipant = participants.some(
        p => (p.username || p.Username)?.toLowerCase() === user?.username?.toLowerCase(),
    );
    const isOpenOrUpcoming = tournament.status === 0 || tournament.status === 1;
    const attendeeCount = tournament.isTeamTournament ? teams.length : (tournament.numberOfParticipants || 0);
    const isFull = tournament.maxPlayers > 0 && attendeeCount >= tournament.maxPlayers;

    // Region/country eligibility — mirrors the backend feed filter so the hub-navigation path
    // can't surface a Join button the user can't use.
    const tournamentCountries: string[] = tournament.countries || [];
    const isCountryScoped = tournamentCountries.length > 0;
    const isRegionCountryEligible = isCountryScoped
        ? (!!user?.country && tournamentCountries.includes(user.country))
        : (tournament.region === TournamentRegion.Global || tournament.region === user?.region);
    // Exclusive tournaments need an Exclusive-or-higher hub role; the server reports this via
    // hasExclusiveAccess so plain members don't see Join.
    const isExclusiveEligible = !tournament.isExclusive || tournament.hasExclusiveAccess === true;
    const isEligible = isRegionCountryEligible && isExclusiveEligible;
    const restrictionLabel = !isExclusiveEligible
        ? i18n.t("tournament:details.exclusiveMembersOfHub")
        : isCountryScoped
            ? (tournamentCountries.length <= 3
                ? `${(tournament.countryFlags || []).join(' ')} ${tournamentCountries.map((code, index) => getCountryName(code, tournament.countryNames?.[index])).join(', ')}`.trim()
                : i18n.t('tournament:form.summaryCountries', { count: tournamentCountries.length }))
            : i18n.t("tournament:details.thisRegion");

    // Surface a "restricted" note (instead of a join button) when the user would otherwise be
    // able to join but isn't eligible by region/country.
    const wouldJoin = !isParticipant && !isUserRegistered && isOpenOrUpcoming && !isFull
        && (!tournament.isTeamTournament ? true : (!userTeam && !isLoadingTeams));

    const action = (() => {
        if (wouldJoin && !isEligible) {
            return (
                <div className="flex max-w-md flex-row items-center gap-3 rounded-lg border border-ink/10 bg-card px-4 py-3">
                    <Lock size={16} className="text-ink-4 shrink-0" />
                    <p className="flex-1 text-ink-3 text-sm">
                        {i18n.t("web:copy.restrictedTo")}{' '}{restrictionLabel} {' '}{i18n.t("web:copy.notEligible")}{' '}</p>
                </div>
            );
        }
        if (!isParticipant && isUserRegistered && isOpenOrUpcoming && !tournament.isTeamTournament) {
            return (
                <div className="flex max-w-md flex-row items-center gap-3 rounded-lg border border-warning/25 bg-warning/[0.06] px-4 py-3">
                    <Hourglass size={18} className="shrink-0 text-warning" />
                    <div className="flex-1">
                        <p className="text-warning text-sm font-semibold">{i18n.t("tournament:details.pendingApproval")}</p>
                        <p className="text-ink-3 text-xs mt-0.5">{i18n.t("tournament:details.pendingApprovalHint")}</p>
                    </div>
                </div>
            );
        }
        if (tournament.isTeamTournament) {
            // Nothing while teams are still loading — prevents a flash of the register button.
            if (isLoadingTeams) return null;
            if (!userTeam && !isParticipant && !isUserRegistered && isOpenOrUpcoming && !isFull && isEligible) {
                return (
                    <Button size="lg" className="w-full sm:w-auto sm:min-w-[14rem]" onClick={onRegisterTeam}>
                        {TEAM_LABELS.REGISTER_CREATE_JOIN}
                    </Button>
                );
            }
            return null;
        }
        // Solo tournament.
        if (!isParticipant && !isUserRegistered && isOpenOrUpcoming && !isFull && isEligible) {
            return (
                <Button size="lg" className="w-full sm:w-auto sm:min-w-[14rem]" onClick={onJoin} loading={isJoining}>
                    {t(tournament.isPrivate && !inviteCode && !tournament.canManage ? 'joinCode.title' : 'details.joinTournament')}
                </Button>
            );
        }
        return null;
    })();

    const prize = tournament.prize && Number(tournament.prize) > 0 ? `${getCurrencySymbol(tournament.prizeCurrency)}${tournament.prize}` : null;
    const start = tournament.startDate ? parseUtcDate(tournament.startDate) : null;
    const facts: { label: string; value: ReactNode }[] = [
        { label: i18n.t('tournament:form.sectionPrizePool'), value: prize ?? <span className="text-ink-5">{i18n.t('web:tournamentPage.noPrize')}</span> },
        {
            label: tournament.isTeamTournament ? i18n.t('tournament:details.tabTeams') : i18n.t('tournament:details.tabPlayers'),
            value: <>{attendeeCount}{tournament.maxPlayers > 0 && <span className="text-ink-5"> / {tournament.maxPlayers}</span>}</>,
        },
        {
            label: i18n.t('tournament:form.startDatePlain'),
            value: start ? start.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }) : <span className="text-ink-5">{i18n.t('web:tournamentPage.startTbd')}</span>,
        },
        { label: i18n.t('web:tournamentPage.format'), value: getTournamentFormatLabel(Number(tournament.format)) },
    ];

    return (
        <header className="mx-5 pb-8 sm:mx-8 xl:mx-10">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                {pill && <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold ${pill.tone}`}><span aria-hidden className={`h-1.5 w-1.5 rounded-full bg-current ${Number(tournament.status) === 3 ? 'animate-pulse' : ''}`} />{pill.label}</span>}
                {tournament.hubName && (tournament.hubId
                    ? <Link to={`/hub/${tournament.hubId}`} className="font-medium text-ink-3 hover:text-primary">{tournament.hubName}</Link>
                    : <span className="font-medium text-ink-3">{tournament.hubName}</span>)}
                {tournament.isPrivate && <span className="inline-flex items-center gap-1.5 text-warning"><Lock size={13} />{t('details.privateInviteOnly')}</span>}
            </div>
            <h1 className="mt-3 break-words font-display text-[44px] font-bold leading-[0.95] text-ink sm:text-[60px]">{tournament.name}</h1>

            <div className="mt-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
                <dl className="flex flex-wrap gap-x-10 gap-y-5">
                    {facts.map(fact => <div key={fact.label} className="min-w-0">
                        <dt className="text-[13px] text-ink-4">{fact.label}</dt>
                        <dd className="stat-figure mt-1.5 text-[30px] text-ink">{fact.value}</dd>
                    </div>)}
                </dl>
                {action && <div className="flex flex-col items-stretch gap-2 sm:items-end">{action}{tournament.isPrivate && inviteCode && <p className="text-xs text-primary">{t('joinCode.codeApplied', { code: inviteCode.slice(0, 3) + ' ' + inviteCode.slice(3) })}</p>}</div>}
            </div>
        </header>
    );
}
