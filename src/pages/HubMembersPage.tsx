import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    Ban,
    Check,
    CheckCircle2,
    Loader2,
    Mail,
    MoreHorizontal,
    Sparkles,
    Star,
    User as UserIcon,
    UserMinus,
    Users,
    WifiOff,
    X,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { CardSurface, RingAvatar, SocialSearchBar } from '../components/social/SocialPrimitives';
import { ActionSheetModal } from '../components/modals/ActionSheetModal';
import type { ActionSheetAction } from '../components/modals/ActionSheetModal';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { StatusModal } from '../components/modals/StatusModal';
import { HubRoleBadge } from '../components/hub/HubRoleBadge';
import { useAuth } from '../context/AuthContext';
import { useBadges } from '../context/BadgesContext';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import { formatDateSafe } from '../lib/utils';
import { hubKeys, useHubBans, useHubDetails, useHubJoinRequests, useHubRoster } from '../hooks/useHubProfile';
import { HubRole } from '../types/hub';
import type { HubBanRow, HubJoinRequestRow, HubMemberRow } from '../types/hub';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type MembersTab = 'members' | 'requests' | 'blacklisted';

/** A confirm dialog that is one click from firing — mobile's destructive `Alert.alert`s. */
type PendingConfirm = {
    title: string;
    message: string;
    confirmText: string;
    isDestructive: boolean;
    run: () => Promise<void>;
};

const EMPTY_MEMBERS: HubMemberRow[] = [];
const EMPTY_REQUESTS: HubJoinRequestRow[] = [];
const EMPTY_BANS: HubBanRow[] = [];

const sameUser = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/**
 * Web port of gamehubz-mobile/src/screens/HubMembersScreen.tsx: the roster with its role ladder,
 * the pending join requests and the hub blacklist.
 *
 * Deviations from mobile, all deliberate:
 *  - The four hand-rolled fetch functions become react-query queries (shared with the hub profile
 *    page), so the counts on the tabs, the profile's members list and these lists agree.
 *  - `Alert.alert` confirms become ConfirmationModal, error alerts become StatusModal.
 *  - Rows are SocialPrimitives cards in a responsive grid, the chrome every list-of-people screen
 *    in this app uses, rather than one hairline-divided column.
 *  - Identity comparisons (self, row matching) are case-insensitive; the backend has been seen
 *    returning the same GUID in different casings, which the mobile dedupe already works around.
 */
