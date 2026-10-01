import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Check, ChevronDown, Clock, Loader2, LockOpen, MessageCircle, MoreHorizontal, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { authenticatedFetch, ENDPOINTS } from '../../lib/api';
import { FriendRelationStatus } from '../../types/social';
import type { FriendRelationStatusInfo } from '../../types/social';
import { ConfirmationModal } from '../modals/ConfirmationModal';
import { ActionSheetModal } from '../modals/ActionSheetModal';
import type { ActionSheetAction } from '../modals/ActionSheetModal';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';

interface FriendActionBarProps {
    otherUserId: string;
    otherUsername?: string;
    otherAvatarUrl?: string;
}

type Confirm = {
    title: string;
    message: string;
    confirmText: string;
    action: () => Promise<void>;
} | null;

/**
 * Web port of gamehubz-mobile/src/components/profile/FriendActionBar.tsx: one primary action for
 * the current relation plus a quiet entry point to the rare/destructive ones.
 *
 * The relation status is deliberately kept in local state rather than react-query — mobile does the
 * same fetch-then-refetch dance, every mutation here has to re-read it anyway, and no other screen
 * shares the value.
 *
 * Deviations from mobile: `navigation.navigate('DirectChat', …)` becomes `/chat/with/:otherUserId`
 * (the route that resolves-or-creates the chat), and PressableScale becomes `active:scale-*`.
 */
