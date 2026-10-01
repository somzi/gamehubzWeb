import i18n from '../../i18n';
import { useTranslation } from 'react-i18next';
import { Hourglass, Lock, Users } from 'lucide-react';
import { Button } from '../ui/Button';
import { TEAM_LABELS } from '../../lib/teamConstants';
import { TournamentRegion } from '../../types/tournament';
import type { TournamentOverview } from '../../types/tournament';
import type { TournamentParticipantItem } from '../../types/tournament';
import type { TeamDto } from '../../types/team';
import type { User } from '../../types/auth';
import { getCountryName } from '../../lib/countries';

/**
 * Hero block of the tournament details page: name, status pill, entrant count and the
 * join / register / restricted / pending-approval call-out.
 *
 * Ported from the hero section of gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx
 * (the `{/* Hero Section *\/}` block). The eligibility ladder is copied literally — it mirrors
 * the backend feed filter, so any "simplification" here would surface a Join button the server
 * would then reject.
 */

const STATUS_PILLS: Record<number, { label: string; wrap: string; dot: string; text: string }> = {
    0: { get label() { return i18n.t("tournament:details.statusOpen"); }, wrap: 'bg-indigo-500/10 border-indigo-500/20', dot: 'bg-indigo-400', text: 'text-indigo-400' },
    1: { get label() { return i18n.t("tournament:details.statusUpcoming"); }, wrap: 'bg-indigo-500/10 border-indigo-500/20', dot: 'bg-indigo-400', text: 'text-indigo-400' },
    2: { get label() { return i18n.t("tournament:details.statusRegClosed"); }, wrap: 'bg-yellow-500/10 border-yellow-500/20', dot: 'bg-yellow-400', text: 'text-yellow-400' },
    3: { get label() { return i18n.t("tournament:details.statusLive"); }, wrap: 'bg-emerald-900 border-primary/20', dot: 'bg-primary', text: 'text-primary' },
    4: { get label() { return i18n.t("tournament:details.statusCompleted"); }, wrap: 'bg-slate-800 border-slate-700/50', dot: 'bg-slate-500', text: 'text-slate-400' },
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
                <div className="w-full bg-[#0D1525] border border-white/[0.06] rounded-2xl p-4 flex flex-row items-center gap-3">
                    <Lock size={18} className="text-slate-500 shrink-0" />
                    <p className="flex-1 text-slate-400 text-sm font-medium">
                        {i18n.t("web:copy.restrictedTo")}{' '}{restrictionLabel} {' '}{i18n.t("web:copy.notEligible")}{' '}</p>
                </div>
            );
        }
        if (!isParticipant && isUserRegistered && isOpenOrUpcoming && !tournament.isTeamTournament) {
            return (
                <div className="w-full bg-[#1A1607] border border-amber-500/20 rounded-2xl p-4 flex flex-row items-center gap-3">
                    <span className="w-9 h-9 shrink-0 rounded-xl bg-amber-500/10 flex items-center justify-center text-warning">
                        <Hourglass size={18} />
                    </span>
                    <div className="flex-1">
                        <p className="text-amber-300 text-sm font-semibold tracking-tight">{i18n.t("tournament:details.pendingApproval")}</p>
                        <p className="text-slate-400 text-xs mt-0.5">{i18n.t("tournament:details.pendingApprovalHint")}</p>
                    </div>
                </div>
            );
        }
        if (tournament.isTeamTournament) {
            // Nothing while teams are still loading — prevents a flash of the register button.
            if (isLoadingTeams) return null;
            if (!userTeam && !isParticipant && !isUserRegistered && isOpenOrUpcoming && !isFull && isEligible) {
                return (
                    <Button className="w-full sm:w-auto sm:min-w-[16rem]" onClick={onRegisterTeam}>
                        {TEAM_LABELS.REGISTER_CREATE_JOIN}
                    </Button>
                );
            }
            return null;
        }
        // Solo tournament.
        if (!isParticipant && !isUserRegistered && isOpenOrUpcoming && !isFull && isEligible) {
            return (
                <Button className="w-full sm:w-auto sm:min-w-[16rem]" onClick={onJoin} loading={isJoining}>
                    {t(tournament.isPrivate && !inviteCode && !tournament.canManage ? 'joinCode.title' : 'details.joinTournament')}
                </Button>
            );
        }
        return null;
    })();

    return (
        <div className="mx-5 sm:mx-8 mb-6 web-panel p-5 sm:p-8">
            <div className="mb-4">
                <div className="flex flex-row items-start justify-between mb-2 gap-3">
                    <h2 className="text-3xl sm:text-4xl font-semibold text-white leading-tight flex-1 min-w-0 break-words">
                        {tournament.name}
                    </h2>
                    {pill && (
                        <span
                            className={`shrink-0 mt-1 px-3 py-1.5 rounded-full flex flex-row items-center gap-1.5 border ${pill.wrap}`}
                        >
                            <span aria-hidden className={`w-2 h-2 rounded-full ${pill.dot}`} />
                            <span className={`text-[10px] font-semibold uppercase tracking-tighter ${pill.text}`}>{pill.label}</span>
                        </span>
                    )}
                </div>
                <div className="flex flex-row items-center gap-2">
                    <Users size={16} className="text-[#71717A]" />
                    <span className="text-sm font-bold text-zinc-500">
                        {attendeeCount} {tournament.isTeamTournament ? i18n.t("tournament:details.tabTeams") : i18n.t("web:copy.participants")}
                    </span>
                </div>
            </div>

            {tournament.isPrivate && <p className="text-xs text-warning mt-3">{t('details.privateInviteOnly')}</p>}
            {action && <div className="flex flex-col gap-3 mt-4">{action}{tournament.isPrivate && inviteCode && <p className="text-xs text-primary">{t('joinCode.codeApplied', { code: inviteCode.slice(0, 3) + ' ' + inviteCode.slice(3) })}</p>}</div>}
        </div>
    );
}
