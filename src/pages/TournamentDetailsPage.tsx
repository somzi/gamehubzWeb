import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import type { RoundFormatChange } from '../components/modals/RoundScheduleModal';
import { JoinByCodeModal } from '../components/modals/JoinByCodeModal';
import { isRejectedTournamentJoinCode } from '../lib/tournamentJoinCode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    AlertCircle,
    ArrowLeft,
    BarChart3,
    CheckCheck,
    FileDown,
    GitMerge,
    Hand,
    LayoutGrid,
    Loader2,
    RefreshCw,
    Settings,
    Share2,
    Users,
    WifiOff,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { StatusModal } from '../components/modals/StatusModal';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { SwapParticipantModal } from '../components/modals/SwapParticipantModal';
import { TeamRegistrationModal } from '../components/modals/TeamRegistrationModal';
import { BracketDrawModal } from '../components/modals/BracketDrawModal';
import { SwapBracketModal } from '../components/modals/SwapBracketModal';
import { RoundScheduleModal } from '../components/modals/RoundScheduleModal';
import { ExportBracketModal } from '../components/modals/ExportBracketModal';
import { MatchDetailsModal } from '../components/modals/MatchDetailsModal';
import type { MatchStatus } from '../components/modals/MatchDetailsModal';
import { AdminHelpRequestsModal } from '../components/modals/AdminHelpRequestsModal';
import type { AdminHelpRequestItem } from '../components/modals/AdminHelpRequestsModal';
import { PendingApprovalsModal } from '../components/modals/PendingApprovalsModal';
import type { PendingApprovalItem } from '../components/modals/PendingApprovalsModal';
import { ShareTournamentCardModal } from '../components/modals/ShareTournamentCardModal';
import { RoundProgressModal } from '../components/modals/RoundProgressModal';
import { SourceNotificationsButton } from '../components/ui/SourceNotificationsButton';
import { TournamentHero } from '../components/tournament/TournamentHero';
import { OverviewTab } from '../components/tournament/OverviewTab';
import { BracketTab } from '../components/tournament/BracketTab';
import { PlayersTab } from '../components/tournament/PlayersTab';
import { TeamsTab } from '../components/tournament/TeamsTab';
import type { TeamsSubTab } from '../components/tournament/TeamsTab';
import { TeamMatchDetailModal } from '../components/modals/TeamMatchDetailModal';
import type { SubMatchDto } from '../types/team';
import { useAuth } from '../context/AuthContext';
import { useBadges } from '../context/BadgesContext';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import { cn, parseUtcDate } from '../lib/utils';
import { downloadAuthenticatedFile, safeFileBase } from '../lib/download';
import { rosterInfo } from '../lib/roster';
import { SEEDING_CHOICE_FORMATS, getSwappableBracketTeams } from '../lib/bracket';
import { isPlatformAdminToken } from '../lib/platformRole';
import { joinTeam, requestJoinTeam } from '../lib/teamApi';
import { decideVerificationPhone, fetchPendingVerificationPhones } from '../lib/tournamentVerificationPhones';
import type { TournamentPhoneRequest } from '../lib/tournamentVerificationPhones';
import { BracketSeedingMode, TournamentFormat, getTournamentFormatLabel } from '../types/tournament';
import type { BracketDrawOptions, BracketDrawPlan } from '../types/tournament';
import { StageType } from '../types/bracket';
import type { BracketMatchData, RoundScheduleTarget } from '../types/bracket';
import {
    tournamentKeys,
    useTournamentOpenTeams,
    useTournamentOverview,
    useTournamentParticipants,
    useTournamentPendingRegistrations,
    useTournamentStructure,
    useTournamentTeams,
} from '../hooks/useTournamentDetails';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const EMPTY_PARTICIPANTS: never[] = [];
const EMPTY_REGISTRATIONS: never[] = [];
const EMPTY_TEAMS: never[] = [];
const EMPTY_STAGES: never[] = [];

type MainTab = 'overview' | 'bracket' | 'players' | 'teams';

/**
 * The admin inboxes only know what their list rows carry, so they build the same partial match the
 * mobile screen does before handing it to the modal — which then fills in the rest from
 * /details/full. `canRevert: false` and `isRoundLocked: false` are deliberate: neither list reports
 * them, and the modal's own permission checks (plus the backend) decide what's allowed.
 */
function inboxMatchShell(
    matchId: string,
    status: number,
    groupName: string | null | undefined,
    roundNumber: number | null | undefined,
    scheduledStartTime: string | null | undefined,
    sides: {
        homeUserId?: string | null; homeUsername?: string | null;
        awayUserId?: string | null; awayUsername?: string | null;
    },
): Partial<BracketMatchData> & { roundName: string } {
    return {
        id: matchId,
        status,
        roundName: [groupName, roundNumber ? `Round ${roundNumber}` : null].filter(Boolean).join(' · ') || 'Match',
        startTime: scheduledStartTime ?? null,
        home: sides.homeUserId
            ? { participantId: '', userId: sides.homeUserId, username: sides.homeUsername || 'Player', score: null, isWinner: false, seed: 0 }
            : null,
        away: sides.awayUserId
            ? { participantId: '', userId: sides.awayUserId, username: sides.awayUsername || 'Player', score: null, isWinner: false, seed: 0 }
            : null,
        canRevert: false,
        isRoundLocked: false,
    };
}

/**
 * Bracket MatchStatus int → the string state the match modal renders. NoShow (5) maps to
 * 'completed' too: it's a terminal, admin-set outcome, so the modal shows the result view (with its
 * no-show framing) and its Edit / Delete actions instead of an empty "report your score" form.
 */
function toModalStatus(status?: number | null): MatchStatus {
    const s = Number(status);
    if (s === 3 || s === 4 || s === 5) return 'completed';
    if (s === 2) return 'ready_phase';
    if (s === 1) return 'scheduled';
    if (s === 0) return 'pending_availability';
    return 'ready_phase';
}

/**
 * Web port of gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx.
 *
 * The mobile screen is one ~3,700-line file; here it's this shell plus
 * components/tournament/{TournamentHero,OverviewTab,PlayersTab,TeamsTab}. The shell owns the id,
 * the tab state, every mutation and every modal — exactly the pieces the mobile file keeps at the
 * top level — and the tabs are pure presentation over props.
 *
 * Out of scope in this pass (phase 5c / 5d): the Bracket tab body, the bracket-draw / swap-bracket
 * / round-schedule modals, the admin-help and result-approval inboxes, and the match modal.
 */
