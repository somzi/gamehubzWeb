import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import type { HubConnection } from '@microsoft/signalr';
import { AlertCircle, ArrowLeft, Loader2, MessagesSquare, Send, X } from 'lucide-react';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { useAuth } from '../context/AuthContext';
import { useTrailingDebounce } from '../hooks/useTrailingDebounce';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { authenticatedFetch, ENDPOINTS, getErrorMessage } from '../lib/api';
import { getItem, STORAGE_KEYS } from '../lib/storage';
import { mergeMessagesById } from '../lib/mergeMessages';
import { formatDayLabel, formatMessageTime, sameDay } from '../lib/chatTime';
import { cn } from '../lib/utils';
import type { DirectChat, DirectMessage } from '../types/social';

/** Initial page size — a screenful loads fast; older messages page in via "Load earlier". */
const PAGE_SIZE = 30;

/**
 * Reconnect windows can be long (sleep, network switch), so a small backfill would leave a
 * permanent hole: the "Load earlier" cursor only pulls messages OLDER than the current oldest, so
 * it can never fill a gap between our tail and the freshly-arrived newest. 100 covers the vast
 * majority of real disconnect windows.
 */
const RECONNECT_BACKFILL = 100;

/** Header seed handed over by the chat list / friends list so the page paints before the fetch. */
export interface HeaderSeed {
    otherUserId?: string;
    otherUsername: string;
    otherNickname?: string | null;
    otherAvatarUrl?: string | null;
}

/**
 * Web port of gamehubz-mobile/src/screens/DirectChatScreen.tsx.
 *
 * Two entry points, matching mobile: `/chat/:chatId` (from the chat list, or a shared/deep link)
 * and `/chat/with/:otherUserId` (from a friend row or a profile), which resolves-or-creates the
 * chat first. The header seed travels in router state rather than navigation params.
 */
export default function DirectChatPage() {
    const { chatId, otherUserId } = useParams();
    const location = useLocation();
    const header = (location.state as { header?: HeaderSeed } | null)?.header;
    return <DirectChatView chatId={chatId} otherUserId={otherUserId} header={header} />;
}

/**
 * The conversation itself. The /chat routes render it full height; on a desktop-width Social page
 * it is embedded as the right-hand pane next to the chat list (`embedded`: no back arrow, fills
 * its parent, leaves the document title alone).
 */