export default function HubMembersPage() {
    useDocumentTitle('Hub Members');
    const { id = '' } = useParams();
    const { user: currentUser } = useAuth();
    const { refresh: refreshBadges } = useBadges();
    const queryClient = useQueryClient();

    const [activeTab, setActiveTab] = useState<MembersTab>('members');
    const [searchQuery, setSearchQuery] = useState('');
    const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
    const [actionMember, setActionMember] = useState<HubMemberRow | null>(null);
    const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
    const [isConfirming, setIsConfirming] = useState(false);
    const [errorModal, setErrorModal] = useState<string | null>(null);

    const hubQuery = useHubDetails(id);
    const isOwner = !!(hubQuery.data?.isUserOwner || hubQuery.data?.IsUserOwner);

    const membersQuery = useHubRoster(id);
    const requestsQuery = useHubJoinRequests(id);
    const bansQuery = useHubBans(id);

    const members = membersQuery.data ?? EMPTY_MEMBERS;
    const requests = requestsQuery.data ?? EMPTY_REQUESTS;
    const bans = bansQuery.data ?? EMPTY_BANS;

    const markProcessing = (rowId: string, on: boolean) => {
        setProcessingIds(prev => {
            const next = new Set(prev);
            if (on) next.add(rowId); else next.delete(rowId);
            return next;
        });
    };

    const setMembers = (updater: (prev: HubMemberRow[]) => HubMemberRow[]) =>
        queryClient.setQueryData<HubMemberRow[]>(hubKeys.roster(id), prev => updater(prev ?? []));
    const setRequests = (updater: (prev: HubJoinRequestRow[]) => HubJoinRequestRow[]) =>
        queryClient.setQueryData<HubJoinRequestRow[]>(hubKeys.joinRequests(id), prev => updater(prev ?? []));
    const setBans = (updater: (prev: HubBanRow[]) => HubBanRow[]) =>
        queryClient.setQueryData<HubBanRow[]>(hubKeys.bans(id), prev => updater(prev ?? []));

    /** The hub's own counts (members, and the profile's members list) move with these actions. */
    const invalidateHub = () => {
        queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
        queryClient.invalidateQueries({ queryKey: ['hub-members', id] });
    };

    // ─── Actions ────────────────────────────────────────────────────────────────────────
    const changeRole = async (member: HubMemberRow, newRole: HubRole) => {
        markProcessing(member.userId, true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.CHANGE_HUB_MEMBER_ROLE(id, member.userId), {
                method: 'PUT',
                body: JSON.stringify({ role: newRole }),
            });
            if (response.ok) {
                setMembers(prev => prev.map(m => (sameUser(m.userId, member.userId) ? { ...m, hubRole: newRole } : m)));
                queryClient.invalidateQueries({ queryKey: ['hub-members', id] });
            } else {
                const text = await response.text();
                setErrorModal(getErrorMessage(text) || 'Failed to update role.');
            }
        } catch (error) {
            setErrorModal(getErrorMessage(error));
        } finally {
            markProcessing(member.userId, false);
        }
    };

    const removeMember = (member: HubMemberRow) =>
        setConfirm({
            title: 'Remove Member',
            message: `Remove ${member.username} from the hub? They will be able to join again.`,
            confirmText: 'Remove',
            isDestructive: true,
            run: async () => {
                markProcessing(member.userId, true);
                try {
                    const response = await authenticatedFetch(ENDPOINTS.REMOVE_HUB_MEMBER(id, member.userId), {
                        method: 'DELETE',
                    });
                    if (response.ok) {
                        setMembers(prev => prev.filter(m => !sameUser(m.userId, member.userId)));
                        invalidateHub();
                    } else {
                        const text = await response.text();
                        setErrorModal(getErrorMessage(text) || 'Failed to remove member.');
                    }
                } catch (error) {
                    setErrorModal(getErrorMessage(error));
                } finally {
                    markProcessing(member.userId, false);
                }
            },
        });

    const banMember = (member: HubMemberRow) =>
        setConfirm({
            title: 'Ban Member',
            message: `Ban ${member.username} from the hub? They will no longer be able to join or send requests.`,
            confirmText: 'Ban',
            isDestructive: true,
            run: async () => {
                markProcessing(member.userId, true);
                try {
                    const response = await authenticatedFetch(ENDPOINTS.BAN_HUB_MEMBER(id, member.userId), {
                        method: 'POST',
                    });
                    if (response.ok) {
                        setMembers(prev => prev.filter(m => !sameUser(m.userId, member.userId)));
                        queryClient.invalidateQueries({ queryKey: hubKeys.bans(id) });
                        invalidateHub();
                    } else {
                        const text = await response.text();
                        setErrorModal(getErrorMessage(text) || 'Failed to ban member.');
                    }
                } catch (error) {
                    setErrorModal(getErrorMessage(error));
                } finally {
                    markProcessing(member.userId, false);
                }
            },
        });

    const unbanMember = (ban: HubBanRow) =>
        setConfirm({
            title: 'Unban Member',
            message: `Lift the ban on ${ban.username}? They will be able to join the hub again.`,
            confirmText: 'Unban',
            isDestructive: false,
            run: async () => {
                markProcessing(ban.userId, true);
                try {
                    const response = await authenticatedFetch(ENDPOINTS.UNBAN_HUB_MEMBER(id, ban.userId), {
                        method: 'DELETE',
                    });
                    if (response.ok) {
                        setBans(prev => prev.filter(b => !sameUser(b.userId, ban.userId)));
                    } else {
                        const text = await response.text();
                        setErrorModal(getErrorMessage(text) || 'Failed to unban user.');
                    }
                } catch (error) {
                    setErrorModal(getErrorMessage(error));
                } finally {
                    markProcessing(ban.userId, false);
                }
            },
        });

    const handleApprove = async (request: HubJoinRequestRow) => {
        markProcessing(request.requestId, true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.APPROVE_HUB_JOIN_REQUEST(request.requestId), {
                method: 'POST',
            });
            if (response.ok) {
                setRequests(prev => prev.filter(r => r.requestId !== request.requestId));
                queryClient.invalidateQueries({ queryKey: hubKeys.roster(id) });
                invalidateHub();
                refreshBadges();
            } else {
                setErrorModal(`Failed to approve request from ${request.username}.`);
            }
        } catch {
            setErrorModal('An unexpected error occurred.');
        } finally {
            markProcessing(request.requestId, false);
        }
    };

    const handleReject = (request: HubJoinRequestRow) =>
        setConfirm({
            title: 'Reject Request',
            message: `Reject join request from ${request.username}?`,
            confirmText: 'Reject',
            isDestructive: true,
            run: async () => {
                markProcessing(request.requestId, true);
                try {
                    const response = await authenticatedFetch(ENDPOINTS.REJECT_HUB_JOIN_REQUEST(request.requestId), {
                        method: 'POST',
                    });
                    if (response.ok) {
                        setRequests(prev => prev.filter(r => r.requestId !== request.requestId));
                        refreshBadges();
                    } else {
                        setErrorModal('Failed to reject request.');
                    }
                } catch {
                    setErrorModal('An unexpected error occurred.');
                } finally {
                    markProcessing(request.requestId, false);
                }
            },
        });

    const runConfirm = async () => {
        if (!confirm) return;
        setIsConfirming(true);
        try {
            await confirm.run();
        } finally {
            setIsConfirming(false);
            setConfirm(null);
        }
    };

    // Icons mirror the role badges — the icon shows the TARGET role of the change.
    const memberSheetActions = (member: HubMemberRow): ActionSheetAction[] => {
        const actions: ActionSheetAction[] = [];

        // Only the Owner can grant/revoke elevated roles (admin / exclusive).
        if (isOwner) {
            if (member.hubRole === HubRole.HubMember) {
                actions.push({ label: 'Promote to admin', icon: <Star size={17} />, onClick: () => changeRole(member, HubRole.HubAdmin) });
                actions.push({ label: 'Promote to exclusive', icon: <Sparkles size={17} />, onClick: () => changeRole(member, HubRole.HubExclusive) });
            } else if (member.hubRole === HubRole.HubExclusive) {
                actions.push({ label: 'Promote to admin', icon: <Star size={17} />, onClick: () => changeRole(member, HubRole.HubAdmin) });
                actions.push({ label: 'Demote to member', icon: <UserIcon size={17} />, onClick: () => changeRole(member, HubRole.HubMember) });
            } else if (member.hubRole === HubRole.HubAdmin) {
                actions.push({ label: 'Demote to exclusive', icon: <Sparkles size={17} />, onClick: () => changeRole(member, HubRole.HubExclusive) });
                actions.push({ label: 'Demote to member', icon: <UserIcon size={17} />, onClick: () => changeRole(member, HubRole.HubMember) });
            }
        }

        actions.push({ label: 'Remove from hub', icon: <UserMinus size={17} />, destructive: true, onClick: () => removeMember(member) });
        actions.push({ label: 'Ban from hub', icon: <Ban size={17} />, destructive: true, onClick: () => banMember(member) });

        return actions;
    };

    // ─── Derived ────────────────────────────────────────────────────────────────────────
    const search = searchQuery.toLowerCase();
    const filteredMembers = useMemo(
        () => members.filter(m => m.username.toLowerCase().includes(search)),
        [members, search],
    );
    const filteredRequests = useMemo(
        () => requests.filter(r => r.username.toLowerCase().includes(search)),
        [requests, search],
    );
    const filteredBans = useMemo(
        () => bans.filter(b => b.username.toLowerCase().includes(search)),
        [bans, search],
    );

    const adminCount = members.filter(m => m.hubRole === HubRole.HubAdmin).length;

    // The viewer's own role within this hub (drives what actions they may take).
    const currentUserRole = members.find(m => sameUser(m.userId, currentUser?.id))?.hubRole;
    const viewerIsOwner = isOwner || currentUserRole === HubRole.HubOwner;
    const viewerIsAdmin = currentUserRole === HubRole.HubAdmin;

    // The owner can manage every other member. An admin can only manage regular and exclusive
    // members — never the owner or another admin.
    const canManageMember = (member: HubMemberRow): boolean => {
        if (sameUser(member.userId, currentUser?.id)) return false;   // never self
        if (member.hubRole === HubRole.HubOwner) return false;        // owner is untouchable
        if (viewerIsOwner) return true;
        if (viewerIsAdmin) return member.hubRole !== HubRole.HubAdmin;
        return false;
    };

    const tabs: PremiumTabItem[] = [
        { value: 'members', label: 'Members', icon: <Users size={12} />, badge: members.length || undefined },
        { value: 'requests', label: 'Requests', icon: <Mail size={12} />, badge: requests.length || undefined, badgeTone: 'alert' },
        { value: 'blacklisted', label: 'Banned', icon: <Ban size={12} />, badge: bans.length || undefined },
    ];

    const searchPlaceholder =
        activeTab === 'members' ? 'Search members...'
            : activeTab === 'requests' ? 'Search requests...'
                : 'Search blacklisted...';

    return (
        <div className="pb-12">
            <PageHeader title="Hub Members" showBack backTo={`/hub/${id}/manage`} />

            <div className="px-4 max-w-6xl mx-auto">
                <div className="pt-2 pb-1 lg:max-w-xl">
                    <PremiumTabs tabs={tabs} activeTab={activeTab} onTabChange={v => setActiveTab(v as MembersTab)} />
                </div>

                {activeTab === 'members' && adminCount > 0 && (
                    <p className="pt-2 text-[11px] text-slate-500">
                        {adminCount} {adminCount === 1 ? 'admin' : 'admins'} · {members.length} total
                    </p>
                )}

                <div className="py-2 lg:max-w-xl">
                    <SocialSearchBar value={searchQuery} onChange={setSearchQuery} placeholder={searchPlaceholder} />
                </div>

                {activeTab === 'members' && (
                    <ListFrame
                        query={membersQuery}
                        isEmpty={filteredMembers.length === 0}
                        empty={
                            <EmptyState
                                variant="plain"
                                icon={<Users size={26} />}
                                title="No members found"
                                description={searchQuery ? 'Try a different search term' : undefined}
                            />
                        }
                    >
                        {filteredMembers.map(member => {
                            const isSelf = sameUser(member.userId, currentUser?.id);
                            const isProcessing = processingIds.has(member.userId);
                            return (
                                <CardSurface key={member.userId}>
                                    <div className="flex flex-row items-center justify-between gap-2 p-3.5">
                                        <div className="flex flex-row items-center gap-3 flex-1 min-w-0">
                                            <RingAvatar src={member.avatarUrl} name={member.username} />
                                            <div className="flex-1 min-w-0">
                                                <div className="flex flex-row items-center gap-2">
                                                    <span className="text-white font-semibold text-[15px] truncate">{member.username}</span>
                                                    {isSelf && (
                                                        <span className="text-[10px] font-black uppercase text-slate-500 shrink-0">You</span>
                                                    )}
                                                </div>
                                                <div className="flex flex-row items-center gap-1.5 mt-1">
                                                    <HubRoleBadge role={member.hubRole} />
                                                    {member.nickname ? (
                                                        <span className="text-slate-500 text-xs truncate">{member.nickname}</span>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </div>

                                        {canManageMember(member) && (
                                            isProcessing ? (
                                                <span className="w-10 h-10 flex items-center justify-center shrink-0">
                                                    <Loader2 size={18} className="animate-spin text-[#818CF8]" />
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setActionMember(member)}
                                                    aria-label={`Actions for ${member.username}`}
                                                    className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center bg-white/[0.03] border border-white/[0.06] text-slate-400 hover:text-foreground transition-colors"
                                                >
                                                    <MoreHorizontal size={18} />
                                                </button>
                                            )
                                        )}
                                    </div>
                                </CardSurface>
                            );
                        })}
                    </ListFrame>
                )}

                {activeTab === 'requests' && (
                    <ListFrame
                        query={requestsQuery}
                        isEmpty={filteredRequests.length === 0}
                        empty={
                            <EmptyState
                                variant="plain"
                                color="#818CF8"
                                icon={<Mail size={26} />}
                                title="No pending requests"
                                description="New join requests will appear here"
                            />
                        }
                    >
                        {filteredRequests.map(request => {
                            const isProcessing = processingIds.has(request.requestId);
                            return (
                                <CardSurface key={request.requestId}>
                                    <div className="flex flex-row items-center justify-between gap-2 p-3.5">
                                        <div className="flex flex-row items-center gap-3 flex-1 min-w-0">
                                            <RingAvatar src={request.avatarUrl} name={request.username} />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-white font-medium text-[15px] truncate">{request.username}</p>
                                                <p className="text-slate-500 text-xs">
                                                    Requested {formatDateSafe(request.requestedAt, 'recently')}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-row gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => handleApprove(request)}
                                                disabled={isProcessing}
                                                aria-label={`Approve ${request.username}`}
                                                className="bg-emerald-500/15 border border-emerald-500/30 w-10 h-10 rounded-xl flex items-center justify-center text-primary disabled:opacity-60 hover:opacity-80 transition-opacity"
                                            >
                                                {isProcessing ? <Loader2 size={18} className="animate-spin" /> : <Check size={20} />}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleReject(request)}
                                                disabled={isProcessing}
                                                aria-label={`Reject ${request.username}`}
                                                className="bg-red-500/15 border border-red-500/30 w-10 h-10 rounded-xl flex items-center justify-center text-destructive disabled:opacity-60 hover:opacity-80 transition-opacity"
                                            >
                                                <X size={20} />
                                            </button>
                                        </div>
                                    </div>
                                </CardSurface>
                            );
                        })}
                    </ListFrame>
                )}

                {activeTab === 'blacklisted' && (
                    <ListFrame
                        query={bansQuery}
                        isEmpty={filteredBans.length === 0}
                        empty={
                            <EmptyState
                                variant="plain"
                                color="#EF4444"
                                icon={<Ban size={26} />}
                                title="No banned users"
                                description="Banned users will appear here"
                            />
                        }
                    >
                        {filteredBans.map(ban => {
                            const isProcessing = processingIds.has(ban.userId);
                            return (
                                <CardSurface key={ban.userId}>
                                    <div className="flex flex-row items-center justify-between gap-2 p-3.5">
                                        <div className="flex flex-row items-center gap-3 flex-1 min-w-0">
                                            <RingAvatar src={ban.avatarUrl} name={ban.username} />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-white font-semibold text-sm truncate">{ban.username}</p>
                                                <p className="flex flex-row items-center gap-1.5 mt-1 text-[11px] text-red-400">
                                                    <Ban size={11} />
                                                    Banned{ban.bannedAt ? ` ${formatDateSafe(ban.bannedAt, '')}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {isProcessing ? (
                                            <span className="w-24 h-10 flex items-center justify-center shrink-0">
                                                <Loader2 size={18} className="animate-spin text-primary" />
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => unbanMember(ban)}
                                                className="bg-emerald-500/15 border border-emerald-500/30 px-4 h-10 rounded-xl flex flex-row items-center justify-center gap-1.5 shrink-0 hover:opacity-80 transition-opacity"
                                            >
                                                <CheckCircle2 size={15} className="text-primary" />
                                                <span className="text-[11px] font-black uppercase tracking-wide text-emerald-300">Unban</span>
                                            </button>
                                        )}
                                    </div>
                                </CardSurface>
                            );
                        })}
                    </ListFrame>
                )}
            </div>

            <ActionSheetModal
                visible={!!actionMember}
                onClose={() => setActionMember(null)}
                title={actionMember?.username ?? ''}
                subtitle="Choose an action"
                header={
                    actionMember ? <RingAvatar src={actionMember.avatarUrl} name={actionMember.username} /> : undefined
                }
                actions={actionMember ? memberSheetActions(actionMember) : []}
            />

            <ConfirmationModal
                visible={!!confirm}
                onClose={() => setConfirm(null)}
                onConfirm={runConfirm}
                title={confirm?.title ?? ''}
                message={confirm?.message ?? ''}
                confirmText={confirm?.confirmText}
                isDestructive={confirm?.isDestructive ?? true}
                isLoading={isConfirming}
            />

            <StatusModal
                visible={!!errorModal}
                onClose={() => setErrorModal(null)}
                type="error"
                title="Error"
                message={errorModal ?? ''}
                buttonText="Got It"
            />
        </div>
    );
}

/**
 * Offline / loading / empty wrapper for the three lists, same shape as the one in SocialPage:
 * `paused` is checked before `isPending`, or a list that can't reach the network spins forever.
 */
function ListFrame({
    query,
    isEmpty,
    empty,
    children,
}: {
    query: { isPending: boolean; fetchStatus: string };
    isEmpty: boolean;
    empty: ReactNode;
    children: ReactNode;
}) {
    if (query.fetchStatus === 'paused' && isEmpty) {
        return (
            <div className="flex flex-col items-center justify-center py-20 px-6">
                <div className="w-16 h-16 rounded-3xl bg-amber-500/10 flex items-center justify-center mb-4">
                    <WifiOff size={28} className="text-warning" />
                </div>
                <p className="text-sm text-amber-400 text-center font-semibold mb-1">You appear to be offline</p>
                <p className="text-xs text-slate-600 text-center">This will load as soon as the connection is back.</p>
            </div>
        );
    }

    if (query.isPending && isEmpty) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 size={28} className="animate-spin text-primary" />
            </div>
        );
    }

    if (isEmpty) return <>{empty}</>;

    return <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{children}</div>;
}
