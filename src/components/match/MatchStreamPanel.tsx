import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Hourglass, Info, Loader2, Pause, Play, Plus, StopCircle, Trash2, Video } from 'lucide-react';
import { authenticatedFetch, ENDPOINTS, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { SocialType } from '../../types/auth';
import {
    ACTIVE_STREAMING_PLATFORMS,
    DISABLED_STREAMING_PLATFORMS,
    MatchStreamStatus,
} from '../../types/stream';
import type { MatchStream } from '../../types/stream';
import { getLiveEmbed, getPlatformMeta, getVodEmbed } from '../../lib/stream';
import { withAlpha } from '../../lib/utils';
import { StreamPlayer } from './StreamPlayer';
import { PlatformIcon } from './PlatformIcon';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { EmptyState } from '../ui/EmptyState';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { SelectInput } from '../ui/SelectInput';
import { ConfirmationModal } from '../modals/ConfirmationModal';

interface MatchStreamPanelProps {
    matchId: string;
    isParticipant: boolean;
    isCompleted: boolean;
    currentUserId?: string;
    initialStreams?: MatchStream[];
    onStreamsChange?: (streams: MatchStream[]) => void;
}

// Only platforms not currently disabled (e.g. Twitch pending 2FA) are offered when starting a stream.
const platformOptions = ACTIVE_STREAMING_PLATFORMS.map(p => ({ label: getPlatformMeta(p).name, value: p }));

/** Web port of gamehubz-mobile/src/components/match/MatchStreamPanel.tsx. */
export function MatchStreamPanel({
    matchId,
    isParticipant,
    isCompleted,
    currentUserId,
    initialStreams,
    onStreamsChange,
}: MatchStreamPanelProps) {
    useTranslation();
    const { user, refreshUser } = useAuth();

    const [streams, setStreams] = useState<MatchStream[]>(initialStreams ?? []);
    const [loading, setLoading] = useState(!initialStreams);
    // The single stream id currently playing — only one card mounts a player at a time so we never
    // hit double-audio or a flooded uplink. Playing a different card pauses this one.
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // start form
    const [startOpen, setStartOpen] = useState(false);
    const [platform, setPlatform] = useState<SocialType | undefined>(undefined);
    const [handle, setHandle] = useState('');

    // manual VOD fallback
    const [vodInput, setVodInput] = useState('');

    // Deleting a stream drops the link and the replay, so it asks first (a native Alert on mobile).
    const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

    const applyStreams = (list: MatchStream[]) => {
        setStreams(list);
        onStreamsChange?.(list);
        // If the currently-playing stream got removed (delete/end), stop playback so the user
        // doesn't see a dead poster mid-card. Otherwise leave their choice alone.
        setPlayingId(prev => (prev && list.some(s => s.id === prev) ? prev : null));
    };

    const fetchStreams = async () => {
        try {
            const res = await authenticatedFetch(ENDPOINTS.GET_MATCH_STREAMS(matchId));
            if (res.ok) {
                const data = await res.json();
                applyStreams(Array.isArray(data) ? data : []);
            }
        } catch {
            /* keep whatever we have */
        }
    };

    useEffect(() => {
        let active = true;
        (async () => {
            await fetchStreams();
            if (active) setLoading(false);
        })();
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [matchId]);

    // Saved streaming channels from socials (quick-pick when starting). Disabled platforms
    // (e.g. Twitch pending 2FA) are excluded so they can't be picked as a stream source.
    const savedChannels = (user?.userSocials || [])
        .map(s => ({ platform: (s.type ?? s.socialType) as SocialType, username: s.username }))
        .filter(s => ACTIVE_STREAMING_PLATFORMS.includes(s.platform) && !!s.username);

    const myLiveStream = streams.find(
        s => s.streamerUserId?.toLowerCase() === currentUserId?.toLowerCase() && s.status === MatchStreamStatus.Live,
    );
    const canStartMine = isParticipant && !isCompleted && !myLiveStream;

    const startStream = async (chosenPlatform: SocialType, chosenHandle?: string) => {
        // Guard: a temporarily disabled platform (e.g. Twitch pending 2FA) can't be streamed yet.
        if (DISABLED_STREAMING_PLATFORMS.includes(chosenPlatform)) {
            setError(i18n.t("match:stream.unavailable", { platform: getPlatformMeta(chosenPlatform).name }));
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            const res = await authenticatedFetch(ENDPOINTS.START_MATCH_STREAM(matchId), {
                method: 'POST',
                body: JSON.stringify({ Platform: chosenPlatform, Handle: chosenHandle?.trim() || undefined }),
            });
            if (!res.ok) throw new Error(getErrorMessage(await res.text()));
            await fetchStreams();
            setStartOpen(false);
            setHandle('');
            setPlatform(undefined);
            refreshUser?.();
        } catch (e) {
            setError(getErrorMessage(e));
        } finally {
            setSubmitting(false);
        }
    };

    const endStream = async (streamerUserId: string) => {
        setSubmitting(true);
        setError(null);
        try {
            const res = await authenticatedFetch(ENDPOINTS.END_MATCH_STREAM(matchId), {
                method: 'POST',
                body: JSON.stringify({ StreamerUserId: streamerUserId }),
            });
            if (!res.ok) throw new Error(getErrorMessage(await res.text()));
            await fetchStreams();
        } catch (e) {
            setError(getErrorMessage(e));
        } finally {
            setSubmitting(false);
        }
    };

    const deleteStream = async (streamerUserId: string) => {
        setDeleteTarget(null);
        setSubmitting(true);
        setError(null);
        try {
            const res = await authenticatedFetch(
                ENDPOINTS.DELETE_MATCH_STREAM(matchId, streamerUserId),
                { method: 'DELETE' },
            );
            if (!res.ok) throw new Error(getErrorMessage(await res.text()));
            await fetchStreams();
        } catch (e) {
            setError(getErrorMessage(e));
        } finally {
            setSubmitting(false);
        }
    };

    const submitVod = async (streamerUserId: string) => {
        if (!vodInput.trim()) return;
        setSubmitting(true);
        setError(null);
        try {
            const res = await authenticatedFetch(ENDPOINTS.SET_MATCH_STREAM_VOD(matchId), {
                method: 'POST',
                body: JSON.stringify({ VodUrl: vodInput.trim(), StreamerUserId: streamerUserId }),
            });
            if (!res.ok) throw new Error(getErrorMessage(await res.text()));
            await fetchStreams();
            setVodInput('');
        } catch (e) {
            setError(getErrorMessage(e));
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="h-48 flex items-center justify-center">
                <Loader2 size={20} className="animate-spin text-primary" />
            </div>
        );
    }

    const labelFor = (s: MatchStream) =>
        s.streamerNickname || s.streamerUsername || getPlatformMeta(s.platform).name;

    return (
        <div className="overflow-y-auto pb-6">
            {error && (
                <div className="mb-4 p-3 rounded-2xl bg-destructive/10 border border-destructive/20">
                    <p className="text-destructive text-sm font-bold text-center">{error}</p>
                </div>
            )}

            {streams.length === 0 ? (
                canStartMine ? (
                    <StartArea
                        savedChannels={savedChannels}
                        platform={platform}
                        setPlatform={setPlatform}
                        handle={handle}
                        setHandle={setHandle}
                        submitting={submitting}
                        forceForm={startOpen}
                        onForceForm={() => setStartOpen(true)}
                        onStart={startStream}
                    />
                ) : (
                    <EmptyState
                        icon={<Video size={26} />}
                        title={i18n.t("match:stream.noStream")}
                        description={i18n.t("match:stream.noStreamHint")}
                    />
                )
            ) : (
                <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:gap-5">
                    {streams.map(s => (
                        <StreamCard
                            key={s.id}
                            stream={s}
                            label={labelFor(s)}
                            isMine={s.streamerUserId?.toLowerCase() === currentUserId?.toLowerCase()}
                            isPlaying={playingId === s.id}
                            onPlay={() => setPlayingId(s.id)}
                            onPause={() => setPlayingId(null)}
                            submitting={submitting}
                            vodInput={vodInput}
                            setVodInput={setVodInput}
                            onEnd={() => endStream(s.streamerUserId)}
                            onSubmitVod={() => submitVod(s.streamerUserId)}
                            onDelete={() => setDeleteTarget(s.streamerUserId)}
                        />
                    ))}

                    {/* A participant who isn't live yet can still add their own stream alongside the other's. */}
                    {canStartMine && (
                        startOpen ? (
                            <StartArea
                                savedChannels={savedChannels}
                                platform={platform}
                                setPlatform={setPlatform}
                                handle={handle}
                                setHandle={setHandle}
                                submitting={submitting}
                                forceForm
                                onForceForm={() => setStartOpen(true)}
                                onStart={startStream}
                                onCancel={() => setStartOpen(false)}
                            />
                        ) : (
                            <button
                                type="button"
                                onClick={() => setStartOpen(true)}
                                className="flex flex-row items-center justify-center gap-2 py-3 rounded-2xl bg-primary/10 border border-primary/20 hover:bg-primary/20 transition-colors"
                            >
                                <Video size={16} className="text-primary" />
                                <span className="text-xs font-semibold text-primary uppercase tracking-widest">
                                    {i18n.t("match:stream.streamYourPov")}{' '}</span>
                            </button>
                        )
                    )}
                </div>
            )}

            <ConfirmationModal
                visible={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => deleteTarget && deleteStream(deleteTarget)}
                title={i18n.t("match:stream.deleteTitle")}
                message={i18n.t("match:stream.deleteMessage")}
                confirmText={i18n.t("common:delete")}
                isLoading={submitting}
            />
        </div>
    );
}

/**
 * Premium per-streamer card: header (avatar + name + platform + status), the player slot, and owner
 * controls. Each card is fully self-contained so two of them stack cleanly when both opponents
 * stream — separation is visual via spacing + platform-tinted accent.
 */
function StreamCard({
    stream, label, isMine, isPlaying, onPlay, onPause, submitting, vodInput, setVodInput, onEnd, onSubmitVod, onDelete,
}: {
    stream: MatchStream;
    label: string;
    isMine: boolean;
    isPlaying: boolean;
    onPlay: () => void;
    onPause: () => void;
    submitting: boolean;
    vodInput: string;
    setVodInput: (v: string) => void;
    onEnd: () => void;
    onSubmitVod: () => void;
    onDelete: () => void;
}) {
    useTranslation();
    const meta = getPlatformMeta(stream.platform);
    const live = stream.status === MatchStreamStatus.Live;
    const hasReplay = !live && !!stream.vodUrl;

    return (
        <div
            className="relative rounded-[24px] overflow-hidden border border-white/[0.05]"
            style={{ backgroundColor: '#181B1F', boxShadow: '0 3px 6px rgba(0,0,0,0.22)' }}
        >
            {/* Header: avatar + streamer + status·platform subtitle + pause */}
            <div className="flex flex-row items-center gap-3 px-4 pt-4 pb-3">
                <PlayerAvatar src={stream.streamerAvatarUrl || undefined} name={label} size="md" />
                <div className="flex-1 min-w-0">
                    <div className="flex flex-row items-center gap-2 min-w-0">
                        <span className="text-[15px] font-semibold text-white truncate">{label}</span>
                        {isMine && (
                            <span
                                className="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold text-emerald-300 uppercase tracking-widest"
                                style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)' }}
                            >
                                {i18n.t("match:insights.you")}{' '}</span>
                        )}
                    </div>

                    {/* Status · platform — single inline row */}
                    <div className="flex flex-row items-center gap-1.5 mt-1">
                        {live ? (
                            <span className="flex flex-row items-center gap-1.5">
                                <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-red-500" />
                                <span className="text-[10.5px] font-semibold text-red-400 uppercase tracking-[1.4px]">{i18n.t("match:status.live")}</span>
                            </span>
                        ) : hasReplay ? (
                            <span className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-[1.4px]">{i18n.t("match:stream.replay")}</span>
                        ) : (
                            <span className="text-[10.5px] font-semibold text-amber-300 uppercase tracking-[1.4px]">{i18n.t("match:status.pending")}</span>
                        )}
                        <span className="text-[11px] font-bold text-slate-600">·</span>
                        <span className="flex flex-row items-center gap-1">
                            <PlatformIcon platform={stream.platform} size={11} color={meta.color} />
                            <span className="text-[10.5px] font-semibold uppercase tracking-[1.2px]" style={{ color: meta.color }}>
                                {meta.name}
                            </span>
                        </span>
                    </div>
                </div>

                {isPlaying && (
                    <button
                        type="button"
                        onClick={onPause}
                        aria-label={i18n.t("web:copy.stopPlayback")}
                        className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-slate-300 hover:text-foreground transition-colors"
                        style={{ backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.07)' }}
                    >
                        <Pause size={13} />
                    </button>
                )}
            </div>

            {/* Player slot */}
            <div className="px-4 pb-4">
                {live ? (
                    <StreamPlayer
                        source={getLiveEmbed(stream.platform, stream.channelHandle)}
                        title={i18n.t("match:stream.watchLive")}
                        platform={stream.platform}
                        live
                        isPlaying={isPlaying}
                        onPlayClick={onPlay}
                    />
                ) : hasReplay ? (
                    <StreamPlayer
                        source={getVodEmbed(stream.platform, stream.vodUrl!)}
                        title={i18n.t("match:stream.watchReplay")}
                        platform={stream.platform}
                        isPlaying={isPlaying}
                        onPlayClick={onPlay}
                    />
                ) : (
                    <PendingReplay channelUrl={stream.channelUrl} />
                )}
            </div>

            {/* Owner controls */}
            {isMine && (
                <>
                    <div className="h-px mx-4" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }} />
                    <div className="px-4 pt-3 pb-4 flex flex-col gap-2.5">
                        {live && (
                            <button
                                type="button"
                                onClick={onEnd}
                                disabled={submitting}
                                className="h-11 rounded-2xl flex flex-row items-center justify-center gap-1.5 hover:opacity-80 transition-opacity disabled:opacity-60"
                                style={{
                                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                    border: '1px solid rgba(239, 68, 68, 0.25)',
                                    color: '#FCA5A5',
                                }}
                            >
                                {submitting ? (
                                    <Loader2 size={15} className="animate-spin" />
                                ) : (
                                    <>
                                        <StopCircle size={15} />
                                        <span className="text-[11px] font-semibold uppercase tracking-[1.4px]">{i18n.t("match:stream.endStream")}</span>
                                    </>
                                )}
                            </button>
                        )}
                        {!live && stream.vodPending && (
                            <div
                                className="rounded-2xl p-3 flex flex-col gap-2.5"
                                style={{ backgroundColor: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.05)' }}
                            >
                                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-[1.4px]">
                                    {i18n.t("match:stream.pasteReplayLink")}{' '}</span>
                                <Input
                                    placeholder="https://..."
                                    value={vodInput}
                                    onChange={e => setVodInput(e.target.value)}
                                    autoCapitalize="none"
                                />
                                <Button onClick={onSubmitVod} loading={submitting} disabled={!vodInput.trim()} size="sm">
                                    <span className="text-primary-foreground font-bold">{i18n.t("match:stream.saveReplayLink")}</span>
                                </Button>
                            </div>
                        )}
                        <TwitchHighlighterButton stream={stream} />
                        <button
                            type="button"
                            onClick={onDelete}
                            disabled={submitting}
                            className="flex flex-row items-center justify-center gap-1.5 py-1 text-slate-500 hover:text-slate-300 transition-colors disabled:opacity-60"
                        >
                            <Trash2 size={12} />
                            <span className="text-[10px] font-bold uppercase tracking-[1.2px]">{i18n.t("match:stream.deleteStream")}</span>
                        </button>
                    </div>
                </>
            )}
            {!isMine && <div className="h-1" />}
        </div>
    );
}

/**
 * Deep-link to the streamer's Twitch Highlighter for THIS archive VOD. Twitch has no public API to
 * create highlights, but the Highlighter web tool accepts a video id in its URL. Visible only when
 * the stream has an Ended archive URL with an extractable video id.
 */
function TwitchHighlighterButton({ stream }: { stream: MatchStream }) {
    useTranslation();
    if (stream.platform !== SocialType.Twitch || stream.status !== MatchStreamStatus.Ended) return null;
    if (!stream.vodUrl) return null;

    const videoId = stream.vodUrl.match(/twitch\.tv\/videos\/(\d+)/)?.[1];
    if (!videoId) return null;

    const channel = (stream.channelHandle || '').trim().replace(/^@/, '');
    if (!channel) return null;

    const url = `https://www.twitch.tv/${channel}/manager/content/video-producer/highlighter/${videoId}`;
    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-row items-center justify-center gap-2 py-2.5 rounded-2xl hover:opacity-80 transition-opacity"
            style={{ backgroundColor: withAlpha('#9146FF', 0.1), border: `1px solid ${withAlpha('#9146FF', 0.25)}`, color: '#A472FF' }}
        >
            <Bookmark size={13} />
            <span className="text-[11px] font-semibold uppercase tracking-widest">{i18n.t("match:stream.makeReplayPermanent")}</span>
        </a>
    );
}