export function DirectChatView({ chatId: routeChatId, otherUserId, header, embedded = false }: {
    chatId?: string;
    otherUserId?: string;
    header?: HeaderSeed;
    embedded?: boolean;
}) {
    useTranslation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const myUserId = user?.id;

    const [chat, setChat] = useState<DirectChat | null>(null);
    const [messages, setMessages] = useState<DirectMessage[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sendError, setSendError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);

    // The seed (when there is one) names the other person before the fetch resolves, so a chat
    // opened from the list titles its tab immediately instead of flashing the generic label.
    useDocumentTitle(embedded ? i18n.t("common:nav.social") : chat ? i18n.t("web:copy.chatWith", { name: chat.otherUsername }) : i18n.t("match:chat.chat"));

    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    // Guards the one-time scroll-to-bottom on first load so paging in older messages (which grows
    // the list at the top) doesn't yank the view down.
    const didInitialScrollRef = useRef(false);

    const scrollToBottom = useCallback((smooth = true) => {
        const el = scrollRef.current;
        if (!el) return;
        el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    }, []);

    /**
     * Trailing-debounced mark-read: coalesces bursts of incoming messages into a single POST, and
     * flushes on unmount so leaving the chat within the window still fires the read.
     */
    const { debounced: markReadDebounced } = useTrailingDebounce((chatIdToRead: string) => {
        authenticatedFetch(ENDPOINTS.MARK_DIRECT_CHAT_READ(chatIdToRead), { method: 'POST' })
            .then(() => {
                // The chat list's unread pill and the sidebar badge both read from elsewhere; nudge
                // the list so returning to it doesn't still show this chat as unread.
                queryClient.invalidateQueries({ queryKey: ['direct-chats'] });
            })
            .catch(() => { });
    });

    // ─── Bootstrap: resolve chat + load messages ────────────────────────
    useEffect(() => {
        let cancelled = false;
        didInitialScrollRef.current = false;

        // Clear per-chat state immediately on switch so the previous chat's messages and draft
        // don't flash while the new chat loads.
        setMessages([]);
        setInput('');
        setSendError(null);
        setError(null);
        setHasMore(false);

        if (header && routeChatId) {
            // Render now from the seed; messages stream in underneath.
            setChat({
                id: routeChatId,
                otherUserId: header.otherUserId ?? '',
                otherUsername: header.otherUsername,
                otherNickname: header.otherNickname ?? null,
                otherAvatarUrl: header.otherAvatarUrl ?? null,
                lastMessage: null,
                lastMessageAt: null,
                lastMessageSenderId: null,
                unreadCount: 0,
            });
            setLoading(false);
        } else {
            setChat(null);
            setLoading(true);
        }

        (async () => {
            try {
                let chatId = routeChatId ?? null;

                // Opened from a profile/friend — resolve (or create) the chat to learn its id.
                if (!chatId && otherUserId) {
                    const res = await authenticatedFetch(
                        ENDPOINTS.GET_OR_CREATE_DIRECT_CHAT(otherUserId),
                        { method: 'POST' },
                    );
                    if (!res.ok) {
                        const txt = await res.text();
                        throw new Error(txt || i18n.t("match:chat.openChatFailed"));
                    }
                    const resolved: DirectChat = await res.json();
                    if (cancelled) return;
                    chatId = resolved.id;
                    setChat(resolved);
                }

                if (!chatId) throw new Error(i18n.t("match:chat.missingParams"));

                // Deep link with only a chatId and no header seed — fetch just this one chat for
                // the header, in parallel with the messages.
                const needsMeta = !header && !otherUserId;
                const metaPromise: Promise<DirectChat | null> = needsMeta
                    ? authenticatedFetch(ENDPOINTS.GET_DIRECT_CHAT_BY_ID(chatId))
                        .then(r => (r.ok ? r.json() : null))
                        .catch(() => null)
                    : Promise.resolve(null);

                const [msgsRes, meta] = await Promise.all([
                    authenticatedFetch(ENDPOINTS.GET_DIRECT_CHAT_MESSAGES(chatId, PAGE_SIZE)),
                    metaPromise,
                ]);
                if (cancelled) return;

                if (meta) setChat(meta);
                else if (needsMeta) throw new Error(i18n.t("match:chat.notAvailable"));

                if (msgsRes.ok) {
                    const msgs: DirectMessage[] = await msgsRes.json();
                    if (!cancelled) {
                        // Backend may answer newest-first; merge sorts by sentAt so render order is
                        // reading order either way.
                        setMessages(mergeMessagesById([], msgs));
                        setHasMore(msgs.length >= PAGE_SIZE);
                    }
                }

                authenticatedFetch(ENDPOINTS.MARK_DIRECT_CHAT_READ(chatId), { method: 'POST' })
                    .then(() => queryClient.invalidateQueries({ queryKey: ['direct-chats'] }))
                    .catch(() => { });
            } catch (e: unknown) {
                if (!cancelled) setError(getErrorMessage(e));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [routeChatId, otherUserId]);

    // First paint of a batch jumps to the bottom; after that the user's scroll position is theirs.
    useEffect(() => {
        if (didInitialScrollRef.current || messages.length === 0) return;
        scrollToBottom(false);
        // One frame later, so the layout has settled before we stop auto-scrolling.
        const t = setTimeout(() => { didInitialScrollRef.current = true; }, 400);
        return () => clearTimeout(t);
    }, [messages.length, scrollToBottom]);

    // ─── Pagination: pull the previous page of older messages ────────────
    const loadEarlier = useCallback(async () => {
        const chatId = chat?.id;
        if (!chatId || loadingMore || !hasMore || messages.length === 0) return;
        setLoadingMore(true);

        const el = scrollRef.current;
        // Prepending grows the scroll height above the viewport; remember the distance from the
        // bottom and restore it so the reading position doesn't jump (mobile gets this from
        // FlatList's maintainVisibleContentPosition).
        const prevFromBottom = el ? el.scrollHeight - el.scrollTop : 0;

        try {
            const oldest = messages[0];
            const res = await authenticatedFetch(
                ENDPOINTS.GET_DIRECT_CHAT_MESSAGES(chatId, PAGE_SIZE, oldest.sentAt),
            );
            if (res.ok) {
                const older: DirectMessage[] = await res.json();
                setMessages(prev => mergeMessagesById(prev, older));
                setHasMore(older.length >= PAGE_SIZE);
                requestAnimationFrame(() => {
                    const node = scrollRef.current;
                    if (node) node.scrollTop = node.scrollHeight - prevFromBottom;
                });
            }
        } catch {
            /* best-effort */
        } finally {
            setLoadingMore(false);
        }
    }, [chat?.id, loadingMore, hasMore, messages]);

    // ─── SignalR connection ──────────────────────────────────────────────
    useEffect(() => {
        const currentChatId = chat?.id;
        if (!currentChatId) return;

        // Scope flag — flips false on cleanup. Discards late events and skips JoinChatGroup if the
        // user switched away before start() resolved.
        let isActive = true;

        const connection: HubConnection = new HubConnectionBuilder()
            .withUrl(ENDPOINTS.SIGNALR_DM_HUB, {
                accessTokenFactory: () => getItem(STORAGE_KEYS.accessToken) ?? '',
                // See the matching note in BadgesContext: the SignalR client defaults to sending
                // credentials, which a browser rejects against the API's wildcard CORS origin, so
                // /negotiate failed and live messages never arrived — the chat fell back to whatever
                // the initial history fetch returned. The bearer token above is the only auth needed.
                withCredentials: false,
            })
            .withAutomaticReconnect({
                // Same policy as BadgesContext: the default gives up after ~4 attempts, which leaves
                // a chat silently dead after an API restart. Retry forever, backoff capped at 30s.
                nextRetryDelayInMilliseconds: ctx => Math.min(30_000, 1_000 * Math.pow(2, ctx.previousRetryCount)),
            })
            .configureLogging(LogLevel.Warning)
            .build();

        connection.on('ReceiveMessage', (incoming: any) => {
            if (!isActive) return;
            const m: DirectMessage = {
                id: incoming.id || incoming.Id,
                chatId: incoming.chatId || incoming.ChatId,
                senderId: incoming.senderId || incoming.SenderId,
                senderUsername: incoming.senderUsername || incoming.SenderUsername,
                senderAvatarUrl: incoming.senderAvatarUrl || incoming.SenderAvatarUrl,
                content: incoming.content || incoming.Content,
                sentAt: incoming.sentAt || incoming.SentAt,
                isRead: incoming.isRead ?? incoming.IsRead ?? false,
            };
            // Defensive: ignore messages routed for a different chat.
            if (m.chatId && m.chatId !== currentChatId) return;

            setMessages(prev => (prev.some(p => p.id === m.id) ? prev : [...prev, m]));

            if (m.senderId !== myUserId) {
                // Coalesce a burst into one /read call — the endpoint marks everything up to the
                // read timestamp, so intermediate calls are wasted.
                markReadDebounced(currentChatId);
            }

            setTimeout(() => scrollToBottom(), 50);
        });

        /**
         * SignalR group membership is per-connection and is NOT restored when withAutomaticReconnect
         * re-establishes a dropped socket. Without re-joining, the page stays "connected" but
         * silently stops receiving messages until the user leaves and comes back.
         */
        connection.onreconnected(() => {
            if (!isActive) return;
            connection.invoke('JoinChatGroup', currentChatId).catch(() => { });
            authenticatedFetch(ENDPOINTS.GET_DIRECT_CHAT_MESSAGES(currentChatId, RECONNECT_BACKFILL))
                .then(r => (r.ok ? r.json() : null))
                .then((msgs: DirectMessage[] | null) => {
                    if (!isActive || !msgs) return;
                    setMessages(prev => mergeMessagesById(prev, msgs));
                })
                .catch(() => { });
        });

        const startPromise = connection
            .start()
            .then(() => {
                if (!isActive) return;
                return connection.invoke('JoinChatGroup', currentChatId);
            })
            .catch(e => console.warn('[DM] SignalR connect failed', e));

        return () => {
            isActive = false;
            connection.off('ReceiveMessage');
            // Wait for start to settle before leaving/stopping so we don't invoke on a connection
            // still in the Connecting state.
            startPromise.finally(async () => {
                try {
                    if (connection.state === 'Connected') {
                        await connection.invoke('LeaveChatGroup', currentChatId);
                    }
                } catch { /* ignore */ }
                try { await connection.stop(); } catch { /* ignore */ }
            });
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chat?.id, myUserId]);

    const send = useCallback(async (e?: FormEvent) => {
        e?.preventDefault();
        if (!chat?.id) return;
        const content = input.trim();
        if (!content || sending) return;
        try {
            setSending(true);
            setSendError(null);
            const res = await authenticatedFetch(ENDPOINTS.SEND_DIRECT_MESSAGE(chat.id), {
                method: 'POST',
                body: JSON.stringify({ content }),
            });
            if (res.ok) {
                setInput('');
                // The message also arrives over SignalR; the id check dedupes the double-add.
                const echo: DirectMessage = await res.json();
                setMessages(prev => (prev.some(p => p.id === echo.id) ? prev : [...prev, echo]));
                queryClient.invalidateQueries({ queryKey: ['direct-chats'] });
                setTimeout(() => scrollToBottom(), 50);
                inputRef.current?.focus();
            } else {
                const body = await res.text().catch(() => '');
                setSendError(getErrorMessage(body) || i18n.t("match:chat.couldNotSend"));
            }
        } catch (err) {
            setSendError(getErrorMessage(err));
        } finally {
            setSending(false);
        }
    }, [chat?.id, input, sending, queryClient, scrollToBottom]);

    const goBack = embedded ? undefined : () => {
        if (window.history.state?.idx > 0) navigate(-1);
        else navigate('/social?tab=chats');
    };
    const frame = embedded ? 'flex h-full min-h-0 flex-col' : 'flex flex-col h-[calc(100dvh-140px)] md:h-[calc(100dvh-64px)]';

    if (loading) {
        return (
            <div className={frame}>
                <ChatHeader onBack={goBack} chat={null} />
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 size={32} className="animate-spin text-primary" />
                </div>
            </div>
        );
    }

    if (error || !chat) {
        return (
            <div className={frame}>
                <ChatHeader onBack={goBack} chat={null} />
                <div className="flex-1 flex flex-col items-center justify-center px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-destructive mt-4 text-center font-bold">{error || i18n.t("match:chat.notAvailable")}</p>
                </div>
            </div>
        );
    }

    return (
        // The column is pinned to the viewport so the composer stays put and only the message list
        // scrolls — the mobile screen gets that from its flex layout + KeyboardAvoider.
        <div className={frame}>
            <ChatHeader
                onBack={goBack}
                chat={chat}
                onOpenProfile={() => chat.otherUserId && navigate(`/player/${chat.otherUserId}`)}
            />

            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
                <div className={cn("mx-auto w-full", !embedded && "max-w-3xl")}>
                    {hasMore && (
                        <div className="flex items-center justify-center py-2.5">
                            <button
                                type="button"
                                onClick={loadEarlier}
                                disabled={loadingMore}
                                className="text-ink-3 text-xs font-bold hover:text-foreground transition-colors disabled:opacity-60"
                            >
                                {loadingMore ? <Loader2 size={16} className="animate-spin" /> : i18n.t("match:chat.loadEarlier")}
                            </button>
                        </div>
                    )}

                    {messages.length === 0 ? (
                        <div className="flex flex-col items-center mt-32 px-6">
                            <div className="w-20 h-20 rounded-xl bg-ink/[0.03] flex items-center justify-center mb-4 text-ink-5">
                                <MessagesSquare size={36} />
                            </div>
                            <p className="text-ink font-semibold text-base">{i18n.t("web:copy.startConversation")}</p>
                            <p className="text-ink-4 text-xs text-center font-medium mt-1">
                                {i18n.t("web:copy.sayHi")}{' '}{chat.otherUsername}
                            </p>
                        </div>
                    ) : (
                        messages.map((item, index) => {
                            const isMine = item.senderId === myUserId;
                            const prev = messages[index - 1];
                            const showDateBreak = !prev || !sameDay(prev.sentAt, item.sentAt);
                            return (
                                <div key={item.id}>
                                    {showDateBreak && <DateBreak date={item.sentAt} />}
                                    <MessageBubble
                                        message={item}
                                        isMine={isMine}
                                        showAvatar={!isMine && (!prev || prev.senderId !== item.senderId)}
                                    />
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            <div className="border-t border-ink/[0.08] bg-card px-5 py-3">
                <form onSubmit={send} className={cn("mx-auto w-full", !embedded && "max-w-3xl")}>
                    {sendError && (
                        <div className="flex flex-row items-center bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2 mb-2 gap-2">
                            <AlertCircle size={16} className="text-destructive shrink-0" />
                            <p className="text-destructive text-xs font-bold flex-1 min-w-0 line-clamp-2">{sendError}</p>
                            <button type="button" onClick={() => setSendError(null)} aria-label={i18n.t("web:copy.dismiss")} className="text-destructive shrink-0">
                                <X size={14} />
                            </button>
                        </div>
                    )}
                    <div className="flex flex-row items-end gap-2 bg-background border border-ink/15 rounded-xl px-3 py-1.5 min-h-[52px] focus-within:border-primary/50">
                        <textarea
                            ref={inputRef}
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => {
                                // Enter sends, Shift+Enter starts a new line — the convention every
                                // web chat uses. Mobile has a dedicated send button and a Return key.
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    void send();
                                }
                            }}
                            rows={1}
                            placeholder={i18n.t("match:card.typeAMessage")}
                            className="flex-1 min-w-0 resize-none bg-transparent text-ink text-[15px] py-2 px-1 outline-none placeholder:text-ink-5 max-h-[120px]"
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || sending}
                            aria-label={i18n.t("web:copy.sendMessage")}
                            className={cn(
                                'w-11 h-11 shrink-0 rounded-full flex items-center justify-center transition-opacity',
                                input.trim() && !sending ? 'bg-emerald-500 hover:opacity-90' : 'bg-ink/5',
                            )}
                        >
                            {sending
                                ? <Loader2 size={18} className="animate-spin text-ink" />
                                : <Send size={18} className={input.trim() ? 'text-ink' : 'text-ink-5'} />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ═════════════════════════════════════════════════════════════════════

function ChatHeader({
    onBack,
    chat,
    onOpenProfile,
}: {
    /** Absent when the chat is embedded beside its list — there is nowhere to go back to. */
    onBack?: () => void;
    chat: DirectChat | null;
    onOpenProfile?: () => void;
}) {
    useTranslation();
    return (
        <div className="flex flex-row items-center gap-1 px-5 py-3 border-b border-ink/[0.08] bg-card shrink-0">
            {onBack && (
                <button
                    type="button"
                    onClick={onBack}
                    aria-label={i18n.t("tournament:manage.goBack")}
                    className="w-10 h-10 shrink-0 rounded-lg flex items-center justify-center text-ink-2 hover:bg-ink/5 transition-colors"
                >
                    <ArrowLeft size={20} />
                </button>
            )}

            {chat ? (
                <button
                    type="button"
                    onClick={onOpenProfile}
                    className="flex flex-row items-center flex-1 min-w-0 ml-1 text-left"
                >
                    <PlayerAvatar src={chat.otherAvatarUrl ?? undefined} name={chat.otherUsername} size="md" />
                    <span className="ml-3 flex-1 min-w-0">
                        <span className="block text-ink font-semibold text-base truncate">{chat.otherUsername}</span>
                        {chat.otherNickname && (
                            <span className="block text-ink-4 text-xs font-medium truncate">{chat.otherNickname}</span>
                        )}
                    </span>
                </button>
            ) : (
                <span className="text-ink font-semibold text-lg ml-1">{i18n.t("match:chat.chat")}</span>
            )}
        </div>
    );
}

function MessageBubble({
    message,
    isMine,
    showAvatar,
}: {
    message: DirectMessage;
    isMine: boolean;
    showAvatar: boolean;
}) {
    useTranslation();
    return (
        <div className={cn('flex flex-row items-end mb-1.5', isMine ? 'justify-end' : 'justify-start')}>
            {!isMine && (
                <span className="w-7 mr-2 shrink-0" style={{ opacity: showAvatar ? 1 : 0 }}>
                    {showAvatar && (
                        <PlayerAvatar
                            src={message.senderAvatarUrl ?? undefined}
                            name={message.senderUsername}
                            size="sm"
                            className="w-7 h-7"
                        />
                    )}
                </span>
            )}
            <div
                className={cn(
                    'max-w-[78%] rounded-xl px-3.5 py-2',
                    isMine
                        ? 'bg-emerald-500 rounded-br-md'
                        : 'bg-[#1A2438] border border-ink/[0.04] rounded-bl-md',
                )}
            >
                <p
                    className={cn(
                        'text-[14px] leading-5 whitespace-pre-wrap break-words',
                        isMine ? 'text-ink font-medium' : 'text-ink',
                    )}
                >
                    {message.content}
                </p>
                <p
                    className={cn(
                        'text-[9px] mt-0.5 font-bold',
                        isMine ? 'text-primary/60 text-right' : 'text-ink-4',
                    )}
                >
                    {formatMessageTime(message.sentAt)}
                    {isMine && message.isRead ? i18n.t("web:copy.read") : ''}
                </p>
            </div>
        </div>
    );
}

function DateBreak({ date }: { date: string }) {
    useTranslation();
    return (
        <div className="flex items-center justify-center my-3">
            <span className="bg-ink/[0.04] px-3 py-1 rounded-full text-ink-4 text-xs font-bold">
                {formatDayLabel(date)}
            </span>
        </div>
    );
}