export function FriendActionBar({ otherUserId, otherUsername, otherAvatarUrl }: FriendActionBarProps) {
    useTranslation();
    const navigate = useNavigate();
    const [status, setStatus] = useState<FriendRelationStatusInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState<Confirm>(null);
    const [sheetOpen, setSheetOpen] = useState(false);

    const targetName = otherUsername || i18n.t("profile:friend.thisUser");

    const fetchStatus = useCallback(async () => {
        try {
            const res = await authenticatedFetch(ENDPOINTS.GET_FRIEND_STATUS(otherUserId));
            if (res.ok) {
                setStatus(await res.json());
            }
        } finally {
            setLoading(false);
        }
    }, [otherUserId]);

    useEffect(() => { fetchStatus(); }, [fetchStatus]);

    const run = async (fn: () => Promise<void>) => {
        if (busy) return;
        setBusy(true);
        try {
            await fn();
            await fetchStatus();
        } finally {
            setBusy(false);
        }
    };

    const sendRequest = () => run(async () => {
        await authenticatedFetch(ENDPOINTS.SEND_FRIEND_REQUEST, {
            method: 'POST',
            body: JSON.stringify({ userId: otherUserId }),
        });
    });

    const cancelRequest = () => run(async () => {
        if (!status?.requestId) return;
        await authenticatedFetch(ENDPOINTS.CANCEL_FRIEND_REQUEST(status.requestId), { method: 'POST' });
    });

    const acceptRequest = () => run(async () => {
        if (!status?.requestId) return;
        await authenticatedFetch(ENDPOINTS.ACCEPT_FRIEND_REQUEST(status.requestId), { method: 'POST' });
    });

    const rejectRequest = () => run(async () => {
        if (!status?.requestId) return;
        await authenticatedFetch(ENDPOINTS.REJECT_FRIEND_REQUEST(status.requestId), { method: 'POST' });
    });

    const unfriend = () => run(async () => {
        await authenticatedFetch(ENDPOINTS.UNFRIEND(otherUserId), { method: 'DELETE' });
    });

    const block = () => run(async () => {
        await authenticatedFetch(ENDPOINTS.BLOCK_USER, {
            method: 'POST',
            body: JSON.stringify({ userId: otherUserId }),
        });
    });

    const unblock = () => run(async () => {
        await authenticatedFetch(ENDPOINTS.UNBLOCK_USER(otherUserId), { method: 'DELETE' });
    });

    const openChat = () => navigate(`/chat/with/${otherUserId}`);

    const confirmRemoveFriend = () => setConfirm({
        title: i18n.t("profile:friend.removeTitle"),
        message: i18n.t("profile:friend.removeMessage", { name: targetName }),
        confirmText: i18n.t("common:remove"),
        action: unfriend,
    });

    const confirmBlock = () => setConfirm({
        title: i18n.t("profile:friend.blockTitle", { name: targetName }),
        message: i18n.t("profile:friend.blockMessage", { name: targetName }),
        confirmText: i18n.t("profile:friend.block"),
        action: block,
    });

    if (loading) {
        return (
            <div className="bg-card rounded-2xl h-12 flex items-center justify-center border border-white/[0.04]">
                <Loader2 size={18} className="animate-spin text-primary" />
            </div>
        );
    }

    // No bar at all on your own profile — the own-profile page owns that surface.
    if (!status || status.status === FriendRelationStatus.Self) {
        return null;
    }

    const s = status.status;
    const canBlock =
        s === FriendRelationStatus.None ||
        s === FriendRelationStatus.OutgoingRequest ||
        s === FriendRelationStatus.IncomingRequest ||
        s === FriendRelationStatus.Friends;

    // Rare/destructive actions live in the sheet, not on the profile surface — the row keeps one
    // primary action plus a quiet entry point.
    const sheetActions: ActionSheetAction[] = [];
    if (s === FriendRelationStatus.Friends) {
        sheetActions.push({
            label: i18n.t("profile:friend.removeFriend"),
            icon: <UserMinus size={17} />,
            destructive: true,
            onClick: confirmRemoveFriend,
        });
    }
    if (canBlock) {
        sheetActions.push({
            label: i18n.t("profile:friend.blockUser"),
            icon: <Ban size={17} />,
            destructive: true,
            onClick: confirmBlock,
        });
    }

    const sheetSubtitle =
        s === FriendRelationStatus.Friends ? i18n.t("profile:friend.youAreFriends") :
            s === FriendRelationStatus.OutgoingRequest ? i18n.t("profile:friend.requestSent") :
                s === FriendRelationStatus.IncomingRequest ? i18n.t("profile:friend.sentYouRequest") :
                    i18n.t("profile:friend.notFriendsYet");

    return (
        <>
            <div className="flex flex-row gap-2">
                {/* ── Primary action ─────────────────────────────── */}
                {s === FriendRelationStatus.None && (
                    <ActionButton icon={<UserPlus size={16} />} label={i18n.t("profile:friend.addFriend")} onClick={sendRequest} variant="primary" busy={busy} />
                )}
                {s === FriendRelationStatus.OutgoingRequest && (
                    <ActionButton icon={<Clock size={16} />} label={i18n.t("profile:friend.requestSentLabel")} onClick={cancelRequest} variant="secondary" busy={busy} />
                )}
                {s === FriendRelationStatus.IncomingRequest && (
                    <ActionButton icon={<Check size={16} />} label={i18n.t("profile:friend.acceptRequest")} onClick={acceptRequest} variant="primary" busy={busy} />
                )}
                {s === FriendRelationStatus.Friends && (
                    <ActionButton icon={<MessageCircle size={16} />} label={i18n.t("profile:friend.message")} onClick={openChat} variant="primary" busy={busy} />
                )}
                {s === FriendRelationStatus.BlockedByMe && (
                    <ActionButton icon={<LockOpen size={16} />} label={i18n.t("profile:friend.unblock")} onClick={unblock} variant="secondary" busy={busy} />
                )}
                {s === FriendRelationStatus.BlockedByOther && (
                    <div className="flex-1 bg-white/[0.03] border border-white/[0.04] rounded-2xl h-12 flex items-center justify-center">
                        <span className="text-slate-500 text-xs font-bold">{i18n.t("profile:friend.notAvailable")}</span>
                    </div>
                )}

                {/* ── Secondary actions ──────────────────────────── */}
                {s === FriendRelationStatus.IncomingRequest && (
                    <IconButton icon={<X size={18} />} onClick={rejectRequest} label={i18n.t("profile:friend.declineRequest")} busy={busy} />
                )}
                {s === FriendRelationStatus.Friends && (
                    <button
                        type="button"
                        onClick={() => setSheetOpen(true)}
                        disabled={busy}
                        aria-label={i18n.t("profile:friend.manageFriendship")}
                        className={cn(
                            'h-12 px-3.5 rounded-2xl flex flex-row items-center justify-center gap-1.5 shrink-0',
                            'bg-emerald-500/10 border border-emerald-500/25 text-emerald-300',
                            'transition-transform active:scale-[0.97]',
                            busy && 'opacity-60',
                        )}
                    >
                        <Users size={15} />
                        <span className="font-semibold text-xs">{i18n.t("profile:friend.friends")}</span>
                        <ChevronDown size={12} />
                    </button>
                )}
                {canBlock && s !== FriendRelationStatus.Friends && (
                    <IconButton icon={<MoreHorizontal size={18} />} onClick={() => setSheetOpen(true)} label={i18n.t("profile:friend.moreOptions")} busy={busy} />
                )}
            </div>

            <ActionSheetModal
                visible={sheetOpen}
                onClose={() => setSheetOpen(false)}
                title={targetName}
                subtitle={sheetSubtitle}
                header={<PlayerAvatar src={otherAvatarUrl} name={targetName} size="md" />}
                actions={sheetActions}
            />

            <ConfirmationModal
                visible={!!confirm}
                onClose={() => setConfirm(null)}
                onConfirm={async () => {
                    const c = confirm;
                    setConfirm(null);
                    if (c) await c.action();
                }}
                title={confirm?.title ?? ''}
                message={confirm?.message ?? ''}
                confirmText={confirm?.confirmText}
                isDestructive
                isLoading={busy}
            />
        </>
    );
}

function ActionButton({
    icon, label, onClick, variant, busy,
}: {
    icon: ReactNode;
    label: string;
    onClick: () => void;
    variant: 'primary' | 'secondary';
    busy: boolean;
}) {
    useTranslation();
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={busy}
            className={cn(
                'flex-1 flex flex-row items-center justify-center h-12 rounded-2xl gap-1.5',
                'transition-transform active:scale-[0.97]',
                variant === 'primary' ? 'bg-emerald-500 text-slate-900' : 'bg-white/5 border border-white/10 text-white',
                busy && 'opacity-60',
            )}
        >
            {busy ? <Loader2 size={16} className="animate-spin" /> : icon}
            <span className="font-semibold text-xs">{label}</span>
        </button>
    );
}

function IconButton({
    icon, onClick, label, busy,
}: {
    icon: ReactNode;
    onClick: () => void;
    label: string;
    busy: boolean;
}) {
    useTranslation();
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={busy}
            aria-label={label}
            title={label}
            className={cn(
                'w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center bg-white/5 border border-white/10 text-foreground',
                'transition-transform active:scale-[0.97]',
                busy && 'opacity-60',
            )}
        >
            {icon}
        </button>
    );
}