export default function TournamentDetailsPage() {
    useTranslation();
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const { user, token } = useAuth();
    const { tournamentApprovals, refresh: refreshBadges } = useBadges();
    const queryClient = useQueryClient();

    const [activeTab, setActiveTab] = useState<MainTab>('overview');
    const [playersTab, setPlayersTab] = useState<'confirmed' | 'registrations'>('confirmed');
    const [teamsTab, setTeamsTab] = useState<TeamsSubTab>('confirmed');
    const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);

    // In-flight markers, mirroring the mobile screen's separate busy flags.
    const [isRegistering, setIsRegistering] = useState(false);
    const [isRegistrationBusy, setIsRegistrationBusy] = useState(false);
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [joiningTeamId, setJoiningTeamId] = useState<string | null>(null);
    const [removingTeamId, setRemovingTeamId] = useState<string | null>(null);

    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusModalConfig, setStatusModalConfig] = useState<{
        type: 'success' | 'error' | 'info';
        title: string;
        message: string;
    }>({ type: 'success', title: '', message: '' });

    const location = useLocation();
    const [inviteCode, setInviteCode] = useState<string | null>(() => {
        const code = new URLSearchParams(location.search).get('code') ?? location.state?.joinCode;
        return typeof code === 'string' && /^\d{6}$/.test(code) ? code : null;
    });
    const inviteTarget = useRef(id);
    useEffect(() => {
        const incoming = new URLSearchParams(location.search).get('code') ?? location.state?.joinCode;
        if (inviteTarget.current !== id || incoming != null) {
            setInviteCode(typeof incoming === 'string' && /^\d{6}$/.test(incoming) ? incoming : null);
            inviteTarget.current = id;
        }
    }, [id, location.search, location.state]);
    const [codeAction, setCodeAction] = useState<null | { teamId?: string; requiresApproval?: boolean }>(null);
    const [showTeamRegistration, setShowTeamRegistration] = useState(false);
    // Participant hand-over (a member takes an entrant's spot). Non-null target = sheet open.
    const [participantSwapTarget, setParticipantSwapTarget] = useState<{
        userId: string;
        username: string;
        avatarUrl?: string | null;
    } | null>(null);
    // Ejecting a participant wipes their entry and any results with it, so it asks first.
    const [removeParticipantTarget, setRemoveParticipantTarget] = useState<{
        userId: string;
        username: string;
    } | null>(null);
    const [removeTeamTarget, setRemoveTeamTarget] = useState<{ teamId: string; teamName: string } | null>(null);

    // ─── Bracket-organizer state ─────────────────────────────────────────
    const [isCreatingBracket, setIsCreatingBracket] = useState(false);
    const [isResettingBracket, setIsResettingBracket] = useState(false);
    // Bracket draw picker (random / manual / seeded / pots) shown before generation.
    const [showDrawModal, setShowDrawModal] = useState(false);
    const [drawOptions, setDrawOptions] = useState<BracketDrawOptions | null>(null);
    const [isLoadingDrawOptions, setIsLoadingDrawOptions] = useState(false);
    const [drawOptionsError, setDrawOptionsError] = useState<string | null>(null);
    // Formats with no draw choice (League, Swiss) skip the picker, so their confirmation lives here.
    const [showStartConfirm, setShowStartConfirm] = useState(false);
    const [resetConfirmCount, setResetConfirmCount] = useState<number | null>(null);
    const [showSwapBracketModal, setShowSwapBracketModal] = useState(false);
    const [isSwappingSeeds, setIsSwappingSeeds] = useState(false);
    const [scheduleTarget, setScheduleTarget] = useState<RoundScheduleTarget | null>(null);

    // ─── Match modal + admin inboxes ─────────────────────────────────────
    // The match the modal is showing. A bracket card hands over its whole payload; the admin
    // inboxes hand over a reshaped shell (they only know what their list rows carry).
    const [selectedMatch, setSelectedMatch] = useState<Partial<BracketMatchData> | null>(null);
    // Which tab the match modal opens on. 'chat' when an admin enters via the help-requests inbox.
    const [matchModalDefaultTab, setMatchModalDefaultTab] = useState<'match' | 'chat'>('match');

    // ─── PDF export ──────────────────────────────────────────────────────
    const [isExportingPdf, setIsExportingPdf] = useState(false);
    const [showExportModal, setShowExportModal] = useState(false);

    // ─── Team match modal ────────────────────────────────────────────────
    // In a team tournament a bracket card is a Team-vs-Team tie, not a playable game, so it opens
    // the team modal instead of the solo one.
    const [selectedTeamMatchId, setSelectedTeamMatchId] = useState<string | null>(null);
    // When a single game is opened from the team overview, remember the parent tie so closing the
    // solo match page drops the user back onto the team modal (drill-in / drill-out).
    const [returnToTeamMatchId, setReturnToTeamMatchId] = useState<string | null>(null);

    const [adminHelpRequests, setAdminHelpRequests] = useState<AdminHelpRequestItem[]>([]);
    // New phones waiting for approval share the inbox with the help requests (result verification).
    const [phoneRequests, setPhoneRequests] = useState<TournamentPhoneRequest[]>([]);
    const [adminHelpError, setAdminHelpError] = useState<string | null>(null);
    const [showAdminHelpModal, setShowAdminHelpModal] = useState(false);
    const [isLoadingAdminHelp, setIsLoadingAdminHelp] = useState(false);

    // Organizer's round-by-round view of which fixtures are still open.
    const [showProgressModal, setShowProgressModal] = useState(false);

    const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalItem[]>([]);
    const [showApprovalsModal, setShowApprovalsModal] = useState(false);
    const [isLoadingApprovals, setIsLoadingApprovals] = useState(false);

    const [shareCardVisible, setShareCardVisible] = useState(false);

    const showResult = useCallback((type: 'success' | 'error' | 'info', title: string, message: string) => {
        setStatusModalConfig({ type, title, message });
        setShowStatusModal(true);
    }, []);

    // ─── Data ────────────────────────────────────────────────────────────
    const overviewQuery = useTournamentOverview(id);
    const tournament = overviewQuery.data;

    useDocumentTitle(tournament?.name || i18n.t("tournament:details.headerTournament"));

    // The bracket structure also reports canManage / requireResultApproval, so it's fetched as soon
    // as an organizer-relevant tab is open — not just the bracket tab. The mobile screen gets the
    // same two flags from the same place.
    const structureQuery = useTournamentStructure(id, activeTab === 'bracket');
    const stages = structureQuery.data?.stages ?? EMPTY_STAGES;

    // How much of the tournament is played: every fixture of every stage, done once it has a result
    // (Completed 4) or was closed without one (NoShow 5). Drives the organizer's Progress pill.
    const progressSummary = useMemo(() => {
        let done = 0;
        let total = 0;
        const tally = (matches: any[] | undefined) => {
            for (const m of matches ?? []) {
                total += 1;
                const status = m.status ?? m.Status;
                if (status === 4 || status === 5) done += 1;
            }
        };
        for (const stage of stages as any[]) {
            for (const round of (stage.rounds ?? stage.Rounds ?? [])) tally(round.matches ?? round.Matches);
            for (const group of (stage.groups ?? stage.Groups ?? [])) tally(group.matches ?? group.Matches);
        }
        return { done, total, remaining: total - done };
    }, [stages]);

    // Owner-level permission for this tournament: hub owner, hub admin or platform admin.
    // Resolved by the v3 overview endpoint, OR'd with the structure response exactly as on mobile
    // (the structure answer is the one that lands first after a bracket action).
    const canManage = !!(tournament?.canManage || structureQuery.data?.canManage);
    // Before the tournament starts (status 0/1/2). Once it's LIVE (3) or Completed (4) the roster
    // is locked into the bracket — no new join requests and no team removal.
    const isPreStart = (tournament?.status ?? 99) < 3;
    const isTeamTournament = !!tournament?.isTeamTournament;

    // v3 tells us inline whether the caller already registered, so there's no CHECK_REGISTRATION
    // round-trip. Only meaningful while registration is still open (0/1); other statuses hide the
    // button anyway, which is why the mobile screen also leaves it false outside that window.
    const isUserRegistered = (tournament?.status === 0 || tournament?.status === 1)
        ? !!tournament?.hasUserRegistered
        : false;

    const participantsQuery = useTournamentParticipants(
        id,
        // The participants list only feeds the hero's join gate and the Players tab.
        activeTab === 'overview' || activeTab === 'players',
    );
    const participants = participantsQuery.data ?? EMPTY_PARTICIPANTS;

    const pendingRegistrationsQuery = useTournamentPendingRegistrations(
        id,
        canManage && ((activeTab === 'players' && playersTab === 'registrations')
            || (activeTab === 'teams' && teamsTab === 'registrations')),
    );
    const pendingRegistrations = pendingRegistrationsQuery.data ?? EMPTY_REGISTRATIONS;

    const teamsQuery = useTournamentTeams(id, user?.id, isTeamTournament);
    const teams = teamsQuery.data?.teams ?? EMPTY_TEAMS;
    const userTeam = teamsQuery.data?.userTeam ?? null;

    const openTeamsQuery = useTournamentOpenTeams(id, isTeamTournament && activeTab === 'teams' && teamsTab === 'open');
    const openTeams = openTeamsQuery.data ?? EMPTY_TEAMS;

    // ─── Badge cascade (SignalR-fed, via BadgesContext) ──────────────────
    // Pending team/solo registrations awaiting the organizer's approval.
    const pendingRegCount = tournamentApprovals(id)?.registrations ?? 0;
    // Open admin-help requests live in the bracket → badge the Bracket tab with them.
    const adminHelpCount = tournamentApprovals(id)?.adminHelp ?? 0;
    // Players' new phones waiting for approval — they share the requests inbox with admin help.
    const phoneRequestCount = tournamentApprovals(id)?.verificationPhones ?? 0;
    // Matches with a proposed result awaiting the organizer's approval.
    const pendingApprovalsBadgeCount = tournamentApprovals(id)?.resultApprovals ?? 0;
    // Whether this tournament was created with "results require approval" on. When it's off there
    // is nothing to approve, so the Bracket-tab badge hides that portion entirely.
    const requiresApproval = !!(
        structureQuery.data?.requireResultApproval
        || tournament?.requireResultApproval
        || tournament?.RequireResultApproval
    );

    // The mobile screen lands on Teams/Players depending on the format; the tab list does the same
    // here, so a solo tournament never leaves `teams` selected after the overview resolves.
    useEffect(() => {
        if (!tournament) return;
        if (isTeamTournament && activeTab === 'players') setActiveTab('teams');
        if (!isTeamTournament && activeTab === 'teams') setActiveTab('players');
    }, [tournament, isTeamTournament, activeTab]);

    const invalidate = useCallback((...keys: readonly (readonly unknown[])[]) => {
        keys.forEach(queryKey => queryClient.invalidateQueries({ queryKey }));
    }, [queryClient]);

    // ─── Actions ─────────────────────────────────────────────────────────
    const handleJoin = async (codeOverride?: string) => {
        if (!id || !user?.id) return;
        const joinCode = codeOverride ?? inviteCode;
        if (tournament?.isPrivate && !joinCode && !canManage) { setCodeAction({}); return; }
        setIsRegistering(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.REGISTER_TOURNAMENT, {
                method: 'POST',
                body: JSON.stringify({ TournamentId: id, UserId: user.id, Status: 0, ...(joinCode ? { JoinCode: joinCode } : {}) }),
            });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                if (isRejectedTournamentJoinCode(errorData)) { setInviteCode(null); if (!codeOverride) { setCodeAction({}); return; } }
                throw new Error(errorData.message || i18n.t("tournament:details.joinFailed"));
            }
            showResult('success', i18n.t("tournament:details.congratulations"), i18n.t("tournament:details.registeredSuccess"));
            invalidate(tournamentKeys.overview(id));
        } catch (err: any) {
            if (codeOverride) throw err;
            showResult('error', i18n.t("tournament:details.joinFailedTitle"), getErrorMessage(err));
        } finally {
            setIsRegistering(false);
        }
    };

    const handleJoinTeam = async (teamId: string, requiresTeamApproval?: boolean, codeOverride?: string) => {
        const joinCode = codeOverride ?? inviteCode;
        if (tournament?.isPrivate && !joinCode && !canManage) { setCodeAction({ teamId, requiresApproval: requiresTeamApproval }); return; }
        setJoiningTeamId(teamId);
        try {
            if (requiresTeamApproval) {
                await requestJoinTeam(teamId, joinCode);
                showResult('success', i18n.t("tournament:details.requestSent"), i18n.t("tournament:details.requestSentMessage"));
            } else {
                await joinTeam(teamId, joinCode);
                showResult('success', i18n.t("tournament:details.successExclaim"), i18n.t("tournament:details.joinedTeam"));
            }
            invalidate(tournamentKeys.overview(id), tournamentKeys.teams(id), tournamentKeys.openTeams(id));
        } catch (err: unknown) {
            if (isRejectedTournamentJoinCode(err)) { setInviteCode(null); if (!codeOverride) { setCodeAction({ teamId, requiresApproval: requiresTeamApproval }); return; } }
            if (codeOverride) throw err;
            showResult('error', requiresTeamApproval ? i18n.t("tournament:details.requestFailed") : i18n.t("tournament:details.joinFailedTitle"), getErrorMessage(err));
        } finally {
            setJoiningTeamId(null);
        }
    };

    const handleCloseRegistration = async () => {
        if (!id) return;
        setIsRegistrationBusy(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.CLOSE_REGISTRATION(id), { method: 'POST' });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            showResult('success', i18n.t("common:success"), i18n.t("tournament:details.registrationClosed"));
            invalidate(tournamentKeys.overview(id));
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setIsRegistrationBusy(false);
        }
    };

    const handleOpenRegistration = async () => {
        if (!id) return;
        setIsRegistrationBusy(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.OPEN_REGISTRATION(id), { method: 'POST' });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            showResult('success', i18n.t("common:success"), i18n.t("tournament:details.registrationOpened"));
            invalidate(tournamentKeys.overview(id));
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setIsRegistrationBusy(false);
        }
    };

    const handleApprove = async (registrationId: string) => {
        setProcessingId(registrationId);
        try {
            // The endpoint takes the bare id as a raw JSON string (a quoted GUID), not an object.
            const response = await authenticatedFetch(ENDPOINTS.APPROVE_REGISTRATION, {
                method: 'POST',
                body: JSON.stringify(registrationId),
            });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            showResult('success', i18n.t("tournament:details.approvedTitle"), i18n.t("tournament:details.approvedMessage"));
            invalidate(
                tournamentKeys.pendingRegistrations(id),
                tournamentKeys.participants(id),
                tournamentKeys.overview(id),
                tournamentKeys.teams(id),
            );
            refreshBadges();
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setProcessingId(null);
        }
    };

    const handleReject = async (registrationId: string) => {
        setProcessingId(registrationId);
        try {
            const response = await authenticatedFetch(ENDPOINTS.REJECT_REGISTRATION, {
                method: 'POST',
                body: JSON.stringify(registrationId),
            });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            showResult('success', i18n.t("tournament:details.rejectedTitle"), i18n.t("tournament:details.rejectedMessage"));
            invalidate(tournamentKeys.pendingRegistrations(id));
            refreshBadges();
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setProcessingId(null);
        }
    };

    const handleApproveAll = async () => {
        if (pendingRegistrations.length === 0) return;

        const ids = pendingRegistrations
            .filter(reg => {
                const isTeam = reg.isTeamRegistration || reg.IsTeamRegistration;
                if (isTeam && tournament?.teamSize) {
                    // A complete LINEUP is what makes a team approvable — reserves are optional, so
                    // counting the whole roster would let a squad with a short side through.
                    return rosterInfo(reg, tournament).isLineupFull;
                }
                return true;
            })
            // Deliberately `Id || id || registrationId` here while the row buttons read
            // `id || registrationId || Id` — both orders are copied from the mobile screen.
            .map(reg => reg.Id || reg.id || reg.registrationId);

        if (ids.length === 0) return;

        setProcessingId('all');
        try {
            const response = await authenticatedFetch(ENDPOINTS.APPROVE_ALL_REGISTRATIONS, {
                method: 'POST',
                body: JSON.stringify(ids),
            });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            showResult('success', i18n.t("common:success"), i18n.t("tournament:details.allApproved"));
            invalidate(
                tournamentKeys.pendingRegistrations(id),
                tournamentKeys.participants(id),
                tournamentKeys.overview(id),
                tournamentKeys.teams(id),
            );
            refreshBadges();
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setProcessingId(null);
        }
    };

    const handleRemoveParticipant = async (participantUserId: string) => {
        if (!id) return;
        // The confirmation stays up with a spinner and is dismissed in the finally, so it can't be
        // clicked twice while the request is in flight.
        setProcessingId(participantUserId);
        try {
            const response = await authenticatedFetch(ENDPOINTS.REMOVE_PARTICIPANT(id, participantUserId), {
                method: 'POST',
            });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            showResult('success', i18n.t("common:success"), i18n.t("tournament:details.participantRemoved"));
            invalidate(tournamentKeys.participants(id), tournamentKeys.overview(id));
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setProcessingId(null);
            setRemoveParticipantTarget(null);
        }
    };

    const handleRemoveTeam = async (teamId: string, teamName: string) => {
        setRemovingTeamId(teamId);
        try {
            const response = await authenticatedFetch(ENDPOINTS.REMOVE_TEAM_FROM_TOURNAMENT(id, teamId), {
                method: 'POST',
            });
            if (!response.ok) throw new Error(await response.text().catch(() => i18n.t("tournament:details.removeTeamFailed")));
            showResult('success', i18n.t("tournament:details.teamRemovedTitle"), i18n.t("tournament:details.teamRemovedMessage", { teamName: teamName }));
            invalidate(tournamentKeys.teams(id), tournamentKeys.overview(id));
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setRemovingTeamId(null);
            setRemoveTeamTarget(null);
        }
    };

    // A swap rewrites the roster label on every match the outgoing player was in, so the bracket /
    // standings have to be re-read too — the participant list alone would still show the old name
    // inside the fixtures.
    const handleParticipantSwapped = (incomingUsername: string) => {
        setParticipantSwapTarget(null);
        showResult('success', i18n.t("tournament:details.playerReplaced"), i18n.t("tournament:details.playerReplacedMessage", { username: incomingUsername }));
        invalidate(tournamentKeys.participants(id), tournamentKeys.overview(id));
    };

    // ─── Bracket actions (organizer) ─────────────────────────────────────

    /**
     * Guards the entrant count before we bother the organiser with the draw picker (or the server)
     * — Double Elimination can't build a losers bracket with fewer than 4.
     */
    const entrantCountTooLowMessage = (): string | null => {
        const entrantCount = Number(tournament?.numberOfParticipants ?? 0);
        if (tournament?.format === TournamentFormat.DoubleElimination && entrantCount > 0 && entrantCount < 4) {
            return i18n.t("tournament:details.doubleElimMinParticipants", { count: entrantCount });
        }
        return null;
    };

    const fetchDrawOptions = async () => {
        if (!id) return;
        setIsLoadingDrawOptions(true);
        setDrawOptionsError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.BRACKET_DRAW_OPTIONS(id));
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            const data = await response.json();
            setDrawOptions(data?.result || data);
        } catch (err: any) {
            setDrawOptions(null);
            setDrawOptionsError(getErrorMessage(err));
        } finally {
            setIsLoadingDrawOptions(false);
        }
    };

    /**
     * Formats with a real choice open the picker; the rest (League, Swiss) generate straight away
     * with the random draw they've always used.
     */
    const handleStartBracket = () => {
        const tooLow = entrantCountTooLowMessage();
        if (tooLow) {
            showResult('error', i18n.t("tournament:details.cannotCreateBracket"), tooLow);
            return;
        }

        if (!SEEDING_CHOICE_FORMATS.includes(Number(tournament?.format))) {
            // No draw to set up — but starting the tournament still notifies everyone, so confirm.
            setShowStartConfirm(true);
            return;
        }

        setDrawOptions(null);
        setShowDrawModal(true);
        fetchDrawOptions();
    };

    const handleCreateBracket = async (
        seedingMode: BracketSeedingMode = BracketSeedingMode.Random,
        drawPlan: BracketDrawPlan | null = null,
    ) => {
        if (!id) return;

        const tooLow = entrantCountTooLowMessage();
        if (tooLow) {
            showResult('error', i18n.t("tournament:details.cannotCreateBracket"), tooLow);
            return;
        }

        setIsCreatingBracket(true);
        try {
            const isGroupStage = tournament?.format === TournamentFormat.GroupStageWithKnockout;

            const response = await authenticatedFetch(ENDPOINTS.CREATE_BRACKET, {
                method: 'POST',
                body: JSON.stringify({
                    TournamentId: id,
                    GroupsCount: isGroupStage ? (tournament?.groupsCount || null) : null,
                    QualifiersPerGroup: isGroupStage ? (tournament?.qualifiersPerGroup || null) : null,
                    SeedingMode: seedingMode,
                    DrawPlan: drawPlan,
                }),
            });

            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));

            setShowDrawModal(false);
            showResult('success', i18n.t("common:success"), i18n.t("tournament:details.bracketCreated"));
            invalidate(tournamentKeys.structure(id), tournamentKeys.overview(id));
        } catch (err: any) {
            // The picker stays open on failure so a rejected plan can be corrected in place.
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setIsCreatingBracket(false);
        }
    };

    /**
     * Admin: draw (or re-draw) the knockout bracket from the finished group standings on demand.
     * Shown after a reset, or whenever the groups are complete but the bracket hasn't been drawn.
     */
    const handleDrawBracket = async () => {
        if (!id) return;
        setIsResettingBracket(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DRAW_BRACKET(id), { method: 'POST' });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            showResult('success', i18n.t("tournament:details.bracketDrawn"), i18n.t("tournament:details.bracketDrawnMessage"));
            invalidate(tournamentKeys.structure(id), tournamentKeys.overview(id));
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setIsResettingBracket(false);
        }
    };

    const performResetBracket = async () => {
        if (!id) return;
        setResetConfirmCount(null);
        setIsResettingBracket(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.RESET_BRACKET(id), { method: 'POST' });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            showResult('success',
                i18n.t("tournament:details.bracketResetTitle"),
                i18n.t("tournament:details.bracketResetMessage"),
            );
            invalidate(tournamentKeys.structure(id), tournamentKeys.overview(id));
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setIsResettingBracket(false);
        }
    };

    const handleSwapSeeds = async (aId: string, bId: string) => {
        if (!id) return;
        setIsSwappingSeeds(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.SWAP_BRACKET(id), {
                method: 'POST',
                body: JSON.stringify({ ParticipantAId: aId, ParticipantBId: bId }),
            });
            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));
            setShowSwapBracketModal(false);
            showResult('success', i18n.t("tournament:details.positionsSwapped"), i18n.t("tournament:details.positionsSwappedMessage"));
            invalidate(tournamentKeys.structure(id));
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        } finally {
            setIsSwappingSeeds(false);
        }
    };

    const handleSaveSchedule = async (openAtStr: string | null, deadlineStr: string | null, format: RoundFormatChange) => {
        if (!id || !scheduleTarget) return;

        const target = scheduleTarget;
        setScheduleTarget(null);

        try {
            const response = await authenticatedFetch(ENDPOINTS.SET_ROUND_SCHEDULE(id), {
                method: 'PUT',
                body: JSON.stringify({
                    RoundNumber: target.roundNumber,
                    Deadline: deadlineStr ? new Date(deadlineStr.replace(' ', 'T')).toISOString() : null,
                    RoundStart: openAtStr ? new Date(openAtStr.replace(' ', 'T')).toISOString() : null,
                    StageId: target.stageId ?? null,
                    // Declarative save: an empty field in the modal means "no open time" (round is
                    // open) / "no deadline" — without these flags the backend treats null as "keep".
                    ClearRoundStart: !openAtStr,
                    ClearDeadline: !deadlineStr,
                }),
            });

            if (!response.ok) throw new Error(await response.text().catch(() => 'No response body'));

            if (format.changed) {
                const formatResponse = await authenticatedFetch(ENDPOINTS.SET_ROUND_BEST_OF(id), {
                    method: 'PUT',
                    body: JSON.stringify({ RoundNumber: target.roundNumber, StageId: target.stageId ?? null, BestOf: format.bestOf, TiebreakBestOf: format.tiebreakBestOf, ClearBestOf: format.bestOf == null }),
                });
                if (!formatResponse.ok) {
                    invalidate(tournamentKeys.structure(id));
                    throw new Error('Schedule saved. Series format: ' + await formatResponse.text());
                }
            }
            showResult('success', i18n.t("common:success"), i18n.t("web:copy.roundSaved"));
            invalidate(tournamentKeys.structure(id));
        } catch (err: any) {
            showResult('error', i18n.t("common:error"), getErrorMessage(err));
        }
    };

    // ─── Match modal + admin inboxes ─────────────────────────────────────
    const fetchAdminHelpRequests = useCallback(async () => {
        if (!id) return;
        setIsLoadingAdminHelp(true);
        setAdminHelpError(null);
        const loadHelpRequests = async (): Promise<AdminHelpRequestItem[]> => {
            const response = await authenticatedFetch(ENDPOINTS.GET_ADMIN_HELP_REQUESTS(id));
            if (!response.ok) throw new Error(await response.text().catch(() => '') || i18n.t('common:loadFailed'));
            const data = await response.json();
            return (Array.isArray(data) ? data : []).map((it: any): AdminHelpRequestItem => ({
                matchId: it.matchId || it.MatchId,
                teamMatchId: it.teamMatchId ?? it.TeamMatchId ?? null,
                roundNumber: it.roundNumber ?? it.RoundNumber ?? null,
                groupName: it.groupName ?? it.GroupName ?? null,
                homeTeamName: it.homeTeamName ?? it.HomeTeamName ?? null,
                awayTeamName: it.awayTeamName ?? it.AwayTeamName ?? null,
                status: it.status ?? it.Status ?? 0,
                scheduledStartTime: it.scheduledStartTime ?? it.ScheduledStartTime ?? null,
                requestedByUserId: it.requestedByUserId ?? it.RequestedByUserId ?? null,
                requestedByUsername: it.requestedByUsername ?? it.RequestedByUsername ?? null,
                requestedOn: it.requestedOn ?? it.RequestedOn ?? null,
                homeUserId: it.homeUserId ?? it.HomeUserId ?? null,
                homeUsername: it.homeUsername ?? it.HomeUsername ?? null,
                homeAvatarUrl: it.homeAvatarUrl ?? it.HomeAvatarUrl ?? null,
                awayUserId: it.awayUserId ?? it.AwayUserId ?? null,
                awayUsername: it.awayUsername ?? it.AwayUsername ?? null,
                awayAvatarUrl: it.awayAvatarUrl ?? it.AwayAvatarUrl ?? null,
            }));
        };

        // Two lists that stand on their own: one failing must not hide the other.
        const [help, phones] = await Promise.allSettled([loadHelpRequests(), fetchPendingVerificationPhones(id)]);
        if (help.status === 'fulfilled') setAdminHelpRequests(help.value);
        if (phones.status === 'fulfilled') setPhoneRequests(phones.value);
        const failure = help.status === 'rejected' ? help.reason : phones.status === 'rejected' ? phones.reason : null;
        if (failure) {
            console.error('Requests inbox fetch error:', failure);
            setAdminHelpError(getErrorMessage(failure) || i18n.t('tournament:phoneRequests.failed'));
        }
        setIsLoadingAdminHelp(false);
    }, [id]);

    /** Approve or reject a player's new phone. Errors are thrown back to the card, which shows them. */
    const handlePhoneDecision = async (request: TournamentPhoneRequest, approve: boolean) => {
        try {
            await decideVerificationPhone(id, request, approve);
            setPhoneRequests(items => items.filter(item => item.id !== request.id || item.requestedPhone.userDeviceId !== request.requestedPhone.userDeviceId));
            refreshBadges();
        } catch (err) {
            // The request may have been replaced or decided elsewhere — show the inbox as it is now.
            await fetchAdminHelpRequests();
            throw err;
        }
    };

    const fetchPendingApprovals = async () => {
        if (!id || !canManage || !requiresApproval) return;
        setIsLoadingApprovals(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.GET_PENDING_APPROVALS(id));
            if (!response.ok) return;
            const data = await response.json();
            setPendingApprovals((Array.isArray(data) ? data : []).map((it: any): PendingApprovalItem => ({
                matchId: it.matchId || it.MatchId,
                roundNumber: it.roundNumber ?? it.RoundNumber ?? null,
                groupName: it.groupName ?? it.GroupName ?? null,
                homeTeamName: it.homeTeamName ?? it.HomeTeamName ?? null,
                awayTeamName: it.awayTeamName ?? it.AwayTeamName ?? null,
                status: it.status ?? it.Status ?? 0,
                scheduledStartTime: it.scheduledStartTime ?? it.ScheduledStartTime ?? null,
                proposedHomeScore: it.proposedHomeScore ?? it.ProposedHomeScore ?? null,
                proposedAwayScore: it.proposedAwayScore ?? it.ProposedAwayScore ?? null,
                proposedByUserId: it.proposedByUserId ?? it.ProposedByUserId ?? null,
                proposedByUsername: it.proposedByUsername ?? it.ProposedByUsername ?? null,
                homeUserId: it.homeUserId ?? it.HomeUserId ?? null,
                homeUsername: it.homeUsername ?? it.HomeUsername ?? null,
                homeAvatarUrl: it.homeAvatarUrl ?? it.HomeAvatarUrl ?? null,
                awayUserId: it.awayUserId ?? it.AwayUserId ?? null,
                awayUsername: it.awayUsername ?? it.AwayUsername ?? null,
                awayAvatarUrl: it.awayAvatarUrl ?? it.AwayAvatarUrl ?? null,
            })));
            // Reconcile the pill/tab badge with the authoritative list just fetched. The badge
            // cascade normally updates via the BadgesUpdated push, but that push is lost when the
            // SignalR connection is down — leaving a stale count that this fetch proves wrong.
            refreshBadges();
        } catch (err) {
            console.error('Pending approvals fetch error:', err);
        } finally {
            setIsLoadingApprovals(false);
        }
    };

    // Admins see the help-request inbox on the bracket tab; refresh whenever it opens.
    useEffect(() => {
        if (activeTab === 'bracket' && canManage) fetchAdminHelpRequests();
    }, [activeTab, canManage, fetchAdminHelpRequests]);

    // ─── Deep links ──────────────────────────────────────────────────────
    // Mobile's route params (openAdminHelp / focusMatchId / focusTeamMatchId / focusMatchTab /
    // focusTeamId — see the deep-link effect in TournamentDetailsScreen) become query params here,
    // because a web link has to survive being pasted into a browser and forwarded to someone else:
    //
    //   /tournament/:id?match=<matchId>&tab=chat   one game — result, chat, stream
    //   /tournament/:id?teamMatch=<teamMatchId>    a whole Team-vs-Team tie
    //   /tournament/:id?team=<teamId>              a team's roster on the Open tab
    //   /tournament/:id?adminHelp=1                the organizer's help-request inbox
    //
    // Ids and tab names only. Nothing user-identifying goes in a query string — it lands in
    // history, in server logs and in whatever the link is pasted into; that is why the
    // reset-password flow carries the email in router state instead.
    //
    // Read once, then strip the params with `replace`, exactly like mobile's
    // `navigation.setParams({ … : undefined })`: without that, closing the modal and hitting
    // refresh (or Back) would re-open it, and the user would have no way off the page.
    const [searchParams, setSearchParams] = useSearchParams();
    // The consumed query string, not a boolean: StrictMode invokes the effect twice against the
    // same params (skip the second), while jumping straight from one tournament's deep link to
    // another's reuses this component instance without remounting — a boolean would swallow the
    // second link entirely.
    const handledQuery = useRef<string | null>(null);

    useEffect(() => {
        if (searchParams.has('code')) { const next = new URLSearchParams(searchParams); next.delete('code'); setSearchParams(next, { replace: true }); }
        const raw = searchParams.toString();
        if (handledQuery.current === raw) return;

        const matchId = searchParams.get('match');
        const teamMatchId = searchParams.get('teamMatch');
        const teamId = searchParams.get('team');
        const adminHelp = searchParams.get('adminHelp');
        if (!matchId && !teamMatchId && !teamId && !adminHelp) return;

        handledQuery.current = raw;

        if (matchId) {
            // A team tournament's sub-match id is welcome here: the solo modal resolves the pairing
            // and score out of the parent tie, and it is the one with chat, stream and the
            // help-resolve action. `?tab=` picks which of its tabs opens; chat is the default,
            // because the links that carry a match id come from a chat notification.
            setSelectedMatch({ id: matchId, canRevert: false, isRoundLocked: false });
            setMatchModalDefaultTab(searchParams.get('tab') === 'match' ? 'match' : 'chat');
        } else if (teamMatchId) {
            // No specific game — open the tie's overview.
            setSelectedTeamMatchId(teamMatchId);
        } else if (teamId) {
            // Land on Teams → Open with that team expanded, so its roster and Join button are what
            // the visitor sees. Mobile raises a join *confirmation* here; this app has no such
            // prompt, and inventing one would be a new flow rather than a ported link.
            setActiveTab('teams');
            setTeamsTab('open');
            setExpandedTeamId(teamId);
        } else if (adminHelp) {
            setShowAdminHelpModal(true);
            fetchAdminHelpRequests();
        }

        // Only the keys we consumed, so an unrelated param on the URL survives.
        const rest = new URLSearchParams(searchParams);
        ['match', 'teamMatch', 'team', 'tab', 'adminHelp'].forEach(key => rest.delete(key));
        setSearchParams(rest, { replace: true });
    }, [searchParams, setSearchParams, fetchAdminHelpRequests]);

    /**
     * A bracket card was clicked. Same gate as mobile's handleMatchPress: both sides present and a
     * status the modal can render. A locked round is view-only for non-organizers, so it doesn't open.
     */
    const handleMatchClick = (match: BracketMatchData) => {
        if (!match.home || !match.away) return;
        // Pending (1), Live (2), Completed (3, 4) and NoShow (5). A no-show is terminal but
        // reversible — the modal is where an admin undoes it, so it must stay openable.
        if (![1, 2, 3, 4, 5, 6].includes(Number(match.status))) return;
        if (match.isRoundLocked && !canManage) {
            showResult('info', i18n.t("tournament:details.roundLocked"), i18n.t("tournament:details.roundLockedMessage"));
            return;
        }
        setSelectedMatch({ ...match, canRevert: match.canRevert ?? (match as any).CanRevert ?? false });
        setMatchModalDefaultTab('match');
    };

    const handleExportBracketPdf = async (includeSchedule = false) => {
        if (!id) return;
        setIsExportingPdf(true);
        try {
            const suffix = includeSchedule ? '_schedule' : '';
            await downloadAuthenticatedFile(
                ENDPOINTS.EXPORT_BRACKET_PDF(id, includeSchedule),
                `${safeFileBase(tournament?.name, id)}_bracket${suffix}.pdf`,
            );
        } catch (err: any) {
            showResult('error', i18n.t("tournament:details.exportFailed"), err?.message || i18n.t("web:copy.pdfExportFailed"));
        } finally {
            setIsExportingPdf(false);
        }
    };

    /**
     * The schedule option only changes the PDF for group-stage / league tournaments (it adds
     * round-by-round fixture pages there); a pure bracket would export an identical file either way.
     * So only offer the chooser when it actually matters — otherwise export directly.
     */
    const scheduleAffectsExport = stages.some(s => {
        const t = s.type ?? s.Type;
        return t === StageType.GroupStage || t === StageType.League;
    });

    const handleExportPress = () => {
        setShowExportModal(true);
    };

    /**
     * Team-tournament bracket card. Its `id` is the TEAM match id, which the solo modal can't render
     * (it would resolve a sub-match out of the tie and show an empty 0:0), so it opens the team
     * overview instead. Same round-lock gate as the solo path.
     */
    const handleTeamMatchClick = (match: BracketMatchData) => {
        if (!match.home || !match.away) return;
        if (match.isRoundLocked && !canManage) {
            showResult('info', i18n.t("tournament:details.roundLocked"), i18n.t("tournament:details.roundLockedMessage"));
            return;
        }
        if (!match.id) return;
        setSelectedTeamMatchId(match.id);
    };

    /**
     * Drill from one game of a tie into the shared match page (result · chat · stream). The team
     * modal has no reporting surface of its own — this reshapes the sub-match into the partial the
     * solo modal expects, exactly as mobile's handleOpenSubMatchFromTeam does.
     */
    const handleOpenSubMatchFromTeam = (sub: SubMatchDto, tab: 'match' | 'chat') => {
        // Backend MatchStatus: 1 Pending, 2 Scheduled, 3 Live, 4 Completed, 5 NoShow. Only Completed
        // (or an explicit winner — a draw can be Completed without one) means the game has a result.
        // Don't infer "done" from non-null scores: revert/edit can leave 0:0 ghosts on a Pending row,
        // which would flip a never-played game into the Final Score / Edit-Delete view.
        const isDone = !!sub.winnerUserId || sub.status === 'Completed' || sub.status === 4;

        // The solo modal derives 'completed' / 'ready_phase' from a NUMERIC code (3 = completed →
        // result + edit/delete; 2 = ready → the report form). A string here falls through to the
        // default and wrongly shows the submit form on a played game.
        const numericStatus = isDone ? 3 : 2;

        // Players keep edit/delete on their own finished game when no approval gate is in play;
        // hub owners/admins already get them via the modal's privileged path.
        const me = user?.id?.toLowerCase();
        const isPlayerOfSub = !!me && (
            sub.homePlayer?.userId?.toLowerCase() === me ||
            sub.awayPlayer?.userId?.toLowerCase() === me
        );

        setReturnToTeamMatchId(selectedTeamMatchId);
        setSelectedTeamMatchId(null);
        setSelectedMatch({
            id: sub.matchId,
            status: numericStatus,
            roundName: 'Team Match',
            home: sub.homePlayer
                ? { participantId: '', seed: 0, isWinner: false, userId: sub.homePlayer.userId, username: sub.homePlayer.username, score: sub.homeScore ?? null }
                : null,
            away: sub.awayPlayer
                ? { participantId: '', seed: 0, isWinner: false, userId: sub.awayPlayer.userId, username: sub.awayPlayer.username, score: sub.awayScore ?? null }
                : null,
            canRevert: isDone && isPlayerOfSub && !requiresApproval,
            isRoundLocked: false,
        } as Partial<BracketMatchData>);
        setMatchModalDefaultTab(tab);
    };

    /**
     * Closing the solo modal. If the game was opened from a tie, drop back onto the team overview —
     * unless the modal closed on its way to a player's profile, in which case the route has already
     * changed and re-raising the team modal over the new page would be wrong.
     */
    const handleCloseMatchModal = () => {
        setSelectedMatch(null);
        if (!returnToTeamMatchId) return;
        const back = returnToTeamMatchId;
        const from = window.location.pathname;
        setReturnToTeamMatchId(null);
        setTimeout(() => {
            if (window.location.pathname === from) setSelectedTeamMatchId(back);
        }, 0);
    };

    /**
     * The admin picked a problematic match — open it like a regular bracket match so the chat tab and
     * the resolve action are available. Land on chat, where the conversation that triggered it lives.
     */
    const handleHelpRequestSelect = (item: AdminHelpRequestItem) => {
        setShowAdminHelpModal(false);
        setSelectedMatch(inboxMatchShell(item.matchId, item.status, item.groupName, item.roundNumber, item.scheduledStartTime, {
            homeUserId: item.homeUserId, homeUsername: item.homeUsername,
            awayUserId: item.awayUserId, awayUsername: item.awayUsername,
        }));
        setMatchModalDefaultTab('chat');
    };

    /** The admin clicked a match awaiting result approval — open it on the match tab. */
    const handleApprovalSelect = (item: PendingApprovalItem) => {
        setShowApprovalsModal(false);
        setSelectedMatch(inboxMatchShell(item.matchId, item.status, item.groupName, item.roundNumber, item.scheduledStartTime, {
            homeUserId: item.homeUserId, homeUsername: item.homeUsername,
            awayUserId: item.awayUserId, awayUsername: item.awayUsername,
        }));
        setMatchModalDefaultTab('match');
    };

    /**
     * The match modal reports something changed. The backend now returns the refreshed structure
     * inline on matchResult / approve / reject, but a react-query cache is the source of truth here,
     * so we invalidate rather than write the payload in — one refetch, no divergence risk.
     */
    const handleMatchUpdated = () => {
        invalidate(tournamentKeys.structure(id), tournamentKeys.overview(id));
        // Pill counts come from the BadgesContext cascade; an organizer approving someone else's
        // result isn't pushed on every path, so invalidate eagerly.
        refreshBadges();
        // The HELP REQUESTS pill renders from this locally fetched list (not the cascade), and
        // resolving from the match modal doesn't re-enter the bracket tab.
        if (canManage) fetchAdminHelpRequests();
    };

    /**
     * One Share button, opening the card. It used to share the link directly; now it matches
     * mobile's `handleShare` and raises ShareTournamentCardModal, which offers "Share Link" as its
     * secondary action. Two header buttons for "share the picture" and "share the link" would be
     * an odd split of one intent, and this header is already carrying four controls.
     */
    const handleShare = () => {
        if (!tournament) return;
        setShareCardVisible(true);
    };

    const handleRefresh = useCallback(() => {
        invalidate(
            tournamentKeys.overview(id),
            tournamentKeys.structure(id),
            tournamentKeys.participants(id),
            tournamentKeys.pendingRegistrations(id),
            tournamentKeys.teams(id),
            tournamentKeys.openTeams(id),
        );
    }, [id, invalidate]);

    // ─── Full-page states ────────────────────────────────────────────────
    // react-query parks a query in fetchStatus 'paused' — not 'error' — when it can't reach the
    // network at all. Checked before isPending, or this renders a spinner that never resolves.
    const isOffline = overviewQuery.fetchStatus === 'paused' && !tournament;

    if (isOffline) {
        return (
            <div>
                <PageHeader title={i18n.t("tournament:details.headerTournament")} showBack backTo="/tournaments" />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <div className="w-16 h-16 rounded-xl bg-amber-500/10 flex items-center justify-center mb-4">
                        <WifiOff size={28} className="text-warning" />
                    </div>
                    <p className="text-sm text-warning text-center font-semibold mb-1">{i18n.t("web:offline.title")}</p>
                    <p className="text-xs text-ink-5 text-center">
                        {i18n.t("web:copy.offlineHint")}{' '}</p>
                </div>
            </div>
        );
    }

    if (overviewQuery.isPending) {
        return (
            <div>
                <PageHeader title={i18n.t("tournament:details.headerTournament")} showBack backTo="/tournaments" />
                <div className="flex flex-col items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin text-primary" />
                    <p className="text-muted-foreground mt-4">{i18n.t("tournament:details.loadingTournament")}</p>
                </div>
            </div>
        );
    }

    if (overviewQuery.isError || !tournament) {
        return (
            <div>
                <PageHeader title={i18n.t("tournament:details.headerTournament")} showBack backTo="/tournaments" />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-destructive mt-4 text-center font-medium">
                        {overviewQuery.error ? getErrorMessage(overviewQuery.error) : i18n.t("tournament:details.tournamentNotFound")}
                    </p>
                    <Button onClick={() => overviewQuery.refetch()} className="mt-6">{i18n.t("common:retry")}</Button>
                </div>
            </div>
        );
    }

    const tabs: PremiumTabItem[] = [
        { label: i18n.t("tournament:details.tabOverview"), value: 'overview', icon: <LayoutGrid size={12} /> },
        {
            label: i18n.t("tournament:formatGroup.bracket"),
            value: 'bracket',
            icon: <GitMerge size={12} />,
            // Result approvals (when required) + open admin-help requests both live in the bracket.
            // Both counts come from BadgesContext (SignalR-fed) so this stays live without any extra
            // fetching.
            badge: ((canManage && requiresApproval ? pendingApprovalsBadgeCount : 0) + adminHelpCount + phoneRequestCount) || undefined,
            badgeTone: 'alert',
        },
        isTeamTournament
            ? {
                label: i18n.t("tournament:details.tabTeams"), value: 'teams', icon: <Users size={12} />,
                badge: canManage && pendingRegCount > 0 ? pendingRegCount : undefined,
                badgeTone: 'alert' as const,
            }
            : {
                label: i18n.t("tournament:details.tabPlayers"), value: 'players', icon: <Users size={12} />,
                badge: canManage && pendingRegCount > 0 ? pendingRegCount : undefined,
                badgeTone: 'alert' as const,
            },
    ];

    const isRefreshing = overviewQuery.isRefetching || participantsQuery.isRefetching
        || teamsQuery.isRefetching || structureQuery.isRefetching;

    // Computed here (not inside BracketTab) because the Swap Seeds modal is a page-level modal and
    // needs the same list the button's enabled state was derived from.
    const swappableTeams = getSwappableBracketTeams(stages);

    /**
     * Admin inbox pills, rendered inline with the bracket's zoom controls (left side of the same
     * row). The counts come from BadgesContext (SignalR-fed) so they stay live without extra
     * fetching — deliberately NOT Math.max'd with the loaded lists: after an approve the push drops
     * the badge, but the stale list would keep the old higher number on screen.
     */
    const requestsInboxCount = adminHelpRequests.length + phoneRequests.length;
    const progressPercent = progressSummary.total > 0 ? Math.round((progressSummary.done / progressSummary.total) * 100) : 0;
    const adminPills = canManage ? (
        <div className="flex flex-row items-center gap-1.5 flex-wrap">
            {/* Which fixtures each round still owes — opens the round-by-round sheet. */}
            {progressSummary.total > 0 && (
                <button
                    type="button"
                    onClick={() => setShowProgressModal(true)}
                    className={cn(
                        'flex flex-row items-center gap-2 h-8 px-3 rounded-lg border text-sm transition-colors',
                        progressSummary.remaining > 0
                            ? 'bg-card border-ink/10 text-ink-2 hover:border-ink/20 hover:text-ink'
                            : 'bg-primary/[0.08] border-primary/30 text-primary',
                    )}
                >
                    {progressSummary.remaining > 0 ? <BarChart3 size={14} className="text-info" /> : <CheckCheck size={14} />}
                    <span className="font-medium">{i18n.t("tournament:details.progress")}</span>
                    <span className="text-xs font-semibold tabular-nums">{progressPercent}%</span>
                    <span aria-hidden className="h-1.5 w-10 overflow-hidden rounded-full bg-ink/[0.08]">
                        <span className={cn('block h-full rounded-full', progressSummary.remaining > 0 ? 'bg-info' : 'bg-primary')} style={{ width: `${progressPercent}%` }} />
                    </span>
                </button>
            )}
            <button
                type="button"
                onClick={() => { setShowAdminHelpModal(true); fetchAdminHelpRequests(); }}
                className={cn(
                    'flex flex-row items-center gap-2 h-8 px-3 rounded-lg border text-sm transition-colors',
                    requestsInboxCount > 0
                        ? 'bg-warning/[0.08] border-warning/30 text-warning'
                        : 'bg-card border-ink/10 text-ink-3 hover:border-ink/20 hover:text-ink',
                )}
            >
                <Hand size={14} />
                <span className="font-medium">{i18n.t("tournament:phoneRequests.inboxTitle")}</span>
                {requestsInboxCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-warning flex items-center justify-center text-[11px] font-semibold text-white">
                        {requestsInboxCount}
                    </span>
                )}
            </button>
            {requiresApproval && (
                <button
                    type="button"
                    onClick={() => { setShowApprovalsModal(true); fetchPendingApprovals(); }}
                    className={cn(
                        'flex flex-row items-center gap-2 h-8 px-3 rounded-lg border text-sm transition-colors',
                        pendingApprovalsBadgeCount > 0
                            ? 'bg-primary/[0.08] border-primary/30 text-primary'
                            : 'bg-card border-ink/10 text-ink-3 hover:border-ink/20 hover:text-ink',
                    )}
                >
                    <CheckCheck size={14} />
                    <span className="font-medium">{i18n.t("tournament:details.approvals")}</span>
                    {pendingApprovalsBadgeCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-primary flex items-center justify-center text-[11px] font-semibold text-primary-foreground">
                            {pendingApprovalsBadgeCount}
                        </span>
                    )}
                </button>
            )}
        </div>
    ) : null;

    return (
        <div className="pb-12">
            {/* Page toolbar: the way back on the left, page-level tools on the right. The tournament
                name itself is the page heading, inside the hero. */}
            <div className="flex items-center justify-between gap-4 px-5 pb-4 pt-6 sm:px-8 xl:px-10">
                <button type="button" onClick={() => { if (window.history.state?.idx > 0) navigate(-1); else navigate('/tournaments'); }} className="inline-flex items-center gap-2 rounded-md py-1 pr-2 text-sm font-medium text-ink-3 transition-colors hover:text-ink">
                    <ArrowLeft size={16} />{i18n.t('common:nav.tournaments')}
                </button>
                <div className="flex items-center gap-2">
                    {/* Export is only meaningful once there's a bracket to export, so it appears
                        with the bracket tab — same gate as mobile. Open to any viewer. */}
                    {activeTab === 'bracket' && stages.length > 0 && (
                        <button type="button" onClick={handleExportPress} disabled={isExportingPdf} aria-label={i18n.t("web:copy.exportBracket")} title={i18n.t("web:copy.exportBracket")} className="web-icon-button disabled:opacity-50">
                            {isExportingPdf ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
                        </button>
                    )}
                    <button type="button" onClick={handleRefresh} aria-label={i18n.t("web:refresh")} title={i18n.t("web:refresh")} className="web-icon-button disabled:opacity-50">
                        <RefreshCw size={16} className={cn(isRefreshing && 'animate-spin')} />
                    </button>
                    {/* Nothing more is sent about a finished or cancelled tournament, so nothing to mute. */}
                    {Number(tournament.status) < 4 && (
                        <SourceNotificationsButton
                            kind="tournaments"
                            id={id}
                            name={tournament.name || i18n.t('tournament:details.headerTournament')}
                            avatarUrl={(tournament.hubAvatarUrl ?? tournament.HubAvatarUrl) as string | null | undefined}
                            hubId={tournament.hubId}
                            hubName={tournament.hubName}
                            // Same "your tournaments" as Settings → Notifications: organising, playing or signed up.
                            involved={canManage || isUserRegistered || !!userTeam || (!!user?.username && participants.some(p =>
                                (p.username || (p as any).Username)?.toLowerCase() === user.username.toLowerCase()))}
                        />
                    )}
                    <button type="button" onClick={handleShare} aria-label={i18n.t("tournament:details.shareTournament")} title={i18n.t("tournament:details.shareTournament")} className="web-icon-button disabled:opacity-50">
                        <Share2 size={16} />
                    </button>
                    {/* Organizers get the console, same gate as mobile (canManage). */}
                    {canManage && (
                        <button type="button" onClick={() => navigate(`/tournament/${id}/manage`)} className="desktop-secondary-button" aria-label={i18n.t("tournament:form.manageTournament")}>
                            <Settings size={16} /><span className="hidden sm:inline">{i18n.t("tournament:form.manageTournament")}</span>
                        </button>
                    )}
                </div>
            </div>

            <div>
                <TournamentHero
                    tournament={tournament}
                    user={user}
                    participants={participants}
                    teams={teams}
                    userTeam={userTeam}
                    isLoadingTeams={teamsQuery.isPending && isTeamTournament}
                    isUserRegistered={isUserRegistered}
                    isJoining={isRegistering}
                    inviteCode={inviteCode}
                    onJoin={() => void handleJoin()}
                    onRegisterTeam={() => setShowTeamRegistration(true)}
                />

                <div className="mx-5 mb-8 border-b border-ink/10 sm:mx-8 xl:mx-10">
                    <PremiumTabs
                        variant="underline"
                        tabs={tabs}
                        activeTab={activeTab}
                        onTabChange={val => setActiveTab(val as MainTab)}
                    />
                </div>

                {activeTab === 'overview' && (
                    <OverviewTab
                        tournament={tournament}
                        canManage={canManage}
                        userTeam={userTeam}
                        isLoadingTeams={teamsQuery.isPending && isTeamTournament}
                        isRegistrationBusy={isRegistrationBusy}
                        onOpenRegistration={handleOpenRegistration}
                        onCloseRegistration={handleCloseRegistration}
                    />
                )}

                {activeTab === 'bracket' && (
                    <BracketTab
                        tournament={tournament}
                        stages={stages}
                        user={user}
                        canManage={canManage}
                        isPending={structureQuery.isPending}
                        isOffline={structureQuery.fetchStatus === 'paused' && !structureQuery.data}
                        isError={structureQuery.isError}
                        onRetry={() => structureQuery.refetch()}
                        // Team fixtures deliberately have no handler: their matchId is a TEAM-match
                        // id, and the solo modal resolves a *sub*-match out of that payload — it
                        // would open on an empty 0:0 pairing. Mobile routes those to
                        // TeamMatchDetailModal, which is not ported. Their participant rows still
                        // link to profiles (BracketMatch's own no-handler fallback).
                        onMatchClick={isTeamTournament ? handleTeamMatchClick : handleMatchClick}
                        onEditDeadline={setScheduleTarget}
                        headerLeft={adminPills}
                        isCreatingBracket={isCreatingBracket}
                        isResettingBracket={isResettingBracket}
                        onCreateBracket={handleStartBracket}
                        onDrawBracket={handleDrawBracket}
                        onResetBracket={setResetConfirmCount}
                        onSwapSeeds={() => setShowSwapBracketModal(true)}
                        swappableTeamCount={swappableTeams.length}
                        isPlatformAdmin={isPlatformAdminToken(token)}
                    />
                )}

                {activeTab === 'players' && !isTeamTournament && (
                    <PlayersTab
                        tournament={tournament}
                        user={user}
                        canManage={canManage}
                        playersTab={playersTab}
                        onPlayersTabChange={setPlayersTab}
                        participants={participants}
                        isLoadingParticipants={participantsQuery.isPending}
                        pendingRegistrations={pendingRegistrations}
                        isLoadingPending={pendingRegistrationsQuery.isPending || processingId === 'all'}
                        pendingRegCount={pendingRegCount}
                        processingId={processingId}
                        onApprove={handleApprove}
                        onReject={handleReject}
                        onApproveAll={handleApproveAll}
                        onRemoveParticipant={setRemoveParticipantTarget}
                        onSwapParticipant={setParticipantSwapTarget}
                    />
                )}

                {activeTab === 'teams' && isTeamTournament && (
                    <TeamsTab
                        tournament={tournament}
                        canManage={canManage}
                        isPreStart={isPreStart}
                        teamsTab={teamsTab}
                        onTeamsTabChange={setTeamsTab}
                        teams={teams}
                        isLoadingTeams={teamsQuery.isPending}
                        openTeams={openTeams}
                        isLoadingOpenTeams={openTeamsQuery.isPending}
                        pendingRegistrations={pendingRegistrations}
                        isLoadingPending={pendingRegistrationsQuery.isPending || processingId === 'all'}
                        pendingRegCount={pendingRegCount}
                        userTeam={userTeam}
                        isUserRegistered={isUserRegistered}
                        expandedTeamId={expandedTeamId}
                        onToggleTeam={setExpandedTeamId}
                        joiningTeamId={joiningTeamId}
                        onJoinTeam={handleJoinTeam}
                        removingTeamId={removingTeamId}
                        onRemoveTeam={(teamId, teamName) => setRemoveTeamTarget({ teamId, teamName })}
                        processingId={processingId}
                        onApprove={handleApprove}
                        onReject={handleReject}
                        onApproveAll={handleApproveAll}
                    />
                )}
            </div>

            {/* ─── Modals ─────────────────────────────────────────────────── */}
            <StatusModal
                visible={showStatusModal}
                type={statusModalConfig.type}
                title={statusModalConfig.title}
                message={statusModalConfig.message}
                onClose={() => setShowStatusModal(false)}
            />

            <JoinByCodeModal visible={!!codeAction} onClose={() => setCodeAction(null)} tournamentId={id} onVerified={async code => {
                setInviteCode(code);
                if (codeAction?.teamId) await handleJoinTeam(codeAction.teamId, codeAction.requiresApproval, code);
                else await handleJoin(code);
            }} />
            <TeamRegistrationModal
                joinCode={inviteCode}
                isPrivate={tournament?.isPrivate && !canManage}
                onCodeAccepted={setInviteCode}
                onCodeRejected={() => setInviteCode(null)}
                visible={showTeamRegistration}
                onClose={() => setShowTeamRegistration(false)}
                tournamentId={id}
                onTeamJoined={() => {
                    setShowTeamRegistration(false);
                    invalidate(tournamentKeys.teams(id), tournamentKeys.overview(id));
                }}
            />

            <SwapParticipantModal
                visible={!!participantSwapTarget}
                onClose={() => setParticipantSwapTarget(null)}
                tournamentId={id}
                outgoing={participantSwapTarget}
                onSwapped={handleParticipantSwapped}
            />

            {/* Removing an entrant deletes their spot outright — unlike a swap, nothing inherits it. */}
            <ConfirmationModal
                visible={!!removeParticipantTarget}
                onClose={() => setRemoveParticipantTarget(null)}
                onConfirm={() => removeParticipantTarget && handleRemoveParticipant(removeParticipantTarget.userId)}
                title={i18n.t("tournament:details.removePlayerTitle")}
                message={i18n.t("tournament:details.removePlayerMessage", { username: removeParticipantTarget?.username })}
                confirmText={i18n.t("tournament:details.removePlayer")}
                isLoading={processingId === removeParticipantTarget?.userId}
                stacked
            />

            {/* Mobile uses a native Alert for this one; the web gets the same ConfirmationModal as
                every other destructive action here. */}
            <ConfirmationModal
                visible={!!removeTeamTarget}
                onClose={() => setRemoveTeamTarget(null)}
                onConfirm={() => removeTeamTarget && handleRemoveTeam(removeTeamTarget.teamId, removeTeamTarget.teamName)}
                title={i18n.t("tournament:details.removeTeamTitle")}
                message={i18n.t("tournament:details.removeTeamMessage", { teamName: removeTeamTarget?.teamName })}
                confirmText={i18n.t("common:remove")}
                isLoading={removingTeamId === removeTeamTarget?.teamId}
            />

            {/* ─── Bracket organizer modals ───────────────────────────────── */}
            <BracketDrawModal
                visible={showDrawModal}
                onClose={() => setShowDrawModal(false)}
                options={drawOptions}
                loading={isLoadingDrawOptions}
                error={drawOptionsError}
                busy={isCreatingBracket}
                onRetry={fetchDrawOptions}
                onConfirm={(mode, plan) => handleCreateBracket(mode, plan)}
            />

            {/* Formats with no draw choice (League, Swiss) still notify everyone on start. */}
            <ConfirmationModal
                visible={showStartConfirm}
                onClose={() => setShowStartConfirm(false)}
                onConfirm={() => { setShowStartConfirm(false); handleCreateBracket(); }}
                title={i18n.t("tournament:details.startTournamentTitle")}
                message={i18n.t("tournament:details.startTournamentMessage", { format: getTournamentFormatLabel(Number(tournament.format)) })}
                confirmText={i18n.t("tournament:details.generateBracket")}
                isDestructive={false}
                stacked
            />

            {/* Destructive — confirm first, surfacing how many fixtures will be deleted. Only
                reachable when no knockout match has been played (front + back guards), so the
                wording doesn't mention discarding results. Mobile uses a native Alert here. */}
            <ConfirmationModal
                visible={resetConfirmCount !== null}
                onClose={() => setResetConfirmCount(null)}
                onConfirm={performResetBracket}
                title={i18n.t("tournament:details.resetBracketConfirmTitle")}
                message={i18n.t("tournament:details.resetBracketConfirmMessage", { suffix: resetConfirmCount ? ` (${resetConfirmCount} matches)` : '' })}
                confirmText={i18n.t("tournament:details.resetBracketAction")}
                isLoading={isResettingBracket}
                stacked
            />

            <SwapBracketModal
                visible={showSwapBracketModal}
                onClose={() => setShowSwapBracketModal(false)}
                teams={showSwapBracketModal ? swappableTeams : []}
                onConfirm={handleSwapSeeds}
                busy={isSwappingSeeds}
            />

            <RoundScheduleModal
                visible={!!scheduleTarget}
                onClose={() => setScheduleTarget(null)}
                onSave={handleSaveSchedule}
                roundNumber={scheduleTarget?.roundNumber || 0}
                initialOpenAt={scheduleTarget?.roundOpenAt || undefined}
                initialDeadline={scheduleTarget?.currentDeadline || undefined}
                initialBestOf={scheduleTarget?.bestOf ?? null}
                initialTiebreakBestOf={scheduleTarget?.tiebreakBestOf ?? null}
                tournamentBestOf={Number(tournament.bestOf ?? 1)}
                hasKnockout={stages.some(stage => [StageType.SingleEliminationBracket, StageType.WinnersBracket, StageType.LosersBracket, StageType.PlayIn].includes(Number(stage.type ?? stage.Type)))}
            />

            {/* ─── Match modal + admin inboxes ────────────────────────────── */}
            {selectedMatch && (
                <MatchDetailsModal
                    visible
                    onClose={handleCloseMatchModal}
                    matchId={selectedMatch.id ?? ''}
                    tournamentId={id}
                    tournamentName={tournament.name}
                    roundName={(selectedMatch as any).roundName || i18n.t("tournament:details.matchDetails")}
                    opponentName={selectedMatch.away?.username ?? ''}
                    // parseUtcDate, not new Date(): backend timestamps carry no Z suffix, so raw
                    // parsing reads the UTC clock as local and shows a shifted kick-off time.
                    scheduledTime={selectedMatch.startTime
                        ? parseUtcDate(selectedMatch.startTime).toLocaleString(undefined, {
                            day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                        })
                        : undefined}
                    // Bracket matches already carry their round deadline, so the modal can show it
                    // immediately instead of waiting for the details round-trip to fill it in.
                    deadline={selectedMatch.roundDeadline ?? undefined}
                    status={toModalStatus(selectedMatch.status)}
                    home={selectedMatch.home ?? undefined}
                    away={selectedMatch.away ?? undefined}
                    evidences={(selectedMatch as any).evidences}
                    hubOwnerId={structureQuery.data?.hubOwnerId}
                    canManage={canManage}
                    isRoundLocked={selectedMatch.isRoundLocked}
                    canRevert={selectedMatch.canRevert}
                    stage={selectedMatch.stage}
                    nextMatchId={selectedMatch.nextMatchId}
                    nextMatchLoserBracketId={selectedMatch.nextMatchLoserBracketId}
                    requireResultApproval={requiresApproval}
                    tournamentStatus={Number(tournament.status)}
                    defaultTab={matchModalDefaultTab}
                    onMatchUpdate={handleMatchUpdated}
                />
            )}

            <ExportBracketModal
                includeStandingsOption={stages.some(stage => [StageType.GroupStage, StageType.League, StageType.Swiss].includes(Number(stage.type ?? stage.Type)))}
                includeScheduleOption={scheduleAffectsExport}
                onCsvSelect={async dataset => {
                    setIsExportingPdf(true);
                    try { await downloadAuthenticatedFile(ENDPOINTS.EXPORT_TOURNAMENT_CSV(id, dataset), `${safeFileBase(tournament?.name, id)}_${dataset}.csv`); }
                    catch (err) { showResult('error', i18n.t("tournament:details.exportFailed"), getErrorMessage(err)); }
                    finally { setIsExportingPdf(false); }
                }}
                visible={showExportModal}
                onClose={() => setShowExportModal(false)}
                onSelect={handleExportBracketPdf}
            />

            {selectedTeamMatchId && (
                <TeamMatchDetailModal
                    visible
                    onClose={() => setSelectedTeamMatchId(null)}
                    matchId={selectedTeamMatchId}
                    tournamentId={id}
                    hubOwnerId={structureQuery.data?.hubOwnerId}
                    canManage={canManage}
                    currentUserId={user?.id}
                    onOpenSubMatch={handleOpenSubMatchFromTeam}
                    // A tie-break nomination or a game result changes the bracket and the rosters'
                    // lineup state, so refresh both — the same pair mobile refetches here.
                    onMatchUpdate={() => {
                        invalidate(tournamentKeys.structure(id));
                        if (isTeamTournament) invalidate(tournamentKeys.teams(id));
                    }}
                />
            )}

            <AdminHelpRequestsModal
                visible={showAdminHelpModal}
                onClose={() => setShowAdminHelpModal(false)}
                requests={adminHelpRequests}
                isLoading={isLoadingAdminHelp}
                onSelect={handleHelpRequestSelect}
                phoneRequests={phoneRequests}
                onPhoneDecision={handlePhoneDecision}
                onOpenProfile={userId => { setShowAdminHelpModal(false); navigate(`/player/${userId}`); }}
                error={adminHelpError}
                onRefresh={fetchAdminHelpRequests}
            />

            <RoundProgressModal
                visible={showProgressModal}
                onClose={() => setShowProgressModal(false)}
                stages={stages}
                isTeamTournament={isTeamTournament}
                onOpenMatch={match => {
                    // Hand the fixture to the same handlers the bracket uses, so the guards (round
                    // locked, missing participants) and the team / solo split stay in one place.
                    // Closing first keeps the two dialogs from stacking.
                    setShowProgressModal(false);
                    if (isTeamTournament) handleTeamMatchClick(match);
                    else handleMatchClick(match);
                }}
                canManage={canManage}
                // Re-reading the structure is what turns a closed round green in the open sheet.
                onRefresh={() => invalidate(tournamentKeys.structure(id))}
            />

            <PendingApprovalsModal
                visible={showApprovalsModal}
                onClose={() => setShowApprovalsModal(false)}
                items={pendingApprovals}
                isLoading={isLoadingApprovals}
                onSelect={handleApprovalSelect}
            />

            {tournament && (
                <ShareTournamentCardModal
                    visible={shareCardVisible}
                    onClose={() => setShareCardVisible(false)}
                    tournamentId={id}
                    name={tournament.name || i18n.t("tournament:details.headerTournament")}
                    status={Number(tournament.status)}
                    isTeam={isTeamTournament}
                    participants={isTeamTournament ? teams.length : (tournament.numberOfParticipants || 0)}
                    teamSize={tournament.teamSize}
                    prize={tournament.prize && Number(tournament.prize) > 0 ? tournament.prize : null}
                    prizeCurrency={tournament.prizeCurrency}
                    format={tournament.format}
                    startDate={tournament.startDate}
                    region={tournament.region}
                    countries={tournament.countries}
                    countryFlags={tournament.countryFlags}
                    hubName={tournament.hubName || null}
                />
            )}
        </div>
    );
}
