import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    ArrowDown,
    ArrowDownCircle,
    ArrowUp,
    ArrowUpCircle,
    CheckCircle2,
    ChevronRight,
    Loader2,
    MailOpen,
    MessageCircle,
    MessagesSquare,
    Users,
    UserPlus,
    WifiOff,
    XCircle,
} from 'lucide-react';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { EmptyState } from '../components/ui/EmptyState';
import { CardSurface, RingAvatar, SocialSearchBar } from '../components/social/SocialPrimitives';
import { useAuth } from '../context/AuthContext';
import { useBadges } from '../context/BadgesContext';
import { authenticatedFetch, ENDPOINTS } from '../lib/api';
import { cn } from '../lib/utils';
import { formatChatTime, monthYear } from '../lib/chatTime';
import { useDebouncedValue } from '../hooks/useInfiniteScroll';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { DirectChat, Friend, FriendRequest } from '../types/social';

type TabKey = 'friends' | 'requests' | 'chats';

// `?tab=` is in the URL, so the tab is part of what a bookmark points at — the title says which.
const TAB_TITLES: Record<TabKey, string> = {
    friends: 'Friends',
    requests: 'Friend Requests',
    chats: 'Messages',
};

// Stable fallbacks so the derived memos don't churn before the first response lands.
const EMPTY_FRIENDS: Friend[] = [];
const EMPTY_REQUESTS: FriendRequest[] = [];
const EMPTY_CHATS: DirectChat[] = [];

/**
 * Web port of gamehubz-mobile/src/screens/SocialScreen.tsx.
 *
 * The mobile screen drives Friends and Requests from hand-rolled useState + a request-sequence
 * guard against out-of-order responses; here they're react-query queries keyed on the debounced
 * search, which handles staleness and ordering for free (and matches every other ported screen).
 *
 * The initial tab comes from `?tab=` so a push/deep link — and a plain shared URL — can land on
 * Requests or Chats. Mobile passes it as a navigation param.
 */
