import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, ChevronUp, Circle, Hourglass, Loader2, RefreshCw, ShieldCheck, ShieldHalf, Smartphone, Users, VideoOff, XCircle } from 'lucide-react';
import { dateLocale } from '../../i18n';
import { VERIFICATION_FAILED, isVerified } from '../../lib/resultVerification';
import type { VerificationDeviceAccount, VerificationPanel, VerificationRecord } from '../../lib/resultVerification';
import { gameIsVerified, verificationGameKey } from '../../lib/verificationGames';
import type { VerificationSlot } from '../../lib/verificationGames';
import { seriesBlockLabel } from '../../lib/series';
import { cn, parseUtcDate } from '../../lib/utils';
import type { EvidenceItem } from '../../lib/evidence';
import { EvidenceThumb } from './EvidenceThumb';
import { PlayerAvatar } from '../ui/PlayerAvatar';

const sameId = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** "00:42:18", with the date in front whenever it is not today — seconds matter on a record like this. */
function formatVerificationStamp(value?: string | null, withSeconds = true): string {
    if (!value) return '';
    const d = parseUtcDate(value);
    if (isNaN(d.getTime())) return '';
    const time = d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', ...(withSeconds ? { second: '2-digit' } : {}), hour12: false });
    if (d.toDateString() === new Date().toDateString()) return time;
    return `${d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })} ${time}`;
}

