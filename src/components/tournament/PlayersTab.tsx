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

    return (
        <div className="px-4 py-4 flex flex-col gap-3 pb-12">
            <div className="flex flex-row items-center justify-between mb-1">
                <div className="flex flex-row items-center gap-2">
                    <Users size={20} className="text-blue-500" />
                    <h3 className="text-lg font-semibold text-white">{i18n.t("common:share.players")}</h3>
                </div>
            </div>

            <div className="mb-2">
                <PremiumTabs
                    tabs={[
                        { value: 'confirmed', label: i18n.t("tournament:details.tabConfirmed"), icon: <CheckCircle2 size={12} /> },
                        ...(canManage ? [{
                            value: 'registrations',
                            label: i18n.t("tournament:details.tabRegistrations"),
                            icon: <Hourglass size={12} />,
                            // Use the live list length once it's been fetched, but fall back to the
                            // cascaded approval count so the badge shows immediately — before the
                            // sub-tab is opened (matching the Teams "Requests" sub-tab).
                            badge: (pendingRegistrations.length || pendingRegCount) > 0
                                ? (pendingRegistrations.length || pendingRegCount)
                                : undefined,
                        }] : []),
                    ]}
                    activeTab={playersTab}
                    onTabChange={val => onPlayersTabChange(val as 'confirmed' | 'registrations')}
                    className="lg:max-w-md"
                />
            </div>

            {/* ── Confirmed players ─────────────────────────────────────────── */}
            {playersTab === 'confirmed' && (
                isLoadingParticipants ? (
                    <div className="py-8 flex justify-center">
                        <Loader2 size={20} className="animate-spin text-blue-500" />
                    </div>
                ) : participants.length === 0 ? (
                    <div className="bg-card/50 p-8 rounded-2xl border border-white/5 flex flex-col items-center justify-center">
                        <Users size={48} className="text-[#71717A]" />
                        <p className="text-slate-400 mt-4 text-center">{i18n.t("tournament:details.noConfirmedPlayers")}</p>
                    </div>
                ) : (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
                                <div key={`${p.participantId || p.id || pUserId || 'p'}-${i}`} className="flex flex-row items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => { if (pUserId) navigate(`/player/${pUserId}`); }}
                                        className="flex-1 min-w-0 text-left transition-transform active:scale-[0.99]"
                                    >
                                        <div
                                            className="relative rounded-[22px] overflow-hidden"
                                            style={{
                                                backgroundColor: '#181B1F',
                                                boxShadow: isCurrentUser
                                                    ? '0 5px 12px rgba(16,185,129,0.18)'
                                                    : '0 5px 12px rgba(0,0,0,0.22)',
                                            }}
                                        >
                                            <span
                                                aria-hidden
                                                className="absolute inset-0 pointer-events-none"
                                                style={{
                                                    background: `linear-gradient(to right, ${isCurrentUser ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.035)'}, transparent 85%)`,
                                                }}
                                            />
                                            <span
                                                aria-hidden
                                                className="absolute inset-0 rounded-[22px] pointer-events-none"
                                                style={{ border: `1px solid ${isCurrentUser ? 'rgba(16,185,129,0.35)' : 'rgba(255,255,255,0.06)'}` }}
                                            />
                                            {isCurrentUser && (
                                                <span
                                                    aria-hidden
                                                    className="absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-r-[3px]"
                                                    style={{ backgroundColor: '#10B981', boxShadow: '0 0 8px rgba(16,185,129,0.7)' }}
                                                />
                                            )}
                                            <div className="relative flex flex-row items-center p-3.5 pl-4">
                                                <span
                                                    className="w-8 h-8 shrink-0 rounded-xl flex items-center justify-center mr-3 font-semibold text-[13px]"
                                                    style={{
                                                        backgroundColor: isCurrentUser ? 'rgba(16,185,129,0.12)' : 'rgba(255,255,255,0.04)',
                                                        border: `1px solid ${isCurrentUser ? 'rgba(16,185,129,0.25)' : 'rgba(255,255,255,0.07)'}`,
                                                        color: isCurrentUser ? '#34D399' : '#64748B',
                                                    }}
                                                >
                                                    {i + 1}
                                                </span>
                                                <span className="relative shrink-0">
                                                    <span
                                                        className="block rounded-full p-0.5"
                                                        style={{ border: `1.5px solid ${isCurrentUser ? 'rgba(16,185,129,0.6)' : 'rgba(255,255,255,0.12)'}` }}
                                                    >
                                                        <PlayerAvatar src={p.avatarUrl || p.AvatarUrl} name={username || i18n.t("common:player")} size="md" />
                                                    </span>
                                                    <span
                                                        aria-hidden
                                                        className="absolute flex items-center justify-center"
                                                        style={{
                                                            bottom: -2, right: -2, width: 18, height: 18, borderRadius: 999,
                                                            backgroundColor: '#10B981', border: '2px solid #181B1F', color: '#101214',
                                                        }}
                                                    >
                                                        <Check size={9} strokeWidth={4} />
                                                    </span>
                                                </span>
                                                <div className="flex-1 ml-3 min-w-0">
                                                    <div className="flex flex-row items-center gap-2 min-w-0">
                                                        <span className="font-semibold text-base text-white truncate">{username}</span>
                                                        {isCurrentUser && (
                                                            <span
                                                                className="shrink-0 px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider text-emerald-300"
                                                                style={{ backgroundColor: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)' }}
                                                            >
                                                                {i18n.t("bracket:card.you")}{' '}</span>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-row items-center gap-1 mt-1">
                                                        <span aria-hidden className="w-1 h-1 rounded-full" style={{ backgroundColor: '#10B981' }} />
                                                        <span className="text-[10px] font-bold uppercase tracking-[1.5px]" style={{ color: 'rgba(16,185,129,0.8)' }}>
                                                            {i18n.t("tournament:details.tabConfirmed")}{' '}</span>
                                                    </div>
                                                </div>
                                                <span className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center ml-2 bg-white/[0.05] border border-white/[0.07] text-slate-400">
                                                    <ChevronRight size={14} />
                                                </span>
                                            </div>
                                        </div>
                                    </button>

                                    {canSwapPlayer && (
                                        <button
                                            type="button"
                                            onClick={() => onSwapParticipant({
                                                userId: pUserId,
                                                username: username || 'Player',
                                                avatarUrl: p.avatarUrl || p.AvatarUrl,
                                            })}
                                            disabled={processingId !== null}
                                            aria-label={i18n.t("web:copy.replaceNamed", { name: username })}
                                            className="w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center transition-opacity hover:opacity-80 disabled:opacity-50"
                                            style={{
                                                backgroundColor: 'rgba(129,140,248,0.10)',
                                                border: '1px solid rgba(129,140,248,0.22)',
                                                color: '#818CF8',
                                            }}
                                        >
                                            <ArrowLeftRight size={18} />
                                        </button>
                                    )}
                                    {canRemove && (
                                        <button
                                            type="button"
                                            onClick={() => onRemoveParticipant({ userId: pUserId, username: username || i18n.t("tournament:details.thisPlayer") })}
                                            disabled={processingId !== null}
                                            aria-label={i18n.t("web:copy.removeNamed", { name: username })}
                                            className="w-11 h-11 shrink-0 rounded-2xl bg-red-500/10 flex items-center justify-center border border-red-500/20 text-destructive transition-opacity hover:opacity-80 disabled:opacity-50"
                                        >
                                            {processingId === pUserId ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )
            )}

            {/* ── Registrations (manager only) ───────────────────────────────── */}
            {playersTab === 'registrations' && canManage && (
                <>
                    {pendingRegistrations.length > 0 && (
                        <div className="flex flex-row justify-end mb-1">
                            <Button size="sm" onClick={onApproveAll} loading={isLoadingPending}>
                                {i18n.t("tournament:details.approveAll")}{' '}</Button>
                        </div>
                    )}
                    {isLoadingPending ? (
                        <div className="py-8 flex justify-center">
                            <Loader2 size={20} className="animate-spin text-warning" />
                        </div>
                    ) : pendingRegistrations.length === 0 ? (
                        <div className="bg-card/50 p-8 rounded-2xl border border-white/5 flex flex-col items-center justify-center">
                            <CheckCircle2 size={48} className="text-primary" />
                            <p className="text-slate-400 mt-4 text-center">{i18n.t("tournament:details.noPendingRegistrations")}</p>
                        </div>
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {pendingRegistrations.map((reg, index) => {
                                const regId = (reg.id || reg.registrationId || reg.Id) as string;
                                // Registration id ≠ user id — TournamentRegistrationOverview carries both.
                                // The repo projects UserId with a `?? Guid.Empty` fallback, and the empty
                                // guid is a truthy string, so screen it out explicitly.
                                const regUserIdRaw = reg.userId || reg.UserId;
                                const regUserId = regUserIdRaw && regUserIdRaw !== EMPTY_GUID ? regUserIdRaw : null;
                                const username = reg.username || reg.Username || '';

                                return (
                                    <div
                                        key={regId || `reg-${index}`}
                                        className="relative rounded-[22px] overflow-hidden"
                                        style={{ backgroundColor: '#181B1F', boxShadow: '0 5px 12px rgba(245,158,11,0.12)' }}
                                    >
                                        <span
                                            aria-hidden
                                            className="absolute inset-0 pointer-events-none"
                                            style={{ background: 'linear-gradient(to right, rgba(245,158,11,0.14), transparent 85%)' }}
                                        />
                                        <span
                                            aria-hidden
                                            className="absolute inset-0 rounded-[22px] pointer-events-none"
                                            style={{ border: '1px solid rgba(245,158,11,0.2)' }}
                                        />
                                        <span
                                            aria-hidden
                                            className="absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-r-[3px]"
                                            style={{ backgroundColor: '#F59E0B', boxShadow: '0 0 8px rgba(245,158,11,0.7)' }}
                                        />
                                        <div className="relative flex flex-row items-center p-3.5 pl-4 gap-2">
                                            {/* Avatar + name open the profile so the organizer can vet the player
                                                before approving. The approve/reject buttons stay outside it. */}
                                            <button
                                                type="button"
                                                onClick={() => { if (regUserId) navigate(`/player/${regUserId}`); }}
                                                disabled={!regUserId}
                                                className="flex-1 min-w-0 flex flex-row items-center text-left transition-opacity hover:opacity-80 disabled:hover:opacity-100"
                                            >
                                                <span className="relative shrink-0">
                                                    <span className="block rounded-full p-0.5" style={{ border: '1.5px solid rgba(245,158,11,0.5)' }}>
                                                        <PlayerAvatar src={reg.avatarUrl || reg.AvatarUrl} name={username || i18n.t("common:unknown")} size="md" />
                                                    </span>
                                                    <span
                                                        aria-hidden
                                                        className="absolute flex items-center justify-center"
                                                        style={{
                                                            bottom: -2, right: -2, width: 18, height: 18, borderRadius: 999,
                                                            backgroundColor: '#F59E0B', border: '2px solid #181B1F', color: '#101214',
                                                        }}
                                                    >
                                                        <Hourglass size={9} />
                                                    </span>
                                                </span>
                                                <div className="flex-1 ml-3 min-w-0">
                                                    <div className="flex flex-row items-center gap-1 min-w-0">
                                                        <span className="font-semibold text-base text-white truncate">{username}</span>
                                                        {!!regUserId && <ChevronRight size={13} className="text-slate-500 shrink-0" />}
                                                    </div>
                                                    <div className="flex flex-row items-center gap-1 mt-1">
                                                        <UserPlus size={11} style={{ color: '#FBBF24' }} />
                                                        <span className="text-[10px] font-bold uppercase tracking-[1px]" style={{ color: '#FCD34D' }}>
                                                            {i18n.t("team:dashboard.wantsToJoin")}{' '}</span>
                                                    </div>
                                                </div>
                                            </button>
                                            <div className="flex flex-row gap-2 items-center shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => onReject(regId)}
                                                    disabled={processingId !== null}
                                                    aria-label={i18n.t("web:copy.rejectNamed", { name: username })}
                                                    className="w-11 h-11 rounded-2xl flex items-center justify-center transition-opacity hover:opacity-80 disabled:opacity-50"
                                                    style={{ backgroundColor: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: '#F87171' }}
                                                >
                                                    {processingId === regId ? <Loader2 size={18} className="animate-spin" /> : <X size={18} />}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onApprove(regId)}
                                                    disabled={processingId !== null}
                                                    aria-label={i18n.t("web:copy.approveNamed", { name: username })}
                                                    className="w-11 h-11 rounded-2xl flex items-center justify-center transition-opacity hover:opacity-90 disabled:opacity-50"
                                                    style={{ backgroundColor: '#10B981', color: '#101214', boxShadow: '0 3px 8px rgba(16,185,129,0.4)' }}
                                                >
                                                    {processingId === regId ? <Loader2 size={20} className="animate-spin" /> : <Check size={20} strokeWidth={3} />}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
