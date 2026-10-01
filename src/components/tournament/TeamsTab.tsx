import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    ChevronUp,
    DoorOpen,
    Gamepad2,
    Hourglass,
    Loader2,
    Shield,
    ShieldCheck,
    ShieldHalf,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { PremiumTabs } from '../ui/PremiumTabs';
import { TEAM_LABELS } from '../../lib/teamConstants';
import { dedupeTeamRegistrations, isMemberOnBench, rosterInfo } from '../../lib/roster';
import type { RosterInfo } from '../../lib/roster';
import type { PendingRegistrationItem, TournamentOverview } from '../../types/tournament';
import type { TeamDto } from '../../types/team';

export type TeamsSubTab = 'confirmed' | 'open' | 'registrations';

interface TeamsTabProps {
    tournament: TournamentOverview;
    canManage: boolean;
    /** Before the tournament starts (status 0/1/2) — the roster isn't locked into a bracket yet. */
    isPreStart: boolean;
    teamsTab: TeamsSubTab;
    onTeamsTabChange: (tab: TeamsSubTab) => void;
    teams: TeamDto[];
    isLoadingTeams: boolean;
    openTeams: TeamDto[];
    isLoadingOpenTeams: boolean;
    pendingRegistrations: PendingRegistrationItem[];
    isLoadingPending: boolean;
    pendingRegCount: number;
    userTeam: TeamDto | null;
    isUserRegistered: boolean;
    expandedTeamId: string | null;
    onToggleTeam: (teamId: string | null) => void;
    joiningTeamId: string | null;
    onJoinTeam: (teamId: string, requiresApproval?: boolean) => void;
    removingTeamId: string | null;
    onRemoveTeam: (teamId: string, teamName: string) => void;
    processingId: string | null;
    onApprove: (registrationId: string) => void;
    onReject: (registrationId: string) => void;
    onApproveAll: () => void;
}

/**
 * Teams tab (team tournaments only) — ported from the `activeTab === 'teams'` block of
 * gamehubz-mobile/src/screens/TournamentDetailsScreen.tsx.
 *
 * The mobile file repeats the same roster card three times (Confirmed / Open / Requests) with a
 * different accent and footer each time. Here it's one `TeamRosterCard` driven by props — same
 * markup and the same per-variant differences (including the two different "open slot" counts and
 * the two different join-button gates), just not copy-pasted.
 */
