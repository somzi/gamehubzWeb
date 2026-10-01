import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useRef, useState } from 'react';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import type { HubConnection } from '@microsoft/signalr';
import { Loader2, Lock, MessageCircle, Send } from 'lucide-react';
import { API_BASE_URL, ENDPOINTS, authenticatedFetch } from '../../lib/api';
import { getItem, STORAGE_KEYS } from '../../lib/storage';
import { useAuth } from '../../context/AuthContext';
import { useBadges } from '../../context/BadgesContext';
import { useTrailingDebounce } from '../../hooks/useTrailingDebounce';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { MatchChatBubble } from '../chat/MatchChatBubble';
import { mergeMessagesById } from '../../lib/mergeMessages';
import { cn, parseUtcDate } from '../../lib/utils';
import type { MatchComment } from '../../types/auth';

// Initial page size — load a screenful fast; older messages page in on demand.
const PAGE_SIZE = 30;

interface MatchChatPanelProps {
    matchId: string;
    /** Fetch history + hold the SignalR connection only while the panel is actually visible. */
    active: boolean;
    /** Home/away user ids — senders outside this set get an ADMIN badge. */
    participantIds?: (string | null | undefined)[];
    /** Optional avatar lookup keyed by lower-cased user id. */
    avatarsByUserId?: Record<string, string | undefined>;
    /** Completed matches keep the history visible but hide the composer. */
    readOnly?: boolean;
}

/**
 * Self-contained match chat: history via REST, live updates via the /hubs/chat SignalR group, and
 * a send box. Web port of gamehubz-mobile/src/components/match/MatchChatPanel.tsx.
 *
 * The connection handling mirrors BadgesContext: the JWT goes through `accessTokenFactory` (a
 * WebSocket can't set an Authorization header), and the group is re-joined on every reconnect —
 * group membership is per-connection, so without that the panel stays "connected" and silently
 * stops receiving messages.
 */
