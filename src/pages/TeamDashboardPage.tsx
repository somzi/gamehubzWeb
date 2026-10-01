import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    AlertCircle,
    Check,
    Hourglass,
    Loader2,
    LogOut,
    Mail,
    Pencil,
    Repeat,
    Rocket,
    Share2,
    Shield,
    ShieldCheck,
    Trash2,
    User as UserIcon,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { StatusModal } from '../components/modals/StatusModal';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { LineupSwapModal } from '../components/modals/LineupSwapModal';
import type { LineupPlayer } from '../components/modals/LineupSwapModal';
import { useAuth } from '../context/AuthContext';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import {
    approveJoinRequest,
    deleteTeam,
    getMyTeam,
    getTeamJoinRequests,
    kickMember,
    leaveTeam,
    rejectJoinRequest,
    renameTeam,
    swapLineupMember,
} from '../lib/teamApi';
import { shareTeam } from '../lib/share';
import { TEAM_LABELS } from '../lib/teamConstants';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { COLORS } from '../lib/theme';
import { cn } from '../lib/utils';
import { useTournamentOverview } from '../hooks/useTournamentDetails';
import type { TeamDto, TeamJoinRequestDto, TeamMemberDto } from '../types/team';

type StatusConfig = {
    type: 'success' | 'error' | 'info';
    title: string;
    message: string;
    onDismiss?: () => void;
};

type ConfirmConfig = {
    title: string;
    message: string;
    isDestructive: boolean;
    onConfirm: () => Promise<void> | void;
} | null;

/**
 * Web port of gamehubz-mobile/src/screens/TeamDashboardScreen.tsx.
 *
 * Deviations from mobile, all deliberate:
 *  - Mobile receives `teamSize` and `tournamentStatus` as navigation params. A URL can't carry
 *    those honestly, so the page reads them from `useTournamentOverview(tournamentId)` — already
 *    cached from the tournament page the user arrives from — and falls back to the team payload.
 *  - `expo-linear-gradient` becomes CSS `linear-gradient`.
 *  - `shareTeam` keeps its name but comes from `lib/share.ts`, the web port of the mobile module:
 *    `navigator.share` with a clipboard fallback, pointing at this app rather than at
 *    share.codespheresolutions.dev. There is no team *card* — mobile doesn't ship one either.
 *  - Leaving or deleting the team navigates back to the tournament rather than `goBack()`, which
 *    on a deep-linked page would have nowhere to go.
 */