export function TeamsTab({
    tournament,
    canManage,
    isPreStart,
    teamsTab,
    onTeamsTabChange,
    teams,
    isLoadingTeams,
    openTeams,
    isLoadingOpenTeams,
    pendingRegistrations,
    isLoadingPending,
    pendingRegCount,
    userTeam,
    isUserRegistered,
    expandedTeamId,
    onToggleTeam,
    joiningTeamId,
    onJoinTeam,
    removingTeamId,
    onRemoveTeam,
    processingId,
    onApprove,
    onReject,
    onApproveAll,
}: TeamsTabProps) {
    useTranslation();
    const status = tournament.status ?? 99;
    const displayedRegistrations = dedupeTeamRegistrations(pendingRegistrations);

    return (
        <div className="px-4 py-4 flex flex-col gap-3 pb-12">
            <div className="flex flex-row items-center gap-2 mb-4">
                <Users size={20} style={{ color: '#00E5A0' }} />
                <h3 className="text-lg font-bold text-white">{TEAM_LABELS.TEAMS_SECTION_TITLE}</h3>
            </div>

            <div className="mb-4">
                <PremiumTabs
                    tabs={[
                        { value: 'confirmed', label: i18n.t("tournament:details.tabConfirmed"), icon: <CheckCircle2 size={12} /> },
                        ...(status < 3 ? [{ value: 'open', label: i18n.t("common:share.stOpen"), icon: <DoorOpen size={12} /> }] : []),
                        ...(canManage && isPreStart ? [{
                            value: 'registrations',
                            label: i18n.t("team:dashboard.requests"),
                            icon: <Hourglass size={12} />,
                            badge: pendingRegCount > 0 ? pendingRegCount : undefined,
                            badgeTone: 'alert' as const,
                        }] : []),
                    ]}
                    activeTab={teamsTab}
                    onTabChange={val => onTeamsTabChange(val as TeamsSubTab)}
                    className="lg:max-w-md"
                />
            </div>

            {/* ── Confirmed teams ───────────────────────────────────────────── */}
            {teamsTab === 'confirmed' && (
                isLoadingTeams ? (
                    <Spinner color="#00E5A0" />
                ) : teams.length === 0 ? (
                    <EmptyPanel icon={<Users size={48} className="text-[#71717A]" />} text={TEAM_LABELS.NO_TEAMS_REGISTERED} />
                ) : (
                    <div className="grid gap-3 lg:grid-cols-2">
                        {teams.map((t, index) => {
                            const teamId = (t.teamId || t.TeamId) ?? '';
                            const teamName = (t.teamName || t.TeamName) ?? '';
                            const roster = rosterInfo(t, tournament);
                            // Capacity, not lineup: a full side can still take bench players.
                            const showJoin = !userTeam && !isUserRegistered && roster.hasRoom;

                            return (
                                <div key={teamId || index.toString()} className="flex flex-row items-start gap-3">
                                    <TeamRosterCard
                                        teamName={teamName}
                                        roster={roster}
                                        captainUserId={t.captainUserId || t.CaptainUserId}
                                        accent="#00E5A0"
                                        accentBorder="rgba(0,229,160,0.3)"
                                        fullPillClass="bg-team/10 border-team/20 text-team"
                                        icon={<ShieldHalf size={24} />}
                                        isExpanded={expandedTeamId === teamId}
                                        onToggle={() => onToggleTeam(expandedTeamId === teamId ? null : (teamId || null))}
                                        emptySlots={Math.max(0, roster.rosterCapacity - roster.members.length)}
                                        footer={showJoin ? (
                                            <JoinTeamButton
                                                requiresApproval={!!(t.requiresApproval || t.RequiresApproval)}
                                                isPending={t.userRequestStatus === 'Pending' || t.UserRequestStatus === 'Pending'}
                                                loading={joiningTeamId === teamId}
                                                disabled={joiningTeamId !== null}
                                                onClick={() => onJoinTeam(teamId, t.requiresApproval || t.RequiresApproval)}
                                            />
                                        ) : null}
                                    />

                                    {/* Remove Team — manager only. Hidden once the tournament is LIVE/Completed:
                                        the roster is locked into the bracket and removing a team would orphan fixtures. */}
                                    {canManage && isPreStart && (
                                        <button
                                            type="button"
                                            onClick={() => onRemoveTeam(teamId, teamName)}
                                            disabled={removingTeamId === teamId}
                                            aria-label={i18n.t("web:copy.removeNamed", { name: teamName })}
                                            className="mt-5 w-12 h-12 shrink-0 rounded-2xl bg-red-500/10 flex items-center justify-center border border-red-500/20 text-destructive transition-opacity hover:opacity-80 disabled:opacity-50"
                                        >
                                            {removingTeamId === teamId ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )
            )}

            {/* ── Open teams (looking for players) ──────────────────────────── */}
            {teamsTab === 'open' && status < 3 && (
                isLoadingOpenTeams ? (
                    <Spinner color="#3B82F6" />
                ) : openTeams.length === 0 ? (
                    <EmptyPanel
                        icon={<Users size={48} className="text-[#71717A]" />}
                        text={i18n.t("tournament:details.noOpenTeams")}
                    />
                ) : (
                    <div className="grid gap-3 lg:grid-cols-2">
                        {openTeams.map((t, index) => {
                            const teamId = (t.teamId || t.TeamId) ?? '';
                            const teamName = (t.teamName || t.TeamName) ?? '';
                            const roster = rosterInfo(t, tournament);
                            // Numeric fallbacks: the request status arrives as a string on some payloads
                            // and as the raw enum ordinal on others (0 = Pending, 1 = Approved).
                            const isApproved = t.userRequestStatus === 'Approved' || t.UserRequestStatus === 'Approved'
                                || (t.userRequestStatus as unknown) === 1 || (t.UserRequestStatus as unknown) === 1;
                            const isPending = t.userRequestStatus === 'Pending' || t.UserRequestStatus === 'Pending'
                                || (t.userRequestStatus as unknown) === 0 || (t.UserRequestStatus as unknown) === 0;
                            // If the user has no team (they may have been kicked), trust userTeam state.
                            // Per-team isApproved prevents rejoining a team they're already "approved" in.
                            const showJoin = !userTeam && !isUserRegistered && !isApproved && roster.hasRoom;

                            return (
                                <TeamRosterCard
                                    key={teamId || index.toString()}
                                    teamName={teamName}
                                    roster={roster}
                                    captainUserId={t.captainUserId || t.CaptainUserId}
                                    accent="#3B82F6"
                                    accentBorder="rgba(59,130,246,0.3)"
                                    fullPillClass="bg-blue-500/10 border-blue-500/20 text-blue-500"
                                    icon={<Gamepad2 size={24} />}
                                    isExpanded={expandedTeamId === teamId}
                                    onToggle={() => onToggleTeam(expandedTeamId === teamId ? null : (teamId || null))}
                                    emptySlots={Math.max(0, roster.rosterCapacity - roster.members.length)}
                                    footer={showJoin ? (
                                        <JoinTeamButton
                                            requiresApproval={!!(t.requiresApproval || t.RequiresApproval)}
                                            isPending={isPending}
                                            loading={joiningTeamId === teamId}
                                            disabled={joiningTeamId !== null}
                                            onClick={() => onJoinTeam(teamId, t.requiresApproval || t.RequiresApproval)}
                                        />
                                    ) : null}
                                />
                            );
                        })}
                    </div>
                )
            )}

            {/* ── Requests — pending team registrations (manager only) ───────── */}
            {teamsTab === 'registrations' && canManage && isPreStart && (
                <div className="mt-2">
                    <div className="flex flex-row justify-between items-center mb-4 gap-3">
                        <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest">{i18n.t("tournament:details.pendingRequests")}</h4>
                        {displayedRegistrations.length > 0 && (
                            <Button size="sm" onClick={onApproveAll} loading={isLoadingPending}>
                                {i18n.t("tournament:details.approveAll")}{' '}</Button>
                        )}
                    </div>

                    {isLoadingPending ? (
                        <Spinner color="#F59E0B" />
                    ) : pendingRegistrations.length === 0 ? (
                        <EmptyPanel icon={<CheckCircle2 size={48} className="text-warning" />} text={i18n.t("hub:members.noPendingRequests")} />
                    ) : (
                        <div className="grid gap-3 lg:grid-cols-2">
                            {displayedRegistrations.map((reg, index) => {
                                const isTeam = reg.isTeamRegistration || reg.IsTeamRegistration;
                                if (!isTeam) return null;

                                const regId = (reg.id || reg.registrationId || reg.Id) as string;
                                const teamId = (reg.teamId || reg.TeamId) ?? '';
                                const teamName = (reg.teamName || reg.TeamName) ?? '';
                                const roster = rosterInfo(reg, tournament);

                                return (
                                    <TeamRosterCard
                                        key={teamId || regId || index.toString()}
                                        teamName={teamName}
                                        roster={roster}
                                        captainUserId={reg.captainUserId || reg.CaptainUserId}
                                        accent="#F59E0B"
                                        accentBorder="rgba(245,158,11,0.3)"
                                        fullPillClass="bg-warning/10 border-warning/20 text-warning"
                                        icon={<ShieldHalf size={24} />}
                                        isExpanded={expandedTeamId === teamId}
                                        onToggle={() => onToggleTeam(expandedTeamId === teamId ? null : (teamId || null))}
                                        // Requests deliberately count only the lineup, not the bench —
                                        // matching the mobile card for this variant.
                                        emptySlots={Math.max(0, roster.teamSize - roster.members.length)}
                                        alwaysShowFooter
                                        footer={
                                            <div className="flex flex-row items-center gap-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => onApprove(regId)}
                                                    disabled={processingId !== null}
                                                    className="flex-1 flex flex-row items-center justify-center gap-2 h-11 rounded-2xl bg-primary/15 border border-primary/30 text-primary font-bold text-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                                                >
                                                    {processingId === regId ? (
                                                        <Loader2 size={18} className="animate-spin" />
                                                    ) : (
                                                        <>
                                                            <Check size={18} />
                                                            {i18n.t("match:details.approve")}{' '}</>
                                                    )}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onReject(regId)}
                                                    disabled={processingId !== null}
                                                    className="flex flex-row items-center justify-center gap-2 h-11 px-5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 font-bold text-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                                                >
                                                    <X size={18} />
                                                    {i18n.t("social:decline")}{' '}</button>
                                            </div>
                                        }
                                    />
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function Spinner({ color }: { color: string }) {
    useTranslation();
    return (
        <div className="py-8 flex justify-center">
            <Loader2 size={20} className="animate-spin" style={{ color }} />
        </div>
    );
}

function EmptyPanel({ icon, text }: { icon: ReactNode; text: string }) {
    useTranslation();
    return (
        <div className="bg-card/50 p-8 rounded-2xl border border-white/5 flex flex-col items-center justify-center">
            {icon}
            <p className="text-slate-400 mt-4 text-center">{text}</p>
        </div>
    );
}

function JoinTeamButton({
    requiresApproval,
    isPending,
    loading,
    disabled,
    onClick,
}: {
    requiresApproval: boolean;
    isPending: boolean;
    loading: boolean;
    disabled: boolean;
    onClick: () => void;
}) {
    useTranslation();
    return (
        <Button
            className="w-full py-3.5 rounded-2xl mt-3"
            style={
                requiresApproval
                    ? { backgroundColor: '#3B82F6', color: '#FFFFFF', boxShadow: '0 4px 6px rgba(59,130,246,0.2)' }
                    : { backgroundColor: '#00E5A0', color: '#06251D', boxShadow: '0 4px 6px rgba(0,229,160,0.2)' }
            }
            onClick={onClick}
            loading={loading}
            disabled={disabled || isPending}
        >
            <span className="font-semibold uppercase tracking-widest text-sm text-center w-full truncate">
                {isPending ? i18n.t("hub:profile.requestPending") : requiresApproval ? i18n.t("hub:profile.requestToJoin") : i18n.t("tournament:details.joinThisTeam")}
            </span>
        </Button>
    );
}

interface TeamRosterCardProps {
    teamName: string;
    roster: RosterInfo;
    captainUserId?: string;
    accent: string;
    accentBorder: string;
    fullPillClass: string;
    icon: ReactNode;
    isExpanded: boolean;
    onToggle: () => void;
    emptySlots: number;
    footer: ReactNode;
    /** Requests variant: the approve/decline bar shows whether or not the card is expanded. */
    alwaysShowFooter?: boolean;
}

function TeamRosterCard({
    teamName,
    roster,
    captainUserId,
    accent,
    accentBorder,
    fullPillClass,
    icon,
    isExpanded,
    onToggle,
    emptySlots,
    footer,
    alwaysShowFooter = false,
}: TeamRosterCardProps) {
    useTranslation();
    const navigate = useNavigate();
    const { members, teamSize, memberCount, rosterCapacity } = roster;
    const captain = members.find((m: any) =>
        m.userId?.toLowerCase() === captainUserId?.toLowerCase() ||
        m.UserId?.toLowerCase() === captainUserId?.toLowerCase(),
    );
    const isFull = memberCount >= rosterCapacity && teamSize > 0;

    return (
        <div
            className="flex-1 min-w-0 relative bg-card p-5 rounded-[24px] border overflow-hidden"
            style={{ borderColor: isExpanded ? accentBorder : 'rgba(255,255,255,0.06)' }}
        >
            <span
                aria-hidden
                className="absolute inset-0 pointer-events-none"
                style={{ background: 'linear-gradient(to bottom right, rgba(255,255,255,0.05), transparent 80%)' }}
            />

            <button
                type="button"
                onClick={onToggle}
                aria-expanded={isExpanded}
                className="relative w-full flex flex-row items-center gap-4 text-left"
            >
                <span
                    className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center"
                    style={{
                        backgroundColor: `${accent}1A`,
                        border: `1px solid ${accent}33`,
                        color: accent,
                        boxShadow: `0 1px 3px ${accent}33`,
                    }}
                >
                    {icon}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-lg text-white truncate">{teamName || i18n.t("tournament:details.unknownTeam")}</span>
                    <span className="flex flex-row items-center gap-2 mt-1 flex-wrap">
                        {/* "Full" means the whole roster is taken. Without reserves the capacity IS
                            the lineup, so this reads exactly as it always did. */}
                        {isFull ? (
                            <span className={`px-2 py-0.5 rounded-full border shrink-0 text-[9px] font-semibold uppercase ${fullPillClass}`}>
                                {TEAM_LABELS.TEAM_FULL}
                            </span>
                        ) : (
                            <span className="text-[10px] font-bold tracking-widest uppercase text-slate-400 shrink-0">
                                {roster.starterCount} / {teamSize > 0 ? teamSize : '?'} {TEAM_LABELS.MEMBERS_LABEL}
                            </span>
                        )}
                        {roster.allowReserves && roster.reserveCount > 0 && (
                            <span
                                className="px-2 py-0.5 rounded-full shrink-0 text-[9px] font-semibold uppercase"
                                style={{ backgroundColor: 'rgba(129,140,248,0.12)', border: '1px solid rgba(129,140,248,0.26)', color: '#A5B4FC' }}
                            >
                                +{roster.reserveCount} {' '}{i18n.t("team:dashboard.bench")}{' '}</span>
                        )}
                        {captain && (
                            <span className="flex flex-row items-center gap-1 bg-warning/10 px-2 rounded-full py-0.5 border border-warning/20 min-w-0">
                                <Shield size={10} className="text-warning shrink-0" />
                                <span className="text-[9px] text-warning font-semibold uppercase truncate">
                                    {captain?.username || captain?.Username}
                                </span>
                            </span>
                        )}
                    </span>
                </span>
                <span className="w-8 h-8 shrink-0 rounded-full bg-white/5 flex items-center justify-center border border-white/5 text-slate-400">
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </span>
            </button>

            {isExpanded && (
                <div className="relative mt-4 pt-4 border-t border-white/5 flex flex-col gap-3">
                    {members.length > 0 ? (
                        members.map((m: any, mIdx: number) => {
                            const memberId = m.userId || m.UserId;
                            const isMemberCaptain = memberId?.toLowerCase() === captainUserId?.toLowerCase();
                            const onBench = isMemberOnBench(m);
                            return (
                                <button
                                    key={memberId || mIdx.toString()}
                                    type="button"
                                    onClick={() => { if (memberId) navigate(`/player/${memberId}`); }}
                                    className={`flex flex-row items-center gap-3 p-3 rounded-2xl border text-left transition-opacity hover:opacity-80 ${isMemberCaptain ? 'bg-warning/[0.08] border-warning/25' : 'bg-white/[0.04] border-white/[0.08]'}`}
                                >
                                    <span className={`shrink-0 rounded-full p-[2.5px] ${isMemberCaptain ? 'border-2 border-warning/50' : 'border border-white/10'}`}>
                                        <PlayerAvatar name={m.username || m.Username || i18n.t("team:dashboard.player")} src={m.avatarUrl || m.AvatarUrl} size="sm" />
                                    </span>
                                    <span className="flex-1 min-w-0">
                                        <span className="flex flex-row items-center gap-2 min-w-0">
                                            <span className="text-white font-bold text-sm truncate">{m.username || m.Username}</span>
                                            {onBench && (
                                                <span
                                                    className="shrink-0 px-1.5 py-[1px] rounded-full text-[8px] font-semibold uppercase tracking-wider"
                                                    style={{ backgroundColor: 'rgba(129,140,248,0.14)', border: '1px solid rgba(129,140,248,0.28)', color: '#A5B4FC' }}
                                                >
                                                    {i18n.t("team:dashboard.reserve")}{' '}</span>
                                            )}
                                        </span>
                                        {isMemberCaptain ? (
                                            <span className="flex flex-row items-center gap-1 mt-0.5">
                                                <ShieldCheck size={10} className="text-warning" />
                                                <span className="text-[9px] font-semibold text-warning uppercase tracking-wider">{i18n.t("team:captainBadge")}</span>
                                            </span>
                                        ) : (
                                            <span className="block text-[10px] font-semibold text-slate-500 mt-0.5">
                                                {onBench ? i18n.t("team:dashboard.notPlaying") : i18n.t("team:dashboard.player")}
                                            </span>
                                        )}
                                    </span>
                                    <ChevronRight size={14} className="text-slate-600 shrink-0" />
                                </button>
                            );
                        })
                    ) : (
                        <p className="text-slate-500 text-center text-xs py-2 italic">{i18n.t("hub:members.noMembersFound")}</p>
                    )}

                    {teamSize > 0 && Array.from({ length: emptySlots }).map((_, si) => (
                        <div
                            key={`empty-${si}`}
                            className="flex flex-row items-center gap-3 p-3 rounded-2xl border border-dashed border-white/10 bg-white/[0.02]"
                        >
                            <span className="w-8 h-8 shrink-0 rounded-full border border-dashed border-white/15 flex items-center justify-center text-slate-600">
                                <UserPlus size={14} />
                            </span>
                            <span className="text-slate-600 text-xs font-semibold">{i18n.t("team:dashboard.openSlot")}</span>
                        </div>
                    ))}

                    {footer}
                </div>
            )}

            {alwaysShowFooter && !isExpanded && (
                <div className="relative mt-4 pt-4 border-t border-white/5">{footer}</div>
            )}
        </div>
    );
}