export function MatchChatPanel({
    matchId,
    active,
    participantIds = [],
    avatarsByUserId = {},
    readOnly = false,
}: MatchChatPanelProps) {
    useTranslation();
    const { user } = useAuth();
    const { refresh: refreshBadges } = useBadges();
    const [comments, setComments] = useState<MatchComment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [loadingEarlier, setLoadingEarlier] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const connectionRef = useRef<HubConnection | null>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    // Guards the one-time scroll-to-bottom so paging in older messages doesn't yank to the end.
    const didInitialScrollRef = useRef(false);

    const normalizedParticipantIds = participantIds
        .filter(Boolean)
        .map(id => (id as string).toLowerCase());

    const scrollToEnd = () => {
        const el = scrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    };

    /**
     * `size` lets the reconnect-backfill path pull more than the initial page size — long
     * disconnect gaps (>30 messages) would leave an unfillable hole in the middle of the
     * conversation with just PAGE_SIZE (the "Load earlier" cursor only walks BACKWARD from the
     * current oldest, never fills gaps).
     */
    const fetchComments = async (silent = false, size: number = PAGE_SIZE) => {
        if (!matchId) return;
        if (!silent) setIsLoading(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.GET_MATCH_COMMENTS(matchId, size));
            if (response.ok) {
                const data = await response.json();
                const list: MatchComment[] = Array.isArray(data) ? data : [];
                if (silent) {
                    // Reconnect backfill: merge with what we already have (which may include older
                    // messages the user paged in) so we don't silently drop history.
                    setComments(prev => mergeMessagesById(prev, list));
                } else {
                    setComments(list);
                    setHasMore(list.length >= PAGE_SIZE);
                    // Let the initial batch lay out, then stop auto-scrolling so "Load earlier"
                    // prepends don't jump the view to the bottom.
                    setTimeout(() => { didInitialScrollRef.current = true; }, 400);
                }
            }
        } catch (error) {
            console.error('[MatchChatPanel] Error fetching comments:', error);
        } finally {
            if (!silent) setIsLoading(false);
        }
    };

    // Pull the previous page of older messages (oldest currently shown = the cursor).
    const loadEarlier = async () => {
        if (!matchId || loadingEarlier || !hasMore || comments.length === 0) return;
        setLoadingEarlier(true);
        try {
            const oldest = comments[0];
            const response = await authenticatedFetch(
                ENDPOINTS.GET_MATCH_COMMENTS(matchId, PAGE_SIZE, oldest.sentAt),
            );
            if (response.ok) {
                const data = await response.json();
                const older: MatchComment[] = Array.isArray(data) ? data : [];
                setComments(prev => {
                    const known = new Set(prev.map(c => c.id));
                    const fresh = older.filter(c => !known.has(c.id));
                    return fresh.length ? [...fresh, ...prev] : prev;
                });
                setHasMore(older.length >= PAGE_SIZE);
            }
        } catch (error) {
            console.error('[MatchChatPanel] Error loading earlier comments:', error);
        } finally {
            setLoadingEarlier(false);
        }
    };

    /**
     * Trailing-debounced mark-read: coalesces bursts of incoming opponent messages into a single
     * POST, and flushes on unmount so leaving the panel within the 600ms window still fires the
     * read (a naive clearTimeout was silently dropping it).
     */
    const { debounced: markReadInternal } = useTrailingDebounce(async (id: string) => {
        try {
            await authenticatedFetch(ENDPOINTS.MARK_MATCH_CHAT_READ(id), { method: 'POST' });
            refreshBadges();
        } catch { /* best-effort */ }
    });

    const markRead = () => {
        if (!matchId) return;
        markReadInternal(matchId);
    };

    useEffect(() => {
        if (!active || !matchId) return;
        didInitialScrollRef.current = false;
        setComments([]);
        setHasMore(false);
        fetchComments();
        markRead();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [matchId, active]);

    // Keep the view pinned to the newest message until the user starts paging back.
    useEffect(() => {
        if (!didInitialScrollRef.current) scrollToEnd();
    }, [comments]);

    // ─── SignalR live updates ────────────────────────────────────────────
    useEffect(() => {
        if (!matchId || !active) return;

        let isActive = true;

        const connection = new HubConnectionBuilder()
            // MatchChatHub requires authentication — pass the JWT as the access_token query param
            // (WebSockets can't set Authorization headers).
            .withUrl(`${API_BASE_URL}/hubs/chat`, {
                accessTokenFactory: () => getItem(STORAGE_KEYS.accessToken) ?? '',
            })
            .withAutomaticReconnect({
                // Same policy as BadgesContext: retry forever with exponential backoff capped at
                // 30s, instead of the default four attempts that give up after ~42s.
                nextRetryDelayInMilliseconds: ctx => Math.min(30_000, 1_000 * Math.pow(2, ctx.previousRetryCount)),
            })
            .configureLogging(LogLevel.Warning)
            .build();

        connection.on('ReceiveMessage', (newMessage: any) => {
            if (!isActive) return;
            const mapped: MatchComment = {
                id: newMessage.id || newMessage.Id,
                userId: newMessage.userId || newMessage.UserId,
                userNickname: newMessage.userNickname || newMessage.UserNickname || 'Unknown',
                userAvatarUrl: newMessage.userAvatarUrl || newMessage.UserAvatarUrl,
                content: newMessage.content || newMessage.Content,
                sentAt: newMessage.sentAt || newMessage.SentAt,
            };
            setComments(prev => (prev.some(c => c.id === mapped.id) ? prev : [...prev, mapped]));
            // We're actively viewing the chat — keep it marked read so the badge doesn't re-appear
            // for a message the user is looking at right now.
            if ((mapped.userId || '').toLowerCase() !== user?.id?.toLowerCase()) {
                markRead();
            }
            setTimeout(scrollToEnd, 100);
        });

        // Group membership is per-connection and is lost when withAutomaticReconnect()
        // re-establishes a dropped socket. Re-join on reconnect — otherwise the panel stays
        // "connected" but silently stops receiving messages. Also pull a fresh snapshot to
        // backfill anything sent during the disconnect gap (dedup handles overlap).
        connection.onreconnected(() => {
            if (!isActive) return;
            connection.invoke('JoinMatchGroup', matchId).catch(() => { });
            fetchComments(true, 100);
        });

        const startPromise = connection.start()
            .then(() => {
                if (!isActive) return;
                return connection.invoke('JoinMatchGroup', matchId);
            })
            .catch(err => console.warn('[MatchChatPanel] SignalR error:', err));

        connectionRef.current = connection;

        return () => {
            isActive = false;
            connection.off('ReceiveMessage');
            startPromise.finally(async () => {
                try { await connection.stop(); } catch { /* ignore */ }
            });
            connectionRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [matchId, active]);

    const handleSend = async () => {
        if (!newComment.trim() || !matchId || isSending) return;
        // Keep focus across sends (Discord-style) — re-assert before the async round-trip.
        inputRef.current?.focus();
        setIsSending(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.POST_MATCH_COMMENT(matchId), {
                method: 'POST',
                body: JSON.stringify({ content: newComment.trim() }),
            });
            if (response.ok) {
                setNewComment('');
                if (!connectionRef.current) {
                    await fetchComments(true);
                }
                setTimeout(scrollToEnd, 100);
            }
        } catch (error) {
            console.error('[MatchChatPanel] Error sending comment:', error);
        } finally {
            setIsSending(false);
        }
    };

    /**
     * Exact local time (device timezone) instead of "x ago". Date is prefixed only for messages not
     * sent today, so same-day chat stays compact.
     */
    const formatCommentTime = (dateString: string) => {
        const date = parseUtcDate(dateString);
        const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const isToday = date.toDateString() === new Date().toDateString();
        return isToday ? time : `${date.toLocaleDateString()} ${time}`;
    };

    return (
        <div className="flex-1 min-h-0 flex flex-col px-5">
            {isLoading ? (
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 size={20} className="animate-spin text-primary" />
                </div>
            ) : comments.length > 0 ? (
                <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto py-2.5 flex flex-col">
                    {hasMore && (
                        <button
                            type="button"
                            onClick={loadEarlier}
                            disabled={loadingEarlier}
                            className="self-center py-2 flex items-center justify-center"
                        >
                            {loadingEarlier ? (
                                <Loader2 size={16} className="animate-spin text-primary" />
                            ) : (
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest hover:text-slate-300 transition-colors">
                                    {i18n.t("match:chat.loadEarlier")}{' '}</span>
                            )}
                        </button>
                    )}
                    {comments.map(comment => {
                        const senderId = (comment.userId || '').toLowerCase();
                        const isMyComment = senderId === user?.id?.toLowerCase();
                        const isAdminMessage =
                            normalizedParticipantIds.length > 0 && !normalizedParticipantIds.includes(senderId);
                        const avatarSrc = isMyComment ? user?.avatarUrl : (comment.userAvatarUrl || avatarsByUserId[senderId]);

                        return (
                            <div
                                key={comment.id}
                                className={cn(
                                    'mb-4 flex flex-row items-end gap-2 max-w-[85%]',
                                    isMyComment ? 'self-end' : 'self-start',
                                )}
                            >
                                {!isMyComment && (
                                    <PlayerAvatar src={avatarSrc} name={comment.userNickname} size="sm" className="w-7 h-7 shrink-0" />
                                )}

                                <div className={cn('flex flex-col min-w-0', isMyComment ? 'items-end' : 'items-start')}>
                                    <div className="flex flex-row items-center gap-2 mb-1 px-1">
                                        {!isMyComment && (
                                            <span className="font-semibold text-[10px] uppercase tracking-tighter text-primary">
                                                {comment.userNickname}
                                            </span>
                                        )}
                                        {isAdminMessage && !isMyComment && (
                                            <span className="bg-warning/15 px-1.5 py-0.5 rounded-full border border-warning/25 text-[8px] font-semibold text-warning uppercase tracking-widest">
                                                {i18n.t("match:card.admin")}{' '}</span>
                                        )}
                                        <span className="text-[9px] font-bold text-slate-500">{formatCommentTime(comment.sentAt)}</span>
                                    </div>
                                    <MatchChatBubble content={comment.content} isMyComment={isMyComment} />
                                </div>

                                {isMyComment && (
                                    <PlayerAvatar
                                        src={user?.avatarUrl}
                                        name={user?.username || i18n.t("match:insights.you")}
                                        size="sm"
                                        className="w-7 h-7 shrink-0"
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center">
                    <span className="w-14 h-14 rounded-full bg-white/[0.03] border border-white/10 flex items-center justify-center mb-3 text-slate-600">
                        <MessageCircle size={24} />
                    </span>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">{i18n.t("match:card.noMessagesYet")}</p>
                    <p className="text-[11px] text-slate-600 mt-1">{i18n.t("match:chatPanel.sayHi")}</p>
                </div>
            )}

            {/* Composer — hidden for completed matches (chat stays visible, read-only) */}
            {readOnly ? (
                <div className="py-3 border-t border-white/5 flex items-center justify-center shrink-0">
                    <span className="flex flex-row items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.03] border border-white/10">
                        <Lock size={13} className="text-slate-500" />
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                            {i18n.t("match:card.chatReadOnly")}{' '}</span>
                    </span>
                </div>
            ) : (
                <div className="py-3 border-t border-white/5 shrink-0">
                    <div className="flex flex-row items-end gap-3 bg-white/5 p-2 rounded-[24px] border border-white/10">
                        <textarea
                            ref={inputRef}
                            className="flex-1 min-w-0 bg-transparent px-4 py-3 text-white font-medium outline-none resize-none placeholder:text-slate-500"
                            placeholder={i18n.t("match:card.typeAMessage")}
                            value={newComment}
                            onChange={e => setNewComment(e.target.value)}
                            onKeyDown={e => {
                                // Enter sends, Shift+Enter breaks the line — the web convention the
                                // multiline mobile input can't express.
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSend();
                                }
                            }}
                            maxLength={500}
                            rows={1}
                            style={{ minHeight: 48, maxHeight: 120 }}
                        />
                        <button
                            type="button"
                            onClick={handleSend}
                            disabled={!newComment.trim() || isSending}
                            aria-label={i18n.t("web:copy.sendMessage")}
                            className={cn(
                                'w-12 h-12 shrink-0 rounded-full flex items-center justify-center transition-opacity hover:opacity-90 disabled:opacity-100',
                                newComment.trim() && !isSending ? 'bg-emerald-500' : 'bg-white/5',
                            )}
                        >
                            {isSending ? (
                                <Loader2 size={20} className="animate-spin text-white" />
                            ) : (
                                <Send size={20} className={newComment.trim() ? 'text-white' : 'text-slate-600'} />
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