export default function SocialPage() {
    useTranslation();
    const { badges } = useBadges();
    const [searchParams, setSearchParams] = useSearchParams();

    const tabParam = searchParams.get('tab');
    const activeTab: TabKey = tabParam === 'requests' || tabParam === 'chats' ? tabParam : 'friends';

    useDocumentTitle(TAB_TITLES[activeTab]);

    const setActiveTab = (v: string) => {
        // replace: switching tabs shouldn't stack history entries the back button has to chew through.
        setSearchParams(v === 'friends' ? {} : { tab: v }, { replace: true });
    };

    const tabs: PremiumTabItem[] = [
        { value: 'friends', label: i18n.t("social:tabFriends"), icon: <Users size={12} /> },
        {
            value: 'requests',
            label: i18n.t("social:tabRequests"),
            icon: <UserPlus size={12} />,
            badge: badges.friendRequests > 0 ? badges.friendRequests : undefined,
            badgeTone: 'alert',
        },
        {
            value: 'chats',
            label: i18n.t("social:tabChats"),
            icon: <MessagesSquare size={12} />,
            badge: badges.unreadDirectMessages > 0 ? badges.unreadDirectMessages : undefined,
            badgeTone: 'alert',
        },
    ];

    return (
        <div className="pb-8">
            <div className="px-5 sm:px-8 py-7">
                <h1 className="web-page-title">{i18n.t("common:nav.social")}</h1>
                <p className="web-page-description">{i18n.t("social:tagline")}</p>
            </div>

            <div className="mx-5 sm:mx-8 mb-6 lg:max-w-xl">
                <PremiumTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
            </div>

            <div className="px-5 sm:px-8">
                {activeTab === 'friends' && <FriendsTab />}
                {activeTab === 'requests' && <RequestsTab />}
                {activeTab === 'chats' && <ChatsTab />}
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════
// FRIENDS
// ═════════════════════════════════════════════════════════════════════

function FriendsTab() {
    useTranslation();
    const navigate = useNavigate();
    const [search, setSearch] = useState('');
    const debouncedSearch = useDebouncedValue(search, 300);

    const query = useQuery<Friend[]>({
        queryKey: ['friends', debouncedSearch],
        queryFn: async () => {
            const res = await authenticatedFetch(ENDPOINTS.GET_FRIENDS(debouncedSearch));
            if (!res.ok) throw new Error(i18n.t("social:loadFriendsFailed"));
            const data = await res.json();
            return Array.isArray(data) ? data : [];
        },
        staleTime: 30_000,
        placeholderData: keepPreviousData,
    });

    const friends = query.data ?? EMPTY_FRIENDS;

    /**
     * Open the conversation with this friend. There may be no chat row yet, so we route by user id
     * and let the chat page resolve-or-create — the header seed rides along in router state so it
     * paints immediately instead of waiting for that round-trip.
     */
    const openChat = (friend: Friend) => {
        navigate(`/chat/with/${friend.userId}`, {
            state: {
                header: {
                    otherUserId: friend.userId,
                    otherUsername: friend.username,
                    otherNickname: friend.nickname,
                    otherAvatarUrl: friend.avatarUrl,
                },
            },
        });
    };

    return (
        <>
            <SocialSearchBar value={search} onChange={setSearch} placeholder={i18n.t("social:searchFriends")} />

            <ListFrame
                query={query}
                isEmpty={friends.length === 0}
                empty={
                    <EmptyState
                        variant="plain"
                        className="mt-8"
                        icon={<Users size={26} />}
                        title={search ? i18n.t("social:noFriendsMatched") : i18n.t("social:noFriendsYet")}
                        description={search ? i18n.t("social:tryDifferentSearch") : i18n.t("social:growCircle")}
                    />
                }
            >
                {friends.map(item => (
                    <CardSurface key={item.userId}>
                        <div className="flex flex-row items-center p-3.5 gap-1.5">
                            <button
                                type="button"
                                onClick={() => navigate(`/player/${item.userId}`)}
                                className="flex flex-row items-center flex-1 min-w-0 text-left"
                            >
                                <RingAvatar src={item.avatarUrl ?? undefined} name={item.username} />
                                <span className="flex-1 min-w-0 ml-3.5">
                                    <span className="block text-white font-semibold text-[15px] tracking-tight truncate">
                                        {item.username}
                                    </span>
                                    <span className="block text-slate-500 text-[11px] font-semibold mt-0.5 truncate">
                                        {item.nickname ? `@${item.nickname}` : i18n.t("social:friendsSince", { date: monthYear(item.friendsSince) })}
                                    </span>
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => openChat(item)}
                                aria-label={i18n.t("web:copy.messageNamed", { name: item.username })}
                                className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center border transition-opacity hover:opacity-80"
                                style={{ backgroundColor: 'rgba(16,185,129,0.10)', borderColor: 'rgba(16,185,129,0.22)' }}
                            >
                                <MessageCircle size={17} className="text-primary" />
                            </button>
                            <ChevronRight size={16} className="text-[#334155] shrink-0" />
                        </div>
                    </CardSurface>
                ))}
            </ListFrame>
        </>
    );
}

// ═════════════════════════════════════════════════════════════════════
// REQUESTS (incoming + outgoing)
// ═════════════════════════════════════════════════════════════════════

function RequestsTab() {
    useTranslation();
    const { refresh: refreshBadges } = useBadges();
    const queryClient = useQueryClient();
    const [subTab, setSubTab] = useState<'incoming' | 'outgoing'>('incoming');
    const [search, setSearch] = useState('');
    const debouncedSearch = useDebouncedValue(search, 300);

    const incomingQuery = useQuery<FriendRequest[]>({
        queryKey: ['friend-requests', 'incoming', debouncedSearch],
        queryFn: async () => {
            const res = await authenticatedFetch(ENDPOINTS.GET_INCOMING_REQUESTS(debouncedSearch));
            if (!res.ok) throw new Error(i18n.t("web:copy.loadRequestsFailed"));
            const data = await res.json();
            return Array.isArray(data) ? data : [];
        },
        staleTime: 15_000,
        placeholderData: keepPreviousData,
    });

    const outgoingQuery = useQuery<FriendRequest[]>({
        queryKey: ['friend-requests', 'outgoing', debouncedSearch],
        queryFn: async () => {
            const res = await authenticatedFetch(ENDPOINTS.GET_OUTGOING_REQUESTS(debouncedSearch));
            if (!res.ok) throw new Error(i18n.t("web:copy.loadRequestsFailed"));
            const data = await res.json();
            return Array.isArray(data) ? data : [];
        },
        staleTime: 15_000,
        placeholderData: keepPreviousData,
    });

    const incoming = incomingQuery.data ?? EMPTY_REQUESTS;
    const outgoing = outgoingQuery.data ?? EMPTY_REQUESTS;

    const [busyId, setBusyId] = useState<string | null>(null);

    /**
     * Accepting also creates the friendship, so the friends list is invalidated alongside the
     * request lists. Badges come from SignalR but refresh() closes the gap when the push is slower
     * than the click.
     */
    const act = async (req: FriendRequest, url: string) => {
        setBusyId(req.id);
        try {
            await authenticatedFetch(url, { method: 'POST' });
            queryClient.invalidateQueries({ queryKey: ['friend-requests'] });
            queryClient.invalidateQueries({ queryKey: ['friends'] });
            refreshBadges();
        } catch {
            /* the list refetch above is the source of truth either way */
        } finally {
            setBusyId(null);
        }
    };

    const list = subTab === 'incoming' ? incoming : outgoing;
    const activeQuery = subTab === 'incoming' ? incomingQuery : outgoingQuery;

    return (
        <>
            <div className="mb-3">
                <PremiumTabs
                    tabs={[
                        {
                            value: 'incoming',
                            label: i18n.t("social:subTabIncoming"),
                            icon: <ArrowDownCircle size={12} />,
                            badge: incoming.length > 0 ? incoming.length : undefined,
                            badgeTone: 'alert',
                        },
                        {
                            value: 'outgoing',
                            label: i18n.t("social:subTabOutgoing"),
                            icon: <ArrowUpCircle size={12} />,
                            badge: outgoing.length > 0 ? outgoing.length : undefined,
                        },
                    ]}
                    activeTab={subTab}
                    onTabChange={v => setSubTab(v as 'incoming' | 'outgoing')}
                />
            </div>

            <SocialSearchBar value={search} onChange={setSearch} placeholder={i18n.t(subTab === 'incoming' ? 'social:searchIncoming' : 'social:searchOutgoing')} />

            <ListFrame
                query={activeQuery}
                isEmpty={list.length === 0}
                empty={
                    <EmptyState
                        variant="plain"
                        className="mt-8"
                        icon={<MailOpen size={26} />}
                        title={subTab === 'incoming' ? i18n.t("social:noIncoming") : i18n.t("social:noOutgoing")}
                        description={i18n.t("social:requestsHint")}
                    />
                }
            >
                {list.map(item => {
                    const isIncoming = subTab === 'incoming';
                    const username = isIncoming ? item.fromUsername : item.toUsername;
                    const avatarUrl = isIncoming ? item.fromAvatarUrl : item.toAvatarUrl;
                    const busy = busyId === item.id;

                    return (
                        <CardSurface key={item.id}>
                            <div className="p-3.5">
                                <div className="flex flex-row items-center gap-2">
                                    <RingAvatar
                                        src={avatarUrl ?? undefined}
                                        name={username}
                                        ringColor={isIncoming ? 'rgba(16,185,129,0.30)' : 'rgba(255,255,255,0.10)'}
                                    />
                                    <div className="flex-1 min-w-0 ml-1.5">
                                        <p className="text-white font-semibold text-[15px] tracking-tight truncate">{username}</p>
                                        <div className="flex flex-row items-center gap-1.5 mt-0.5">
                                            {isIncoming
                                                ? <ArrowDown size={11} className="text-primary shrink-0" />
                                                : <ArrowUp size={11} className="text-slate-500 shrink-0" />}
                                            <span className="text-slate-500 text-[11px] font-semibold">
                                                {isIncoming ? i18n.t("social:wantsToConnect") : i18n.t("social:requestSent")}
                                            </span>
                                        </div>
                                    </div>
                                    <span className="text-slate-600 text-[10px] font-bold shrink-0">
                                        {formatChatTime(item.createdOn)}
                                    </span>
                                </div>

                                <div className="flex flex-row gap-2.5 mt-4">
                                    {isIncoming ? (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => act(item, ENDPOINTS.ACCEPT_FRIEND_REQUEST(item.id))}
                                                disabled={busy}
                                                className="flex-1 flex flex-row items-center justify-center gap-[7px] rounded-[14px] py-3.5 font-semibold text-sm tracking-[0.3px] transition-transform active:scale-[0.98] disabled:opacity-60"
                                                style={{ backgroundColor: '#10B981', color: '#04130D', boxShadow: '0 3px 8px rgba(16,185,129,0.35)' }}
                                            >
                                                {busy ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                                                {i18n.t("social:accept")}{' '}</button>
                                            <button
                                                type="button"
                                                onClick={() => act(item, ENDPOINTS.REJECT_FRIEND_REQUEST(item.id))}
                                                disabled={busy}
                                                className="flex-1 flex flex-row items-center justify-center gap-[7px] rounded-[14px] py-[13px] border font-semibold text-sm tracking-[0.3px] transition-transform active:scale-[0.98] disabled:opacity-60"
                                                style={{ backgroundColor: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.40)', color: '#F87171' }}
                                            >
                                                <XCircle size={17} />
                                                {i18n.t("social:decline")}{' '}</button>
                                        </>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => act(item, ENDPOINTS.CANCEL_FRIEND_REQUEST(item.id))}
                                            disabled={busy}
                                            className="flex-1 flex flex-row items-center justify-center gap-[7px] rounded-[14px] py-[13px] border font-semibold text-sm tracking-[0.3px] transition-transform active:scale-[0.98] disabled:opacity-60"
                                            style={{ backgroundColor: 'rgba(239,68,68,0.10)', borderColor: 'rgba(239,68,68,0.30)', color: '#F87171' }}
                                        >
                                            {busy ? <Loader2 size={17} className="animate-spin" /> : <XCircle size={17} />}
                                            {i18n.t("social:cancelRequest")}{' '}</button>
                                    )}
                                </div>
                            </div>
                        </CardSurface>
                    );
                })}
            </ListFrame>
        </>
    );
}

// ═════════════════════════════════════════════════════════════════════
// CHATS
// ═════════════════════════════════════════════════════════════════════

function ChatsTab() {
    useTranslation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [search, setSearch] = useState('');
    const debouncedSearch = useDebouncedValue(search, 300);

    const query = useQuery<DirectChat[]>({
        queryKey: ['direct-chats', user?.id, debouncedSearch],
        queryFn: async () => {
            const res = await authenticatedFetch(ENDPOINTS.GET_DIRECT_CHATS(debouncedSearch));
            if (!res.ok) throw new Error(`GET_DIRECT_CHATS failed: ${res.status}`);
            const data = await res.json();
            return Array.isArray(data) ? sortChats(data) : [];
        },
        enabled: !!user?.id,
        staleTime: 30_000,
        placeholderData: keepPreviousData,
    });

    const chats = query.data ?? EMPTY_CHATS;

    return (
        <>
            <SocialSearchBar value={search} onChange={setSearch} placeholder={i18n.t("social:searchChats")} />

            <ListFrame
                query={query}
                isEmpty={chats.length === 0}
                empty={
                    <EmptyState
                        variant="plain"
                        className="mt-8"
                        icon={<MessagesSquare size={26} />}
                        title={search ? i18n.t("social:noChatsMatched") : i18n.t("social:noChatsYet")}
                        description={i18n.t("social:chatsHint")}
                    />
                }
            >
                {chats.map(item => {
                    const unread = item.unreadCount > 0;
                    const fromMe = !!user?.id && item.lastMessageSenderId === user.id;
                    return (
                        <CardSurface
                            key={item.id}
                            highlight={unread}
                            onClick={() => navigate(`/chat/${item.id}`, {
                                state: {
                                    header: {
                                        otherUserId: item.otherUserId,
                                        otherUsername: item.otherUsername,
                                        otherNickname: item.otherNickname,
                                        otherAvatarUrl: item.otherAvatarUrl,
                                    },
                                },
                            })}
                        >
                            <div className="flex flex-row items-center p-3.5">
                                <span className="relative shrink-0">
                                    <RingAvatar
                                        src={item.otherAvatarUrl ?? undefined}
                                        name={item.otherUsername}
                                        ringColor={unread ? 'rgba(16,185,129,0.55)' : 'rgba(255,255,255,0.10)'}
                                    />
                                    {unread && (
                                        <span
                                            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[9px] font-semibold"
                                            style={{ backgroundColor: '#10B981', color: '#101214', border: '2px solid #101214' }}
                                        >
                                            {item.unreadCount > 99 ? '99+' : item.unreadCount}
                                        </span>
                                    )}
                                </span>
                                <span className="flex-1 min-w-0 ml-3.5">
                                    <span className="flex flex-row items-center justify-between gap-2">
                                        <span className="text-white font-semibold text-[15px] tracking-tight flex-1 min-w-0 truncate">
                                            {item.otherUsername}
                                        </span>
                                        {item.lastMessageAt && (
                                            <span className={cn('text-[10px] font-bold shrink-0', unread ? 'text-emerald-400' : 'text-slate-600')}>
                                                {formatChatTime(item.lastMessageAt)}
                                            </span>
                                        )}
                                    </span>
                                    {item.lastMessage && (
                                        <span
                                            className={cn(
                                                'block text-[12.5px] mt-1 truncate',
                                                unread ? 'text-slate-100 font-semibold' : 'text-slate-500 font-medium',
                                            )}
                                        >
                                            {fromMe && <span className="text-slate-500 font-medium">{i18n.t("social:youPrefix")}{' '}</span>}
                                            {item.lastMessage}
                                        </span>
                                    )}
                                </span>
                            </div>
                        </CardSurface>
                    );
                })}
            </ListFrame>
        </>
    );
}

// ═════════════════════════════════════════════════════════════════════
// SHARED
// ═════════════════════════════════════════════════════════════════════

/**
 * Loading / offline / empty / grid frame every Social list shares.
 *
 * `paused` is checked before `isPending` for the reason documented in the README: a query with no
 * network is parked as pending, and rendering a spinner for it spins forever.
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
    useTranslation();
    if (query.fetchStatus === 'paused' && isEmpty) {
        return (
            <div className="flex flex-col items-center justify-center py-20 px-6">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mb-4">
                    <WifiOff size={28} className="text-warning" />
                </div>
                <p className="text-sm text-amber-400 text-center font-semibold mb-1">{i18n.t("web:offline.title")}</p>
                <p className="text-xs text-slate-600 text-center">{i18n.t("web:copy.offlineHint")}</p>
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

    // Two columns from md — these rows are short, and a single column wastes a desktop screen.
    return <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{children}</div>;
}

/**
 * Drop empty chats (no message exchanged yet) so they don't clutter the list, then float unread
 * chats to the top; within each group the most recent message wins.
 */
function sortChats(chats: DirectChat[]): DirectChat[] {
    return chats
        .filter(c => !!c.lastMessageAt || !!c.lastMessage)
        .sort((a, b) => {
            const aUnread = a.unreadCount > 0 ? 1 : 0;
            const bUnread = b.unreadCount > 0 ? 1 : 0;
            if (aUnread !== bUnread) return bUnread - aUnread;
            const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
            const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
            return bTime - aTime;
        });
}