export default function TeamDashboardPage() {
    useTranslation();
    const { id: tournamentId = '' } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [team, setTeam] = useState<TeamDto | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'members' | 'requests'>('members');

    const [joinRequests, setJoinRequests] = useState<TeamJoinRequestDto[]>([]);
    const [isLoadingRequests, setIsLoadingRequests] = useState(false);

    const [isEditingName, setIsEditingName] = useState(false);
    const [editedName, setEditedName] = useState('');
    const [isSavingName, setIsSavingName] = useState(false);

    const [confirm, setConfirm] = useState<ConfirmConfig>(null);
    const [isConfirmBusy, setIsConfirmBusy] = useState(false);
    const [statusModal, setStatusModal] = useState<StatusConfig | null>(null);
    const [isRegistering, setIsRegistering] = useState(false);

    // Substitution sheet: the bench player being brought in (null = closed).
    const [subTarget, setSubTarget] = useState<LineupPlayer | null>(null);
    const [isSwappingLineup, setIsSwappingLineup] = useState(false);
    const [lineupSwapError, setLineupSwapError] = useState<string | null>(null);

    useDocumentTitle(team?.teamName || i18n.t("team:dashboardTitle"));

    // Stands in for mobile's `tournamentStatus` / `teamSize` route params.
    const overviewQuery = useTournamentOverview(tournamentId);
    const tournamentStatus = overviewQuery.data?.status;

    const fetchTeam = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            setTeam(await getMyTeam(tournamentId, user?.id));
        } catch (err) {
            setError(getErrorMessage(err) || TEAM_LABELS.ERROR_FETCH_TEAMS);
        } finally {
            setIsLoading(false);
        }
    }, [tournamentId, user?.id]);

    const fetchRequests = useCallback(async (tid: string) => {
        setIsLoadingRequests(true);
        try {
            setJoinRequests(await getTeamJoinRequests(tid));
        } catch (err) {
            console.error('Error fetching join requests', err);
        } finally {
            setIsLoadingRequests(false);
        }
    }, []);

    useEffect(() => { fetchTeam(); }, [fetchTeam]);

    const captainId = team?.captainUserId || team?.CaptainUserId;
    const isCaptain = !!user?.id && !!captainId && user.id.toLowerCase() === captainId.toLowerCase();

    useEffect(() => {
        if (team?.teamId && isCaptain) fetchRequests(team.teamId);
    }, [team?.teamId, isCaptain, fetchRequests]);

    // ── Lineup / bench ──────────────────────────────────────────────────────────────────────
    // TeamSize is the LINEUP size, so with reserves on the roster can legitimately be larger.
    // Every readiness check below keys off the lineup, never the roster count: a squad of 3
    // starters + 2 reserves is ready to play, 2 starters + 3 reserves is not.
    const actualTeamSize = overviewQuery.data?.teamSize || team?.teamSize || team?.TeamSize || 2;
    const isAlreadyRegistered = team?.isAlreadyRegistered || team?.IsAlreadyRegistered
        || team?.isAlreadyRegistred || team?.IsAlreadyRegistred;
    const isRegistrationAccepted = team?.isRegistrationAccepted || team?.IsRegistrationAccepted;
    const allowReserves = Boolean(team?.allowReserves ?? team?.AllowReserves);
    const maxReserves = Number(team?.maxReserves ?? team?.MaxReserves ?? 0);
    const allMembers = useMemo(() => team?.members || team?.Members || [], [team]);
    const isMemberReserve = (m: TeamMemberDto) => Boolean(m?.isReserve ?? m?.IsReserve);
    const starterMembers = useMemo(() => allMembers.filter(m => !isMemberReserve(m)), [allMembers]);
    const reserveMembers = useMemo(() => allMembers.filter(isMemberReserve), [allMembers]);
    const starterCount = starterMembers.length;
    const isLineupFull = starterCount >= actualTeamSize;

    const toLineupPlayer = useCallback((m: TeamMemberDto): LineupPlayer => {
        const id = m.userId || m.UserId || '';
        return {
            userId: id,
            username: m.username || m.Username || 'Player',
            avatarUrl: m.avatarUrl || m.AvatarUrl,
            isCaptain: m.isCaptain || m.IsCaptain || id.toLowerCase() === captainId?.toLowerCase(),
        };
    }, [captainId]);

    // Substitutions stay open while the tournament is running — that's the point of a bench.
    // Only a closed tournament (Completed 4 / Cancelled 5 / Deleted 6) locks the lineup.
    const canSubstitute = isCaptain && allowReserves && Number(tournamentStatus ?? 0) <= 3;
    // Registration-time actions (rename / kick / leave / delete) only while the tournament is Upcoming.
    const isRegistrationPhase = Number(tournamentStatus) === 1 && !isAlreadyRegistered && !isRegistrationAccepted;
    const showRequestsTab = isCaptain && !isAlreadyRegistered && !isRegistrationAccepted;

    // ── Actions ─────────────────────────────────────────────────────────────────────────────
    const runConfirmed = async (fn: () => Promise<void>) => {
        setIsConfirmBusy(true);
        try {
            await fn();
            setConfirm(null);
        } catch (err) {
            setConfirm(null);
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(err) });
        } finally {
            setIsConfirmBusy(false);
        }
    };

    const handleSaveName = async () => {
        if (!team || !editedName.trim()) return;
        setIsSavingName(true);
        try {
            setTeam(await renameTeam(team.teamId, editedName.trim()));
            setIsEditingName(false);
        } catch (err) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(err) });
        } finally {
            setIsSavingName(false);
        }
    };

    const handleLeaveTeam = () => setConfirm({
        title: TEAM_LABELS.CONFIRM_LEAVE_TITLE,
        message: TEAM_LABELS.CONFIRM_LEAVE_MESSAGE,
        isDestructive: true,
        onConfirm: () => runConfirmed(async () => {
            if (!team) return;
            await leaveTeam(team.teamId);
            navigate(`/tournament/${tournamentId}`, { replace: true });
        }),
    });

    const handleDeleteTeam = () => setConfirm({
        title: TEAM_LABELS.CONFIRM_DELETE_TITLE,
        message: TEAM_LABELS.CONFIRM_DELETE_MESSAGE,
        isDestructive: true,
        onConfirm: () => runConfirmed(async () => {
            if (!team) return;
            await deleteTeam(team.teamId);
            navigate(`/tournament/${tournamentId}`, { replace: true });
        }),
    });

    const handleKickMember = (userId: string, username: string) => setConfirm({
        title: TEAM_LABELS.CONFIRM_KICK_TITLE,
        message: i18n.t("web:copy.playerDetails", { details: TEAM_LABELS.CONFIRM_KICK_MESSAGE, name: username }),
        isDestructive: true,
        onConfirm: () => runConfirmed(async () => {
            if (!team) return;
            await kickMember(team.teamId, userId);
            await fetchTeam();
        }),
    });

    // Approving changes the roster — and with a bench, where the new player lands depends on whether
    // the lineup is already complete — so say which it will be before committing.
    const handleApproveRequest = (requestId: string, username: string) => {
        const landsOnBench = allowReserves && isLineupFull;
        setConfirm({
            title: i18n.t("team:dashboard.approveTitle"),
            message: i18n.t(allowReserves ? landsOnBench ? 'team:dashboard.approveMessageBench' : 'team:dashboard.approveMessageLineup' : 'team:dashboard.approveMessagePlain', { username }),
            isDestructive: false,
            onConfirm: () => runConfirmed(async () => {
                await approveJoinRequest(requestId);
                setStatusModal({ type: 'success', title: i18n.t("common:success"), message: i18n.t("team:dashboard.approveSuccess") });
                await fetchTeam();
                if (team?.teamId) fetchRequests(team.teamId);
            }),
        });
    };

    const handleRejectRequest = (requestId: string, username: string) => setConfirm({
        title: i18n.t("team:dashboard.declineTitle"),
        message: i18n.t("team:dashboard.declineMessage", { username: username }),
        isDestructive: true,
        onConfirm: () => runConfirmed(async () => {
            await rejectJoinRequest(requestId);
            if (team?.teamId) fetchRequests(team.teamId);
        }),
    });

    const handleConfirmSubstitution = async (starterUserId: string) => {
        if (!team || !subTarget) return;
        setIsSwappingLineup(true);
        setLineupSwapError(null);
        try {
            setTeam(await swapLineupMember(team.teamId, starterUserId, subTarget.userId));
            setSubTarget(null);
            // The response carries the new roster, but the fixtures it repointed live elsewhere —
            // re-read so the lineup shown here can't drift from what the bracket now holds.
            fetchTeam();
        } catch (err) {
            setLineupSwapError(getErrorMessage(err));
        } finally {
            setIsSwappingLineup(false);
        }
    };

    const handleRegisterTeam = async () => {
        if (!team || !user?.id) return;
        setIsRegistering(true);
        try {
            const response = await authenticatedFetch(
                ENDPOINTS.REGISTER_TEAM_IN_TOURNAMENT(tournamentId, team.teamId),
                { method: 'GET' },
            );
            if (!response.ok) {
                throw new Error(getErrorMessage(await response.text()) || TEAM_LABELS.ERROR_REGISTER_TEAM);
            }
            // Refresh so isAlreadyRegistered flips and the "Registered – Pending" banner replaces
            // the Register button immediately, in case the user stays on this page.
            await fetchTeam();
            setStatusModal({
                type: 'success',
                title: i18n.t("team:dashboard.teamRegisteredTitle"),
                message: i18n.t("team:dashboard.teamRegisteredMessage"),
                onDismiss: () => navigate(`/tournament/${tournamentId}`),
            });
        } catch (err) {
            setStatusModal({ type: 'error', title: i18n.t("common:error"), message: getErrorMessage(err) });
        } finally {
            setIsRegistering(false);
        }
    };

    const handleShare = async () => {
        if (!team) return;
        // 'dismissed' is the user closing the share sheet, and 'shared' needs no announcement.
        const result = await shareTeam(team.teamId, team.teamName);
        if (result === 'copied') {
            setStatusModal({ type: 'success', title: i18n.t("web:copy.linkCopied"), message: i18n.t("web:copy.clipboardHint") });
        }
    };

    // ── Full-page states ────────────────────────────────────────────────────────────────────
    if (isLoading) {
        return (
            <div>
                <PageHeader title={TEAM_LABELS.TEAM_DASHBOARD_TITLE} showBack backTo={`/tournament/${tournamentId}`} />
                <div className="flex flex-col items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin" style={{ color: COLORS.team }} />
                    <p className="text-slate-400 mt-4">{i18n.t("team:dashboard.loadingTeam")}</p>
                </div>
            </div>
        );
    }

    if (error || !team) {
        return (
            <div>
                <PageHeader title={TEAM_LABELS.TEAM_DASHBOARD_TITLE} showBack backTo={`/tournament/${tournamentId}`} />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-red-400 mt-4 text-center font-medium">{error || i18n.t("team:dashboard.teamNotFound")}</p>
                    <Button onClick={fetchTeam} className="mt-6">{i18n.t("common:retry")}</Button>
                </div>
            </div>
        );
    }

    const teamInitials = (() => {
        const words = (team.teamName || '').trim().split(/\s+/).filter(Boolean);
        if (words.length === 0) return 'T';
        if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
        return (words[0][0] + words[1][0]).toUpperCase();
    })();

    const tabs: PremiumTabItem[] = [
        { value: 'members', label: i18n.t("team:membersLabel"), icon: <Users size={12} /> },
        ...(showRequestsTab ? [{
            value: 'requests',
            label: i18n.t("team:dashboard.requests"),
            icon: <Hourglass size={12} />,
            badge: joinRequests.length || undefined,
        } as PremiumTabItem] : []),
    ];

    const renderMemberCard = (member: TeamMemberDto, onBench: boolean) => {
        const memberId = member.userId || member.UserId || '';
        const memberUsername = member.username || member.Username || 'Player';
        const memIsCaptain = member.isCaptain || member.IsCaptain || memberId.toLowerCase() === captainId?.toLowerCase();
        const isCurrentUser = user?.id?.toLowerCase() === memberId.toLowerCase();

        return (
            <div
                key={memberId}
                className={cn(
                    'p-3.5 rounded-[20px] border flex flex-row items-center gap-3.5',
                    onBench
                        ? 'bg-white/[0.02] border-white/[0.07]'
                        : memIsCaptain
                            ? 'bg-warning/[0.06] border-warning/20'
                            : 'bg-card/70 border-white/[0.06]',
                )}
            >
                <span
                    className={cn(
                        'rounded-full p-[3px] shrink-0',
                        memIsCaptain && !onBench ? 'border-2 border-warning/50' : 'border border-white/10',
                    )}
                    style={onBench ? { opacity: 0.75 } : undefined}
                >
                    <PlayerAvatar name={memberUsername} src={member.avatarUrl || member.AvatarUrl} size="md" className="border-0" />
                </span>

                <div className="flex-1 min-w-0">
                    <div className="flex flex-row items-center gap-2 flex-wrap">
                        <span className="font-bold text-[15px] text-white truncate">{memberUsername}</span>
                        {isCurrentUser && (
                            <span className="bg-white/10 px-2 py-0.5 rounded-full text-[9px] text-slate-300 font-semibold uppercase tracking-wider">
                                {i18n.t("team:dashboard.you")}{' '}</span>
                        )}
                        {onBench && (
                            <span
                                className="px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider"
                                style={{
                                    backgroundColor: 'rgba(129,140,248,0.14)',
                                    border: '1px solid rgba(129,140,248,0.28)',
                                    color: '#A5B4FC',
                                }}
                            >
                                {i18n.t("team:dashboard.reserve")}{' '}</span>
                        )}
                    </div>
                    {memIsCaptain ? (
                        <span className="flex flex-row items-center gap-1 mt-1 text-warning">
                            <ShieldCheck size={11} />
                            <span className="text-[10px] font-semibold uppercase tracking-wider">{TEAM_LABELS.CAPTAIN_BADGE}</span>
                        </span>
                    ) : (
                        <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                            {onBench ? i18n.t("team:dashboard.notPlaying") : allowReserves ? i18n.t("team:dashboard.inTheLineup") : i18n.t("team:dashboard.player")}
                        </p>
                    )}
                </div>

                {/* Bring a reserve in — the sub takes the outgoing player's exact game. */}
                {onBench && canSubstitute && (
                    <button
                        type="button"
                        onClick={() => { setLineupSwapError(null); setSubTarget(toLineupPlayer(member)); }}
                        className="h-9 px-3 shrink-0 rounded-xl flex flex-row items-center gap-1.5 transition-opacity hover:opacity-80"
                        style={{
                            backgroundColor: 'rgba(0,229,160,0.10)',
                            border: '1px solid rgba(0,229,160,0.26)',
                            color: COLORS.team,
                        }}
                    >
                        <Repeat size={15} />
                        <span className="text-[11px] font-semibold uppercase tracking-wider">{i18n.t("team:dashboard.subIn")}</span>
                    </button>
                )}

                {/* Captain can kick non-captain members while registration is open */}
                {isCaptain && !memIsCaptain && isRegistrationPhase && (
                    <button
                        type="button"
                        onClick={() => handleKickMember(memberId, memberUsername)}
                        aria-label={i18n.t("web:copy.removeNamed", { name: memberUsername })}
                        className="w-9 h-9 shrink-0 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20 text-destructive hover:opacity-80 transition-opacity"
                    >
                        <X size={18} />
                    </button>
                )}
            </div>
        );
    };

    const renderOpenSlots = (count: number, keyPrefix: string, label: string) =>
        Array.from({ length: Math.max(0, count) }).map((_, i) => (
            <div
                key={`${keyPrefix}-${i}`}
                className="p-3.5 rounded-[20px] border border-dashed border-white/10 bg-white/[0.02] flex flex-row items-center gap-3.5"
            >
                <span className="w-10 h-10 rounded-full border border-dashed border-white/15 flex items-center justify-center text-[#475569]">
                    <UserPlus size={16} />
                </span>
                <span className="text-slate-600 text-sm font-semibold">{label}</span>
            </div>
        ));

    const sectionHeader = (icon: React.ReactNode, title: string, accent: string, note?: string) => (
        <div key={`hdr-${title}`} className="flex flex-row items-center gap-2 mt-1 mb-0.5" style={{ color: accent }}>
            {icon}
            <span className="text-[11px] font-semibold uppercase tracking-widest">{title}</span>
            {note ? <span className="text-[10px] font-semibold text-slate-600">{note}</span> : null}
        </div>
    );

    // Captain floats to the top of whichever group they're in.
    const captainFirst = (list: TeamMemberDto[]) => [...list].sort((a, b) => {
        const aIsCap = a.isCaptain || a.IsCaptain || (a.userId || a.UserId)?.toLowerCase() === captainId?.toLowerCase();
        const bIsCap = b.isCaptain || b.IsCaptain || (b.userId || b.UserId)?.toLowerCase() === captainId?.toLowerCase();
        if (aIsCap && !bIsCap) return -1;
        if (!aIsCap && bIsCap) return 1;
        return 0;
    });

    return (
        <div className="pb-12">
            <PageHeader
                title={TEAM_LABELS.TEAM_DASHBOARD_TITLE}
                showBack
                backTo={`/tournament/${tournamentId}`}
                rightElement={
                    <button
                        type="button"
                        onClick={handleShare}
                        aria-label={i18n.t("team:dashboard.shareTeam")}
                        className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white/5 border border-white/10 text-foreground hover:bg-white/10 transition-colors"
                    >
                        <Share2 size={18} />
                    </button>
                }
            />

            {/* Two columns from lg: identity + registration on the left, roster on the right. */}
            <div className="px-5 pt-4 flex flex-col lg:flex-row lg:items-start gap-5">
                <div className="lg:w-96 shrink-0 lg:sticky lg:top-5 flex flex-col gap-4">
                    {/* ── Hero ── */}
                    <div
                        className="rounded-2xl border border-white/[0.06] p-5"
                        style={{ background: 'linear-gradient(to bottom right, #18273F, #0F1A2E)' }}
                    >
                        {isEditingName ? (
                            <div className="flex flex-row items-center gap-2">
                                <input
                                    className="flex-1 min-w-0 bg-black/30 px-4 h-12 rounded-2xl text-white text-lg font-bold outline-none"
                                    style={{ border: `1px solid ${COLORS.team}66` }}
                                    value={editedName}
                                    onChange={e => setEditedName(e.target.value)}
                                    autoFocus
                                />
                                <button
                                    type="button"
                                    onClick={handleSaveName}
                                    disabled={isSavingName}
                                    aria-label={i18n.t("web:copy.saveTeamName")}
                                    className="w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center"
                                    style={{ backgroundColor: COLORS.team, color: COLORS.teamForeground }}
                                >
                                    {isSavingName ? <Loader2 size={22} className="animate-spin" /> : <Check size={22} />}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsEditingName(false)}
                                    aria-label={i18n.t("web:copy.cancelRename")}
                                    className="w-11 h-11 shrink-0 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 text-slate-400"
                                >
                                    <X size={22} />
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-row items-center gap-4">
                                    <span
                                        className="w-[60px] h-[60px] shrink-0 rounded-[20px] flex items-center justify-center text-2xl font-semibold"
                                        style={{
                                            background: 'linear-gradient(to bottom right, #00E5A0, #0AA6C9)',
                                            color: COLORS.teamForeground,
                                        }}
                                    >
                                        {teamInitials}
                                    </span>

                                    <div className="flex-1 min-w-0">
                                        <h2 className="text-2xl font-semibold text-white line-clamp-2">{team.teamName}</h2>
                                        <div
                                            className="flex flex-row items-center gap-1.5 mt-1.5"
                                            style={{ color: isCaptain ? COLORS.warning : '#64748B' }}
                                        >
                                            {isCaptain ? <ShieldCheck size={12} /> : <UserIcon size={12} />}
                                            <span className="text-[11px] font-semibold uppercase tracking-widest">
                                                {isCaptain ? i18n.t("team:captainBadge") : i18n.t("team:dashboard.member")}
                                            </span>
                                        </div>
                                    </div>

                                    {isCaptain && Number(tournamentStatus) === 1 && !isRegistrationAccepted && (
                                        <button
                                            type="button"
                                            onClick={() => { setEditedName(team.teamName || ''); setIsEditingName(true); }}
                                            aria-label={i18n.t("web:copy.renameTeam")}
                                            className="w-10 h-10 shrink-0 rounded-2xl bg-white/[0.06] flex items-center justify-center border border-white/10 text-slate-400 hover:opacity-80 transition-opacity"
                                        >
                                            <Pencil size={16} />
                                        </button>
                                    )}
                                </div>

                                {/* Roster capacity */}
                                <div className="mt-5 pt-4 border-t border-white/[0.06]">
                                    <div className="flex flex-row items-center justify-between mb-2.5">
                                        <span className="flex flex-row items-center gap-1.5 text-slate-500">
                                            <Users size={13} />
                                            <span className="text-[11px] font-semibold uppercase tracking-widest">
                                                {allowReserves ? i18n.t("team:dashboard.lineup") : i18n.t("team:dashboard.roster")}
                                            </span>
                                        </span>
                                        <span className="text-[13px] font-semibold">
                                            <span style={{ color: isLineupFull ? COLORS.team : COLORS.warning }}>{starterCount}</span>
                                            <span className="text-slate-500"> / {actualTeamSize}</span>
                                        </span>
                                    </div>
                                    <div className="flex flex-row gap-1.5">
                                        {Array.from({ length: actualTeamSize }).map((_, i) => (
                                            <span
                                                key={i}
                                                className="flex-1 h-2 rounded-full"
                                                style={{
                                                    backgroundColor: i < starterCount
                                                        ? (isLineupFull ? COLORS.team : COLORS.warning)
                                                        : 'rgba(255,255,255,0.07)',
                                                }}
                                            />
                                        ))}
                                    </div>

                                    {/* Bench is optional — shown so the captain can see the slots, never gating play. */}
                                    {allowReserves && maxReserves > 0 && (
                                        <div className="mt-3.5">
                                            <div className="flex flex-row items-center justify-between mb-2">
                                                <span className="flex flex-row items-center gap-1.5 text-slate-500">
                                                    <Users size={13} />
                                                    <span className="text-[11px] font-semibold uppercase tracking-widest">{i18n.t("team:dashboard.bench")}</span>
                                                    <span className="px-1.5 py-[1px] rounded-full bg-white/[0.06] text-[8px] font-semibold uppercase tracking-wider text-slate-400">
                                                        {i18n.t("team:dashboard.optional")}{' '}</span>
                                                </span>
                                                <span className="text-[13px] font-semibold">
                                                    <span style={{ color: '#818CF8' }}>{reserveMembers.length}</span>
                                                    <span className="text-slate-500"> / {maxReserves}</span>
                                                </span>
                                            </div>
                                            <div className="flex flex-row gap-1.5">
                                                {Array.from({ length: maxReserves }).map((_, i) => (
                                                    <span
                                                        key={`bench-${i}`}
                                                        className="flex-1 h-2 rounded-full"
                                                        style={{
                                                            backgroundColor: i < reserveMembers.length
                                                                ? 'rgba(129,140,248,0.75)'
                                                                : 'rgba(255,255,255,0.07)',
                                                        }}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>

                    {/* ── Registration status ── */}
                    {/* Gated on a complete LINEUP, not the roster count: with a bench the roster can be
                        bigger than TeamSize, and an equality check would never fire. */}
                    {isCaptain && isLineupFull && (
                        isRegistrationAccepted ? (
                            <div className="w-full bg-primary/10 p-4 rounded-2xl border border-primary/20 flex flex-row justify-center gap-2 items-center text-primary">
                                <ShieldCheck size={20} />
                                <span className="font-semibold uppercase tracking-widest text-sm">{i18n.t("team:dashboard.accepted")}</span>
                            </div>
                        ) : isAlreadyRegistered ? (
                            <div className="w-full bg-warning/10 p-4 rounded-2xl border border-warning/20 flex flex-row justify-center gap-2 items-center text-warning">
                                <Hourglass size={20} />
                                <span className="font-semibold uppercase tracking-widest text-sm">{i18n.t("team:dashboard.registeredPending")}</span>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={handleRegisterTeam}
                                disabled={isRegistering}
                                className="w-full h-[54px] rounded-[18px] flex flex-row items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-70"
                                style={{
                                    background: 'linear-gradient(to right, #00E5A0, #0AA6C9)',
                                    color: COLORS.teamForeground,
                                    boxShadow: '0 6px 16px rgba(0,229,160,0.4)',
                                }}
                            >
                                {isRegistering ? <Loader2 size={18} className="animate-spin" /> : <Rocket size={18} />}
                                <span className="font-semibold text-[15px]">{TEAM_LABELS.REGISTER_TEAM_BUTTON}</span>
                            </button>
                        )
                    )}

                    {/* ── Danger Zone ── */}
                    {isRegistrationPhase && (
                        <div className="mt-3">
                            <p className="text-[10px] font-semibold uppercase tracking-[2px] text-slate-600 mb-3 ml-1">{i18n.t("team:dashboard.dangerZone")}</p>
                            <div className="flex flex-col gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleLeaveTeam}
                                    className="flex flex-row items-center justify-center gap-2 h-[52px] rounded-2xl border border-white/10 bg-white/[0.03] text-slate-200 hover:opacity-80 transition-opacity"
                                >
                                    <LogOut size={18} className="text-slate-400" />
                                    <span className="font-bold text-[15px]">{TEAM_LABELS.LEAVE_TEAM_BUTTON}</span>
                                </button>

                                {isCaptain && (
                                    <button
                                        type="button"
                                        onClick={handleDeleteTeam}
                                        className="flex flex-row items-center justify-center gap-2 h-[52px] rounded-2xl bg-destructive/10 border border-destructive/25 text-red-400 hover:opacity-80 transition-opacity"
                                    >
                                        <Trash2 size={18} />
                                        <span className="font-bold text-[15px]">{TEAM_LABELS.DELETE_TEAM_BUTTON}</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Roster / requests ── */}
                <div className="flex-1 min-w-0">
                    <div className="mb-3">
                        <PremiumTabs
                            tabs={tabs}
                            activeTab={activeTab}
                            onTabChange={v => setActiveTab(v as 'members' | 'requests')}
                            accentColor={COLORS.team}
                            accentColorActive={COLORS.team}
                            className="lg:max-w-md"
                        />
                    </div>

                    {activeTab === 'members' && (
                        <div className="flex flex-col gap-2">
                            {allMembers.length === 0 ? (
                                <div className="bg-card/50 p-8 rounded-2xl border border-white/5 flex flex-col items-center justify-center text-[#71717A]">
                                    <Users size={40} />
                                    <p className="text-slate-400 mt-3 text-center">{i18n.t("team:dashboard.noMembers")}</p>
                                </div>
                            ) : !allowReserves ? (
                                // Without reserves the roster IS the lineup, so keep the flat list
                                // rather than adding an empty second section.
                                <>
                                    {captainFirst(allMembers).map(m => renderMemberCard(m, false))}
                                    {renderOpenSlots(actualTeamSize - allMembers.length, 'empty', i18n.t("team:dashboard.openSlot"))}
                                </>
                            ) : (
                                <>
                                    {sectionHeader(<Shield size={13} />, 'Lineup', COLORS.team, `${starterCount}/${actualTeamSize}`)}
                                    {captainFirst(starterMembers).map(m => renderMemberCard(m, false))}
                                    {renderOpenSlots(actualTeamSize - starterCount, 'empty-starter', i18n.t("team:dashboard.openLineupSlot"))}

                                    {sectionHeader(<Users size={13} />, 'Bench', '#818CF8', maxReserves > 0 ? `${reserveMembers.length}/${maxReserves}` : undefined)}
                                    {captainFirst(reserveMembers).map(m => renderMemberCard(m, true))}
                                    {renderOpenSlots(maxReserves - reserveMembers.length, 'empty-bench', i18n.t("team:dashboard.openBenchSlot"))}
                                </>
                            )}
                        </div>
                    )}

                    {activeTab === 'requests' && showRequestsTab && (
                        <div className="flex flex-col gap-2">
                            {isLoadingRequests ? (
                                <div className="py-6 flex justify-center">
                                    <Loader2 size={20} className="animate-spin text-warning" />
                                </div>
                            ) : joinRequests.length === 0 ? (
                                <div className="bg-card/50 p-8 rounded-2xl border border-white/5 flex flex-col items-center justify-center text-[#71717A]">
                                    <Mail size={40} />
                                    <p className="text-slate-400 mt-3 text-center">{i18n.t("team:dashboard.noJoinRequests")}</p>
                                </div>
                            ) : (
                                joinRequests.map((req, idx) => {
                                    const requestId = req.requestId || req.RequestId || String(idx);
                                    const reqUsername = req.username || req.Username || 'Unknown';
                                    return (
                                        <div
                                            key={requestId}
                                            className="bg-warning/5 p-4 rounded-[22px] border border-warning/15 flex flex-row items-center gap-3"
                                        >
                                            <PlayerAvatar name={reqUsername} src={req.avatarUrl || req.AvatarUrl} size="md" />
                                            <div className="flex-1 min-w-0">
                                                <p className="font-bold text-base text-white truncate">{reqUsername}</p>
                                                <span className="flex flex-row items-center gap-1 mt-0.5 text-warning">
                                                    <UserPlus size={11} />
                                                    <span className="text-[10px] font-bold">{i18n.t("team:dashboard.wantsToJoin")}</span>
                                                </span>
                                            </div>
                                            <div className="flex flex-row items-center gap-2 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => handleRejectRequest(requestId, reqUsername)}
                                                    aria-label={i18n.t("web:copy.declineNamed", { name: reqUsername })}
                                                    className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20 text-destructive hover:opacity-80 transition-opacity"
                                                >
                                                    <X size={18} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleApproveRequest(requestId, reqUsername)}
                                                    aria-label={i18n.t("web:copy.approveNamed", { name: reqUsername })}
                                                    className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 text-primary hover:opacity-80 transition-opacity"
                                                >
                                                    <Check size={18} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    )}
                </div>
            </div>

            <ConfirmationModal
                visible={!!confirm}
                onClose={() => setConfirm(null)}
                onConfirm={() => confirm?.onConfirm()}
                title={confirm?.title ?? ''}
                message={confirm?.message ?? ''}
                isDestructive={confirm?.isDestructive ?? true}
                isLoading={isConfirmBusy}
            />

            <LineupSwapModal
                visible={!!subTarget}
                onClose={() => { setSubTarget(null); setLineupSwapError(null); }}
                reserve={subTarget}
                starters={starterMembers.map(toLineupPlayer)}
                busy={isSwappingLineup}
                error={lineupSwapError}
                onConfirm={handleConfirmSubstitution}
            />

            <StatusModal
                visible={!!statusModal}
                onClose={() => {
                    const dismissed = statusModal;
                    setStatusModal(null);
                    dismissed?.onDismiss?.();
                }}
                type={statusModal?.type}
                title={statusModal?.title ?? ''}
                message={statusModal?.message ?? ''}
            />
        </div>
    );
}
