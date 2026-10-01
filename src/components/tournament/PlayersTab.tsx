import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeftRight,
    Check,
    CheckCircle2,
    ChevronRight,
    Hourglass,
    Loader2,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { PremiumTabs } from '../ui/PremiumTabs';
import { EMPTY_GUID } from '../../types/tournament';
import { cn } from '../../lib/utils';
import type {
    PendingRegistrationItem,
    TournamentOverview,
    TournamentParticipantItem,
} from '../../types/tournament';
import type { User } from '../../types/auth';

interface PlayersTabProps {
    tournament: TournamentOverview;
    user: User | null;
    canManage: boolean;
    playersTab: 'confirmed' | 'registrations';
    onPlayersTabChange: (tab: 'confirmed' | 'registrations') => void;
    participants: TournamentParticipantItem[];
    isLoadingParticipants: boolean;
    pendingRegistrations: PendingRegistrationItem[];
    isLoadingPending: boolean;
    /** Badge fallback so the sub-tab shows a count before its list has been fetched. */
    pendingRegCount: number;
    /** Registration id or user id currently being approved/rejected/removed. */
    processingId: string | null;
    onApprove: (registrationId: string) => void;
    onReject: (registrationId: string) => void;
    onApproveAll: () => void;
    onRemoveParticipant: (target: { userId: string; username: string }) => void;
    onSwapParticipant: (target: { userId: string; username: string; avatarUrl?: string | null }) => void;
}

/**
 * Players tab (solo tournaments) — ported from the `activeTab === 'players'` block of
 * gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx. Two sub-tabs: the confirmed entrants
 * and, for managers, the pending registrations with approve / reject / approve-all.
 *
 * Desktop puts the rows in a two-column grid; below `sm` it's the phone's single column.
 */