function PendingReplay({ channelUrl }: { channelUrl?: string | null }) {
    useTranslation();
    return (
        <div
            className="rounded-2xl border border-white/[0.06] bg-background-deep flex flex-col items-center justify-center px-5"
            style={{ aspectRatio: '16 / 9' }}
        >
            <span className="w-12 h-12 rounded-2xl bg-yellow-500/10 flex items-center justify-center mb-3" style={{ color: '#EAB308' }}>
                <Hourglass size={22} />
            </span>
            <p className="text-sm font-bold text-white text-center">{i18n.t("match:stream.replayNotAvailable")}</p>
            <p className="text-xs text-slate-500 text-center mt-1">
                {i18n.t("match:stream.replayNotAvailableHint")}{' '}</p>
            {!!channelUrl && (
                <a
                    href={channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 flex flex-row items-center gap-1.5 text-primary hover:opacity-80 transition-opacity"
                >
                    <ExternalLink size={13} />
                    <span className="text-[11px] font-bold uppercase tracking-wider">{i18n.t("match:stream.openChannel")}</span>
                </a>
            )}
        </div>
    );
}

function StartArea({
    savedChannels, platform, setPlatform, handle, setHandle, submitting, forceForm, onForceForm, onStart, onCancel,
}: {
    savedChannels: { platform: SocialType; username: string }[];
    platform?: SocialType;
    setPlatform: (p: SocialType) => void;
    handle: string;
    setHandle: (h: string) => void;
    submitting: boolean;
    forceForm: boolean;
    onForceForm: () => void;
    onStart: (p: SocialType, h?: string) => void;
    onCancel?: () => void;
}) {
    useTranslation();
    const showForm = forceForm || savedChannels.length === 0;

    return (
        <div className="flex flex-col gap-3">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">{i18n.t("match:stream.streamThisMatch")}</p>

            {DISABLED_STREAMING_PLATFORMS.length > 0 && (
                <div className="flex flex-row items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/[0.08] border border-amber-500/20">
                    <Info size={14} style={{ color: '#FBBF24' }} className="shrink-0" />
                    <p className="text-[11px] text-amber-300/90 flex-1">
                        {DISABLED_STREAMING_PLATFORMS.map(p => getPlatformMeta(p).name).join(', ')} {' '}{i18n.t("web:copy.streamUnavailable")}{' '}</p>
                </div>
            )}

            {!showForm ? (
                <div className="flex flex-col gap-3">
                    {savedChannels.map(c => {
                        const meta = getPlatformMeta(c.platform);
                        return (
                            <button
                                key={`${c.platform}-${c.username}`}
                                type="button"
                                disabled={submitting}
                                onClick={() => onStart(c.platform, c.username)}
                                className="flex flex-row items-center gap-3 p-4 rounded-2xl bg-card border border-white/[0.06] text-left hover:bg-white/[0.04] transition-colors disabled:opacity-60"
                            >
                                <span
                                    className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center"
                                    style={{ backgroundColor: withAlpha(meta.color, 0.1) }}
                                >
                                    <PlatformIcon platform={c.platform} size={20} color={meta.color} />
                                </span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-sm font-bold text-white">{meta.name}</span>
                                    <span className="block text-xs text-slate-500 truncate">@{c.username}</span>
                                </span>
                                <Play size={24} className="text-primary shrink-0" />
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={onForceForm}
                        className="flex flex-row items-center justify-center gap-2 py-3 text-slate-500 hover:text-slate-300 transition-colors"
                    >
                        <Plus size={16} />
                        <span className="text-xs font-bold uppercase tracking-wider">{i18n.t("match:stream.useAnotherChannel")}</span>
                    </button>
                </div>
            ) : (
                <div className="p-4 rounded-2xl bg-card border border-white/[0.06] flex flex-col gap-3">
                    <SelectInput placeholder={i18n.t("match:stream.selectPlatform")} options={platformOptions} value={platform} onSelect={setPlatform} />
                    {platform !== undefined && (
                        <Input
                            placeholder={i18n.t("match:stream.yourChannelHandle")}
                            value={handle}
                            onChange={e => setHandle(e.target.value)}
                            autoCapitalize="none"
                        />
                    )}
                    <Button
                        onClick={() => platform !== undefined && onStart(platform, handle)}
                        loading={submitting}
                        disabled={platform === undefined || !handle.trim()}
                    >
                        <span className="flex flex-row items-center gap-2 text-primary-foreground font-bold">
                            <Video size={16} />
                            {i18n.t("match:stream.goLive")}{' '}</span>
                    </Button>
                    {!!onCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            className="flex items-center justify-center py-1 text-slate-500 hover:text-slate-300 transition-colors"
                        >
                            <span className="text-xs font-bold uppercase tracking-wider">{i18n.t("common:cancel")}</span>
                        </button>
                    )}
                </div>
            )}

            <p className="text-[11px] text-slate-500 px-1">
                {i18n.t("match:stream.channelSavedHint")}{' '}</p>
        </div>
    );
}