function formatClipDuration(ms?: number | null): string | null {
    if (!ms || ms <= 0) return null;
    const total = Math.round(ms / 1000);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function deviceLine(record: VerificationRecord, t: (key: string, options?: any) => string): string | null {
    const device = record.device;
    if (!device) return null;
    const os = device.platform === 'ios' ? 'iOS' : device.platform === 'android' ? 'Android' : device.platform;
    return [
        device.deviceModel,
        device.osVersion ? `${os} ${device.osVersion}` : os,
        device.appVersion ? t('verification.appVersion', { version: device.appVersion }) : null,
    ].filter(Boolean).join(' · ');
}

/**
 * What an organizer has to look at in a proof, carried up to every level of the card so a green time
 * never hides it: another account was on the phone first ('danger' — maybe someone else played), or
 * any other flag ('warning'). Only an organizer's panel carries flags and device details.
 */
type Concern = 'danger' | 'warning';
const CONCERN_TEXT: Record<Concern, string> = { danger: 'text-destructive', warning: 'text-warning' };
const CONCERN_PILL: Record<Concern, string> = { danger: 'bg-destructive/10 border-destructive/35 text-destructive', warning: 'bg-warning/10 border-warning/35 text-warning' };
const CONCERN_DOT: Record<Concern, string> = { danger: 'bg-destructive', warning: 'bg-warning' };

function recordConcern(record: VerificationRecord): Concern | null {
    if (!isVerified(record)) return null;
    if (record.device?.otherAccounts.some(account => account.cameFirst)) return 'danger';
    if (record.flags.length > 0 || (record.device?.otherAccountsOnDevice ?? 0) > 0) return 'warning';
    return null;
}

function worstConcern(concerns: (Concern | null)[]): Concern | null {
    return concerns.includes('danger') ? 'danger' : concerns.includes('warning') ? 'warning' : null;
}

/** The organizer's cue on the card's header: a triangle and "Review", in the worst concern's colour. */
function ReviewPill({ concern }: { concern: Concern }) {
    const { t } = useTranslation('match');
    return (
        <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold', CONCERN_PILL[concern])}>
            <AlertTriangle size={12} />{t('verification.review')}
        </span>
    );
}

/** One ✓ line of the record: what was proven, and the fact behind it. */
function CheckLine({ ok, label, value }: { ok: boolean; label: string; value?: string | null }) {
    return (
        <div className="flex items-start gap-2">
            {ok ? <CheckCircle2 size={14} className="mt-px shrink-0 text-primary" /> : <Circle size={14} className="mt-px shrink-0 text-ink-5" />}
            <div className="min-w-0 flex-1">
                <p className={cn('text-xs font-semibold', ok ? 'text-ink-2' : 'text-ink-4')}>{label}</p>
                {!!value && <p className="mt-0.5 whitespace-pre-line text-[11px] text-ink-4">{value}</p>}
            </div>
        </div>
    );
}

/**
 * The accounts behind "shared phone", for an organizer. One that was on the phone before the player
 * who verified is the phone's likeliest owner — and so, possibly, whoever actually played — which is
 * the case this exists for, so it is said first and in plain words. Names open the profile.
 */
function OtherAccountsOnPhone({ record, onOpenProfile }: { record: VerificationRecord; onOpenProfile?: (userId: string) => void }) {
    const { t } = useTranslation('match');
    const accounts = record.device?.otherAccounts ?? [];
    if (accounts.length === 0) return null;
    const nameOf = (account: VerificationDeviceAccount) => account.username || t('verification.unknownAccount');
    const first = accounts.find(account => account.cameFirst);

    return (
        <div className={cn('mt-3 rounded-lg border px-3 py-2.5', first ? 'border-destructive/30 bg-destructive/[0.05]' : 'border-warning/30 bg-warning/[0.05]')}>
            <p className={cn('flex items-center gap-1.5 text-xs font-semibold', first ? 'text-destructive' : 'text-warning')}>
                {first ? <AlertTriangle size={13} /> : <Users size={13} />}
                {first ? t('verification.possiblyPlayedBy', { name: nameOf(first) }) : t('verification.otherAccountsTitle')}
            </p>
            {!!first && <p className="mt-1 text-[11px] leading-4 text-ink-3">{t('verification.accountCameFirst', { name: nameOf(first), player: record.username })}</p>}
            <div className="mt-1.5">
                {accounts.map(account => {
                    const canOpen = !!onOpenProfile && !!account.userId;
                    return (
                        <button
                            key={account.userId}
                            type="button"
                            onClick={canOpen ? () => onOpenProfile!(account.userId) : undefined}
                            disabled={!canOpen}
                            className="flex w-full items-center gap-2 rounded-md py-1 text-left enabled:hover:bg-ink/[0.03]"
                        >
                            <PlayerAvatar src={account.avatarUrl ?? undefined} name={nameOf(account)} size="sm" className="rounded-lg" />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-semibold text-ink-2">{nameOf(account)}</span>
                                {!!account.firstSeenOn && (
                                    <span className="block truncate text-[11px] text-ink-4">{t('verification.onPhoneSince', { date: formatVerificationStamp(account.firstSeenOn, false) })}</span>
                                )}
                            </span>
                            {canOpen && <ChevronRight size={13} className="shrink-0 text-ink-4" />}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * The full record, as an organizer reads it: the recording, the biometric proof and the device — the
 * checklist the whole feature exists to produce — plus the flags worth a second look.
 */
function RecordDetails({ record, showFlags, onPreview, onOpenProfile }: {
    record: VerificationRecord;
    showFlags: boolean;
    onPreview: (item: EvidenceItem) => void;
    onOpenProfile?: (userId: string) => void;
}) {
    const { t } = useTranslation('match');
    const evidenceValue = [
        formatClipDuration(record.evidenceDurationMs),
        record.recordedOn ? t('verification.recordedAt', { time: formatVerificationStamp(record.recordedOn, false) }) : null,
    ].filter(Boolean).join(' · ');
    const device = record.device;
    const deviceExtras = device
        ? [
            device.firstSeenOn ? t('verification.firstSeen', { date: formatVerificationStamp(device.firstSeenOn, false) }) : null,
            // Just the count when the names are not there to say it (a server from before the names).
            device.otherAccountsOnDevice > 0 && device.otherAccounts.length === 0
                ? t('verification.otherAccounts', { count: device.otherAccountsOnDevice })
                : null,
        ].filter(Boolean).join(' · ')
        : '';

    return (
        <div className="mt-3 pl-10">
            <div className="flex gap-3">
                {record.evidence ? (
                    <EvidenceThumb item={record.evidence} width={72} height={96} onClick={() => onPreview(record.evidence!)} />
                ) : (
                    <span className="flex h-24 w-[72px] shrink-0 flex-col items-center justify-center rounded-xl border border-ink/5 bg-ink/[0.03] px-1 text-ink-4">
                        <VideoOff size={16} />
                        {record.evidenceExpired && <span className="mt-1 text-center text-[9px] font-semibold">{t('verification.recordingRemoved')}</span>}
                    </span>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                    <CheckLine ok={!!record.evidence || record.evidenceExpired} label={t('verification.checkEvidence')} value={evidenceValue || null} />
                    <CheckLine ok={record.biometricVerified} label={t('verification.checkBiometric')} value={formatVerificationStamp(record.biometricVerifiedOn)} />
                    {!!device && <CheckLine ok label={t('verification.checkDevice')} value={[deviceLine(record, t), deviceExtras].filter(Boolean).join('\n')} />}
                </div>
            </div>
            {showFlags && <OtherAccountsOnPhone record={record} onOpenProfile={onOpenProfile} />}
            {showFlags && record.flags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                    {record.flags.map(flag => (
                        <span key={flag} className="inline-flex items-center gap-1 rounded-md border border-warning/30 bg-warning/[0.08] px-2 py-0.5 text-[11px] font-semibold text-warning">
                            <AlertTriangle size={11} />{t(`verification.flag.${flag}`)}
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}

/** A player's line: who, and whether they have verified. Opens the full record from the name. */
function PlayerRow({ record, showFlags, onPreview, onOpenProfile }: {
    record: VerificationRecord;
    showFlags: boolean;
    onPreview: (item: EvidenceItem) => void;
    onOpenProfile?: (userId: string) => void;
}) {
    const { t } = useTranslation('match');
    const verified = isVerified(record);
    const concern = showFlags ? recordConcern(record) : null;
    const [expanded, setExpanded] = useState(false);
    const pill = concern ? CONCERN_PILL[concern] : verified ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-ink/[0.03] border-ink/10 text-ink-4';

    return (
        <div className="py-2">
            <div className="flex items-center gap-2.5">
                <button type="button" onClick={onOpenProfile ? () => onOpenProfile(record.userId) : undefined} disabled={!onOpenProfile} className="shrink-0 rounded-lg enabled:hover:opacity-80">
                    <PlayerAvatar src={record.avatarUrl ?? undefined} name={record.username || '?'} size="sm" className="rounded-lg" />
                </button>
                <button
                    type="button"
                    onClick={verified ? () => setExpanded(open => !open) : onOpenProfile ? () => onOpenProfile(record.userId) : undefined}
                    disabled={!verified && !onOpenProfile}
                    aria-expanded={verified ? expanded : undefined}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md text-left enabled:hover:bg-ink/[0.02]"
                >
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-2">{record.username}</span>
                    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums', pill)}>
                        {concern ? <AlertTriangle size={11} /> : verified ? <ShieldCheck size={11} /> : <ShieldHalf size={11} />}
                        {verified ? formatVerificationStamp(record.verifiedOn, false) : t('verification.notVerified')}
                    </span>
                    {verified && (expanded ? <ChevronUp size={14} className="shrink-0 text-ink-4" /> : <ChevronDown size={14} className="shrink-0 text-ink-4" />)}
                </button>
            </div>
            {verified && expanded && <RecordDetails record={record} showFlags={showFlags} onPreview={onPreview} onOpenProfile={onOpenProfile} />}
        </div>
    );
}

/** One game's proofs: both players, then (organizer only) the attempts that failed. */
function GameRecords({ panel, records, mine, currentUserId, onPreview, onOpenProfile }: {
    panel: VerificationPanel;
    records: VerificationRecord[];
    mine: VerificationRecord | null;
    currentUserId?: string | null;
    onPreview: (item: EvidenceItem) => void;
    onOpenProfile?: (userId: string) => void;
}) {
    const { t } = useTranslation('match');
    // The viewer's own record may contain more detail than the row in records.
    const players = records
        .filter(record => record.status !== VERIFICATION_FAILED)
        .map(record => mine && sameId(record.userId, currentUserId) ? mine : record);
    if (isVerified(mine) && !players.some(record => sameId(record.userId, mine!.userId))) players.push(mine!);
    const failedAttempts = records.filter(record => record.status === VERIFICATION_FAILED);

    return (
        <>
            {players.length > 0 && (
                <div className="divide-y divide-ink/[0.06]">
                    {players.map(record => (
                        <PlayerRow key={record.userId} record={record} showFlags={panel.isManager} onPreview={onPreview} onOpenProfile={onOpenProfile} />
                    ))}
                </div>
            )}
            {panel.isManager && failedAttempts.length > 0 && (
                <div className="mt-2 border-t border-ink/[0.06] pt-3">
                    <p className="mb-1.5 text-xs font-semibold text-destructive">{t('verification.failedAttempts', { n: failedAttempts.length })}</p>
                    {failedAttempts.map(attempt => (
                        <p key={attempt.id ?? attempt.startedOn ?? attempt.userId} className="flex items-start gap-2 py-0.5 text-[11px] text-ink-3">
                            <XCircle size={13} className="mt-px shrink-0 text-destructive" />
                            {t('verification.failedAttempt', { name: attempt.username, time: formatVerificationStamp(attempt.startedOn), device: deviceLine(attempt, t) || '—' })}
                        </p>
                    ))}
                </div>
            )}
        </>
    );
}

/** The players of a game, with the viewer's own record — which can say more — in place of their row. */
function gamePlayers(slot: VerificationSlot, currentUserId?: string | null): VerificationRecord[] {
    const players = slot.records
        .filter(record => record.status !== VERIFICATION_FAILED)
        .map(record => slot.mine && sameId(record.userId, currentUserId) ? slot.mine : record);
    if (isVerified(slot.mine) && !players.some(record => sameId(record.userId, slot.mine!.userId))) players.push(slot.mine!);
    return players;
}

type Tone = 'primary' | 'warning' | 'muted' | 'neutral';
const TONE_TEXT: Record<Tone, string> = { primary: 'text-primary', warning: 'text-warning', muted: 'text-ink-4', neutral: 'text-ink-2' };

/** What one game says to the viewer: who has proven it, and whether anything is left for them. */
interface GameState {
    players: VerificationRecord[];
    notPlayed: boolean;
    /** Every player has proven it — the only state that reads as "verified". */
    everyone: boolean;
    /** A game the result needs that the viewer still owes: their own proof, or as an organizer anyone's. */
    needsViewer: boolean;
    status: string;
    statusTone: Tone;
    /** The tile's colour: green once the viewer's part is done, amber while they owe it. */
    tone: Tone;
    concern: Concern | null;
    /** That concern in a few words: who may have played, or the flags raised. */
    concernText: string | null;
}

function describeGame(slot: VerificationSlot, byBothPlayers: boolean, currentUserId: string | null | undefined, isManager: boolean, t: (key: string, options?: any) => string): GameState {
    const notPlayed = slot.role === 'notPlayed';
    const players = gamePlayers(slot, currentUserId);
    const verifiedPlayers = players.filter(isVerified);
    const everyone = !notPlayed && players.length > 0 && verifiedPlayers.length === players.length;
    const some = !notPlayed && !everyone && verifiedPlayers.length > 0;
    const viewerDone = byBothPlayers ? everyone : isVerified(slot.mine);
    const needsViewer = !notPlayed && !viewerDone && slot.role === 'required';
    const status = notPlayed ? t('verification.notPlayed')
        : everyone ? t(players.length > 1 ? 'verification.gameVerifiedByBoth' : 'verification.gameVerified')
            : some ? t('verification.gameVerifiedBy', { name: verifiedPlayers.map(player => player.username).join(', ') })
                : slot.role === 'optional' ? t('verification.ifPlayed')
                    : t('verification.gameNotVerified');
    const tone: Tone = everyone || (some && viewerDone) ? 'primary' : needsViewer ? 'warning' : notPlayed || slot.role === 'optional' ? 'muted' : 'neutral';
    const statusTone: Tone = everyone ? 'primary' : some ? 'neutral' : needsViewer ? 'warning' : 'muted';
    const concern = isManager ? worstConcern(players.map(recordConcern)) : null;
    const firstAccount = players.flatMap(player => player.device?.otherAccounts ?? []).find(account => account.cameFirst);
    const concernText = concern === 'danger' && firstAccount
        ? t('verification.possiblyPlayedBy', { name: firstAccount.username || t('verification.unknownAccount') })
        : concern
            ? [...new Set(players.flatMap(player => recordConcern(player) ? player.flags : []))]
                .map(flag => t(`verification.flag.${flag}`)).join(', ') || t('verification.flag.sharedDevice')
            : null;
    return { players, notPlayed, everyone, needsViewer, status, statusTone, tone, concern, concernText };
}

const TILE_TONE: Record<Tone, string> = {
    primary: 'border-primary/40 bg-primary/[0.08]',
    warning: 'border-warning/45 bg-warning/[0.08]',
    muted: 'border-ink/10 bg-transparent',
    neutral: 'border-ink/15 bg-ink/[0.03]',
};

/** One game in the strip: its number, a dot per player (green once they have proven it), its state colour. */
function GameTile({ slot, state, selected, onClick }: { slot: VerificationSlot; state: GameState; selected: boolean; onClick: () => void }) {
    const { t } = useTranslation('match');
    const label = t('series.gameN', { n: slot.gameNumber });
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={selected}
            aria-label={`${slot.seriesNumber > 1 ? `${seriesBlockLabel(slot.seriesNumber)}, ` : ''}${label}, ${state.status}${state.concernText ? `, ${state.concernText}` : ''}`}
            title={`${label} · ${state.status}${state.concernText ? ` · ${state.concernText}` : ''}`}
            className={cn(
                'relative flex h-[52px] w-12 flex-col items-center justify-center rounded-lg border transition-colors hover:border-ink/30',
                selected ? 'border-ink/60 bg-ink/[0.06] ring-1 ring-ink/20' : TILE_TONE[state.tone],
                // A game that may never be played is drawn as a placeholder.
                slot.role === 'optional' && !selected && 'border-dashed',
                state.notPlayed && !selected && 'opacity-45',
            )}
        >
            {state.concern && <AlertTriangle size={11} className={cn('absolute right-1 top-1', CONCERN_TEXT[state.concern])} />}
            <span className={cn('text-[15px] font-semibold tabular-nums', TONE_TEXT[state.tone])}>{slot.gameNumber}</span>
            {!state.notPlayed && state.players.length > 0 && (
                <span className="mt-1 flex gap-[3px]">
                    {state.players.map(player => {
                        const playerConcern = state.concern ? recordConcern(player) : null;
                        return <span key={player.userId} className={cn('h-[5px] w-[5px] rounded-full', !isVerified(player) ? 'bg-ink/20' : playerConcern ? CONCERN_DOT[playerConcern] : 'bg-primary')} />;
                    })}
                </span>
            )}
        </button>
    );
}

/**
 * Result verification inside the match modal, read-only on the web: proofs are recorded with the phone,
 * so this shows them. A series is a strip of game tiles grouped by block, and the game clicked opens
 * below it; one game to prove (a Bo1, or a server from before per-game proofs) keeps a single list.
 * An organizer sees each proof in full — recording, biometric, device — and what to look at twice.
 * Web port of gamehubz-mobile/src/components/match/ResultVerificationCard.tsx.
 */
export function ResultVerificationCard({ panel, loading, failed, onRefresh, onPreview, slots, currentUserId, onOpenProfile }: {
    panel?: VerificationPanel | null;
    loading: boolean;
    failed: boolean;
    onRefresh: () => void;
    onPreview: (item: EvidenceItem) => void;
    /** The panel's games read against the result in view (buildVerificationSlots); null until it loads. */
    slots?: VerificationSlot[] | null;
    currentUserId?: string | null;
    onOpenProfile?: (userId: string) => void;
}) {
    const { t } = useTranslation('match');
    const { t: tw } = useTranslation('web');
    const { t: tc } = useTranslation('common');
    const [selection, setSelection] = useState<{ scope: string; key: string | null } | null>(null);

    const perGame = !!panel && !!slots && panel.games.length > 0 && slots.length > 1;
    const single = panel && panel.games.length > 0 ? slots?.[0] ?? null : null;
    // A tournament that no longer requires verification still shows what was verified while it did.
    const hasAnyRecord = !!panel && (panel.games.length > 0
        ? panel.games.some(game => game.records.some(record => record.id))
        : panel.records.some(record => record.id));
    if (panel && !panel.required && !hasAnyRecord) return null;

    // The player counts their own proofs — an organizer who plays the match too; anyone else watching, both players'.
    const viewerPlays = !!panel && (panel.isParticipant ?? (!panel.isManager && (slots ?? []).some(slot => slot.records.some(record => sameId(record.userId, currentUserId)))));
    const byBothPlayers = !viewerPlays;
    const states = new Map((slots ?? []).map(slot => [verificationGameKey(slot), describeGame(slot, byBothPlayers, currentUserId, !!panel?.isManager, t)]));
    const required = (slots ?? []).filter(slot => slot.role === 'required');
    const verifiedCount = required.filter(slot => gameIsVerified(slot, byBothPlayers)).length;
    const allVerified = required.length > 0 && verifiedCount === required.length;

    // What the header flags: the worst concern in any game (organizer only).
    const singleRecords = single ? single.records : panel?.records ?? [];
    const concern = panel?.isManager
        ? perGame ? worstConcern([...states.values()].map(state => state.concern)) : worstConcern(singleRecords.map(recordConcern))
        : null;
    // A player who still owes a proof is sent to the phone: the web shows proofs, it does not record them.
    const singleMine = single ? single.mine : panel?.mine ?? null;
    const owesProof = !!panel && viewerPlays && panel.required && (perGame
        ? required.some(slot => !isVerified(slot.mine) && slot.canVerify)
        : (single ? single.canVerify : panel.canVerify) && !isVerified(singleMine));

    const scope = panel ? `${panel.matchId}:${currentUserId}:${(slots ?? []).map(slot => `${verificationGameKey(slot)}=${slot.mine?.id ?? ''}`).join(',')}` : '';
    const openKey = selection?.scope === scope ? selection.key : null;
    const open = perGame && openKey ? slots!.find(slot => verificationGameKey(slot) === openKey) ?? null : null;
    const openState = open ? states.get(verificationGameKey(open)) ?? null : null;
    const blocks = perGame
        ? [...new Set(slots!.map(slot => slot.seriesNumber))].map(seriesNumber => ({ seriesNumber, slots: slots!.filter(slot => slot.seriesNumber === seriesNumber) }))
        : [];

    return (
        <section className="mb-5 rounded-xl border border-ink/10 bg-ink/[0.03] p-4">
            <div className="flex items-center gap-2">
                {allVerified || (!perGame && isVerified(singleMine))
                    ? <ShieldCheck size={18} className="shrink-0 text-primary" />
                    : <ShieldHalf size={18} className={cn('shrink-0', required.length > 0 ? 'text-warning' : 'text-ink-4')} />}
                <h3 className="flex-1 font-semibold text-ink">{t('verification.title')}</h3>
                {concern && <ReviewPill concern={concern} />}
                <button type="button" onClick={onRefresh} aria-label={failed ? tc('retry') : tw('refresh')} title={failed ? tc('retry') : tw('refresh')} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-4 transition-colors hover:bg-ink/[0.05] hover:text-ink">
                    <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
                </button>
            </div>

            {loading && !panel ? <Loader2 className="mt-3 animate-spin text-primary" /> : failed && !panel ? (
                <p role="alert" className="mt-3 text-sm text-destructive">{t('verification.genericFailed')}</p>
            ) : panel ? <>
                {viewerPlays && panel.required && panel.phoneApprovalPending && (
                    <p className="mt-3 flex items-center gap-2 text-sm font-medium text-warning"><Hourglass size={15} />{t('verification.phoneApprovalPending')}</p>
                )}
                {owesProof && !panel.phoneApprovalPending && (
                    <p className="mt-3 flex items-start gap-2 text-sm text-warning"><Smartphone size={15} className="mt-0.5 shrink-0" />{tw('verification.mobileRequired')}</p>
                )}

                {perGame ? <>
                    {required.length > 0 && (
                        <p aria-live="polite" className={cn('mt-2 text-xs font-semibold', allVerified ? 'text-primary' : 'text-ink-3')}>
                            {t(byBothPlayers ? 'verification.gamesProgressManager' : 'verification.gamesProgress', { verified: verifiedCount, total: required.length })}
                        </p>
                    )}
                    {/* The games, by block; block names only matter once there is more than one. */}
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
                        {blocks.map(block => (
                            <div key={block.seriesNumber}>
                                {blocks.length > 1 && <p className="mb-1.5 text-[11px] font-semibold text-ink-4">{seriesBlockLabel(block.seriesNumber)}</p>}
                                <div className="flex gap-1.5">
                                    {block.slots.map(slot => {
                                        const key = verificationGameKey(slot);
                                        const selected = key === openKey;
                                        return <GameTile key={key} slot={slot} state={states.get(key)!} selected={selected} onClick={() => setSelection({ scope, key: selected ? null : key })} />;
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* The open game: its state and score, then its players. */}
                    {open && openState && (
                        <div className={cn(
                            'mt-3 rounded-lg border px-3 pb-2 pt-3',
                            openState.everyone ? 'border-primary/25 bg-primary/[0.03]' : openState.needsViewer ? 'border-warning/30 bg-warning/[0.03]' : 'border-ink/[0.08] bg-card',
                        )}>
                            <button type="button" onClick={() => setSelection({ scope, key: null })} aria-expanded className="flex w-full items-start gap-2.5 text-left">
                                <span className="min-w-0 flex-1">
                                    {blocks.length > 1 && <span className="block text-[11px] font-semibold text-ink-4">{seriesBlockLabel(open.seriesNumber)}</span>}
                                    <span className="block text-sm font-semibold text-ink">{t('series.gameN', { n: open.gameNumber })}</span>
                                    <span className={cn('mt-0.5 block truncate text-xs font-medium', TONE_TEXT[openState.statusTone])}>{openState.status}</span>
                                    {!!openState.concern && !!openState.concernText && (
                                        <span className={cn('mt-1 flex items-center gap-1 text-xs font-semibold', CONCERN_TEXT[openState.concern])}>
                                            <AlertTriangle size={12} className="shrink-0" /><span className="truncate">{openState.concernText}</span>
                                        </span>
                                    )}
                                </span>
                                {!!open.score && <span className="stat-figure text-lg text-ink-2">{open.score.homeScore} : {open.score.awayScore}</span>}
                                <ChevronUp size={16} className="mt-0.5 shrink-0 text-ink-4" />
                            </button>
                            <div className="mt-2">
                                <GameRecords panel={panel} records={open.records} mine={open.mine} currentUserId={currentUserId} onPreview={onPreview} onOpenProfile={onOpenProfile} />
                            </div>
                        </div>
                    )}
                </> : (
                    <div className="mt-3">
                        <GameRecords panel={panel} records={singleRecords} mine={singleMine} currentUserId={currentUserId} onPreview={onPreview} onOpenProfile={onOpenProfile} />
                    </div>
                )}
            </> : null}
        </section>
    );
}