export function PlayersTab({
    tournament,
    user,
    canManage,
    playersTab,
    onPlayersTabChange,
    participants,
    isLoadingParticipants,
    pendingRegistrations,
    isLoadingPending,
    pendingRegCount,
    processingId,
    onApprove,
    onReject,
    onApproveAll,
    onRemoveParticipant,
    onSwapParticipant,
}: PlayersTabProps) {
    useTranslation();
    const navigate = useNavigate();
    const status = tournament.status ?? 99;

    const rowAction = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-4 transition-colors disabled:opacity-40';

    return (
        <div className="flex flex-col gap-5 px-5 pb-12 sm:px-8 xl:px-10">
            {canManage && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <PremiumTabs
                        tabs={[
                            { value: 'confirmed', label: i18n.t("tournament:details.tabConfirmed"), icon: <CheckCircle2 size={14} />, badge: participants.length || undefined },
                            {
                                value: 'registrations',
                                label: i18n.t("tournament:details.tabRegistrations"),
                                icon: <Hourglass size={14} />,
                                // Use the live list length once it's been fetched, but fall back to the
                                // cascaded approval count so the badge shows immediately — before the
                                // sub-tab is opened (matching the Teams "Requests" sub-tab).
                                badge: (pendingRegistrations.length || pendingRegCount) > 0
                                    ? (pendingRegistrations.length || pendingRegCount)
                                    : undefined,
                                badgeTone: 'alert',
                            },
                        ]}
                        activeTab={playersTab}
                        onTabChange={val => onPlayersTabChange(val as 'confirmed' | 'registrations')}
                        className="w-full sm:w-auto"
                    />
                    {playersTab === 'registrations' && pendingRegistrations.length > 0 && (
                        <Button onClick={onApproveAll} loading={isLoadingPending}><Check size={16} />{i18n.t("tournament:details.approveAll")}</Button>
                    )}
                </div>
            )}

            {/* ── Confirmed players ─────────────────────────────────────────── */}
            {(playersTab === 'confirmed' || !canManage) && (
                isLoadingParticipants ? (
                    <div className="py-10 flex justify-center"><Loader2 size={20} className="animate-spin text-primary" /></div>
                ) : participants.length === 0 ? (
                    <div className="web-panel flex flex-col items-center justify-center px-6 py-14">
                        <Users size={32} className="text-ink-5" />
                        <p className="mt-3 text-center text-sm text-ink-3">{i18n.t("tournament:details.noConfirmedPlayers")}</p>
                    </div>
                ) : (
                    <ol className="web-panel grid overflow-hidden sm:grid-cols-2 sm:[&>li:nth-child(odd)]:border-r sm:[&>li]:border-ink/[0.07]">
                        {participants.map((p, i) => {
                            const pUserId = p.userId || p.UserId || p.id || '';
                            const canRemove = canManage && (status === 0 || status === 1 || status === 2);
                            // Swapping stays available once the tournament is LIVE (3) — that's the whole
                            // point of it. Whether this particular player has played too much to still be
                            // replaced is the backend's call, shown inside the sheet.
                            const canSwapPlayer = canManage && !tournament.isTeamTournament && status <= 3;
                            const isCurrentUser = !!user?.id && user.id.toLowerCase() === pUserId.toLowerCase();
                            const username = p.username || p.Username || '';

                            return (
                                <li key={`${p.participantId || p.id || pUserId || 'p'}-${i}`} className={cn('group relative flex items-center gap-3 border-b border-ink/[0.07] px-4 py-2.5 transition-colors hover:bg-card-elevated', isCurrentUser && 'bg-primary/[0.04]')}>
                                    {isCurrentUser && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary" />}
                                    <span className="stat-figure w-7 shrink-0 text-right text-[20px] text-ink-5">{i + 1}</span>
                                    <button
                                        type="button"
                                        onClick={() => { if (pUserId) navigate(`/player/${pUserId}`); }}
                                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                                    >
                                        <PlayerAvatar src={p.avatarUrl || p.AvatarUrl} name={username || i18n.t("common:player")} size="sm" />
                                        <span className="truncate text-sm font-semibold text-ink group-hover:text-primary">{username}</span>
                                        {isCurrentUser && <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary">{i18n.t("bracket:card.you")}</span>}
                                    </button>
                                    {canSwapPlayer && (
                                        <button
                                            type="button"
                                            onClick={() => onSwapParticipant({ userId: pUserId, username: username || 'Player', avatarUrl: p.avatarUrl || p.AvatarUrl })}
                                            disabled={processingId !== null}
                                            aria-label={i18n.t("web:copy.replaceNamed", { name: username })}
                                            title={i18n.t("web:copy.replaceNamed", { name: username })}
                                            className={cn(rowAction, 'hover:bg-info/10 hover:text-info')}
                                        >
                                            <ArrowLeftRight size={16} />
                                        </button>
                                    )}
                                    {canRemove && (
                                        <button
                                            type="button"
                                            onClick={() => onRemoveParticipant({ userId: pUserId, username: username || i18n.t("tournament:details.thisPlayer") })}
                                            disabled={processingId !== null}
                                            aria-label={i18n.t("web:copy.removeNamed", { name: username })}
                                            title={i18n.t("web:copy.removeNamed", { name: username })}
                                            className={cn(rowAction, 'hover:bg-destructive/10 hover:text-destructive')}
                                        >
                                            {processingId === pUserId ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                )
            )}

            {/* ── Registrations (manager only) ───────────────────────────────── */}
            {playersTab === 'registrations' && canManage && (
                isLoadingPending ? (
                    <div className="py-10 flex justify-center"><Loader2 size={20} className="animate-spin text-warning" /></div>
                ) : pendingRegistrations.length === 0 ? (
                    <div className="web-panel flex flex-col items-center justify-center px-6 py-14">
                        <CheckCircle2 size={32} className="text-primary" />
                        <p className="mt-3 text-center text-sm text-ink-3">{i18n.t("tournament:details.noPendingRegistrations")}</p>
                    </div>
                ) : (
                    <ul className="web-panel divide-y divide-ink/[0.07] overflow-hidden">
                        {pendingRegistrations.map((reg, index) => {
                            const regId = (reg.id || reg.registrationId || reg.Id) as string;
                            // Registration id ≠ user id — TournamentRegistrationOverview carries both.
                            // The repo projects UserId with a `?? Guid.Empty` fallback, and the empty
                            // guid is a truthy string, so screen it out explicitly.
                            const regUserIdRaw = reg.userId || reg.UserId;
                            const regUserId = regUserIdRaw && regUserIdRaw !== EMPTY_GUID ? regUserIdRaw : null;
                            const username = reg.username || reg.Username || '';

                            return (
                                <li key={regId || `reg-${index}`} className="flex items-center gap-4 px-4 py-3">
                                    {/* Avatar + name open the profile so the organizer can vet the player
                                        before approving. The approve/reject buttons stay outside it. */}
                                    <button
                                        type="button"
                                        onClick={() => { if (regUserId) navigate(`/player/${regUserId}`); }}
                                        disabled={!regUserId}
                                        className="group flex min-w-0 flex-1 items-center gap-3 text-left"
                                    >
                                        <PlayerAvatar src={reg.avatarUrl || reg.AvatarUrl} name={username || i18n.t("common:unknown")} size="md" />
                                        <span className="min-w-0">
                                            <span className="flex items-center gap-1 truncate text-sm font-semibold text-ink group-hover:text-primary">{username}{!!regUserId && <ChevronRight size={13} className="shrink-0 text-ink-5" />}</span>
                                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-warning"><UserPlus size={12} />{i18n.t("team:dashboard.wantsToJoin")}</span>
                                        </span>
                                    </button>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <Button
                                            variant="outline"
                                            onClick={() => onReject(regId)}
                                            disabled={processingId !== null}
                                            aria-label={i18n.t("web:copy.rejectNamed", { name: username })}
                                            title={i18n.t("web:copy.rejectNamed", { name: username })}
                                            className="h-9 min-h-0 w-9 px-0 text-destructive"
                                        >
                                            {processingId === regId ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />}
                                        </Button>
                                        <Button
                                            onClick={() => onApprove(regId)}
                                            disabled={processingId !== null}
                                            aria-label={i18n.t("web:copy.approveNamed", { name: username })}
                                            className="h-9 min-h-0"
                                        >
                                            {processingId === regId ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} strokeWidth={2.5} />}
                                            {i18n.t("tournament:details.approve")}
                                        </Button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )
            )}
        </div>
    );
}
