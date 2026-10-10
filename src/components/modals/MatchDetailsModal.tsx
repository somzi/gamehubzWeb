import { dateLocale } from '../../i18n';
import { useQuery } from '@tanstack/react-query';
import { MatchCheckInPanel, type MatchCheckInState } from '../match/MatchCheckInPanel';
import { MatchInsightsPanel } from '../match/MatchInsightsPanel';
import { ResultVerificationCard } from '../match/ResultVerificationCard';
import { fetchVerificationPanel } from '../../lib/resultVerification';
import { buildVerificationSlots, verificationBlocksReport as proofsMissing } from '../../lib/verificationGames';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    AlertCircle,
    Bell,
    BellOff,
    CloudUpload,
    Images,
    Loader2,
    MessagesSquare,
    Pencil,
    Plus,
    SkipForward,
    Trash2,
    X,
    Zap,
} from 'lucide-react';
import { HourlyAvailabilityPicker } from '../match/HourlyAvailabilityPicker';
import { MatchTimingStrip } from '../match/MatchTimingStrip';
import { PlayerIdentity, hasNickname } from '../match/PlayerIdentity';
import { EvidenceSection } from '../match/EvidenceSection';
import { EvidenceThumb } from '../match/EvidenceThumb';
import { EvidencePreviewModal } from '../match/EvidencePreviewModal';
import { PendingEvidenceStrip } from '../match/PendingEvidenceStrip';
import { MatchChatPanel } from '../match/MatchChatPanel';
import { MatchStreamPanel } from '../match/MatchStreamPanel';
import { AdminHelpSection } from '../match/AdminHelpSection';
import { AdminAvailabilityPanel } from '../match/AdminAvailabilityPanel';
import type { AdminAvailability } from '../match/AdminAvailabilityPanel';
import { SeriesScoreEntry } from '../match/SeriesScoreEntry';
import { SeriesBreakdown } from '../match/SeriesBreakdown';
import { ConfirmationModal } from './ConfirmationModal';
import { MatchStreamStatus } from '../../types/stream';
import type { MatchStream } from '../../types/stream';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { API_BASE_URL, ENDPOINTS, authenticatedFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useMatchChatMute } from '../../hooks/useMatchChatMute';
import { MAX_FILE_SIZE, formatFileSize } from '../../lib/image';
import {
    EVIDENCE_ACCEPT,
    MAX_VIDEO_DURATION_SECONDS,
    MAX_VIDEO_SIZE,
    chunkEvidenceForUpload,
    evidenceItemsFrom,
    isImageWithinLimit,
    normalizeEvidenceItems,
    prepareEvidenceForUpload,
    releasePreparedEvidence,
} from '../../lib/evidence';
import type { EvidenceItem, PreparedEvidence } from '../../lib/evidence';
import { useMinWidth } from '../../hooks/useMediaQuery';
import { cn, formatDateTimeShort, parseUtcDate } from '../../lib/utils';
import { MatchStage } from '../../types/tournament';
import { normalizeBestOf, normalizeCondition, seriesGamesFrom } from '../../lib/series';
import type { SeriesFormat, SeriesGame, SeriesOutcome } from '../../lib/series';

export type MatchStatus = 'pending_availability' | 'scheduled' | 'ready_phase' | 'completed';

export interface MatchResultDetailDto extends MatchCheckInState {
    requireMatchCheckIn?: boolean;
    checkInGraceMinutes?: number | null;
    requireResultVerification?: boolean;
    hasVerificationRecords?: boolean;
    /**
     * Tournament setting: a participant may mark the match as agreed outside the app. Off = the
     * shortcut is hidden and the time has to come from the availability calendar.
     */
    allowScheduleOutsideApp?: boolean;
    /**
     * Tournament setting: a player's chat stays shut until their side has set availability. Whether
     * that applies to the viewer is the chat panel's question to the server.
     */
    requireAvailabilityForChat?: boolean;
    /**
     * Backend MatchStatus (1 Pending / 2 Scheduled / 3 Live / 4 Completed / 5 NoShow /
     * 6 TieBreakRequired). Optional — older backends don't send it; used to detect a settled match
     * (Completed or NoShow) when the modal was opened from a deep link with no bracket context.
     */
    status?: number;
    /** Collapsed display name (nickname when set, username otherwise) — what older backends send. */
    homeUser: string;
    homeUserId: string;
    awayUser: string;
    awayUserId: string;
    /**
     * Username and in-game nickname kept apart so both can be shown and told apart. Absent on older
     * backends — the render falls back to homeUser/awayUser.
     */
    homeUsername?: string;
    awayUsername?: string;
    homeNickname?: string | null;
    awayNickname?: string | null;
    homeUserScore: number;
    awayUserScore: number;
    evidences: string[];
    /** Typed evidence. Absent on an older API, in which case `evidences` is read as images. */
    evidenceItems?: EvidenceItem[];
    hubOwnerId?: string;
    scheduledTime?: string;
    homeUserAvatarUrl?: string;
    HomeUserAvatarUrl?: string;
    awayUserAvatarUrl?: string;
    AwayUserAvatarUrl?: string;
    requireResultApproval?: boolean;
    proposedHomeScore?: number | null;
    proposedAwayScore?: number | null;
    proposedByUserId?: string | null;
    adminHelpRequested?: boolean;
    adminHelpRequestedByUserId?: string | null;
    /** Series format for this match, already resolved server-side against the tournament default. */
    bestOf?: number;
    tiebreakBestOf?: number | null;
    seriesWinCondition?: number | string | null;
    /** Games played, main series first then any tiebreak replay. */
    games?: SeriesGame[] | null;
    proposedGames?: SeriesGame[] | null;
    /** True only for solo knockout, where a level series is replayed rather than standing as a draw. */
    allowsTieBreak?: boolean;
    /**
     * True when this match is one game of a team tie (resolved out of the parent team-match DTO).
     * Drives the team-aware double-walkover copy.
     */
    isTeamSub?: boolean;
}

/** Whether one side of a fixture submitted availability, for the Schedule tab's alert dot. */
const sideAnswered = (side?: { slots?: string[] | null; hasSubmitted?: boolean }) =>
    side?.hasSubmitted ?? (side?.slots?.length ?? 0) > 0;

interface MatchDetailsModalProps {
    visible: boolean;
    onClose: () => void;
    matchId: string;
    tournamentId: string;
    tournamentName: string;
    roundName: string;
    opponentName: string;
    status: MatchStatus;
    deadline?: string;
    scheduledTime?: string;
    opponentAvailability?: string[];
    myAvailability?: string[];
    /**
     * Optional `freshStructure` argument carries the refreshed bracket the backend returns inline
     * with matchResult mutations so the parent can update its bracket state without a follow-up
     * GET_TOURNAMENT_STRUCTURE_V3 round-trip. Ignored by legacy call sites.
     */
    onMatchUpdate?: (freshStructure?: any) => void;
    home?: { userId: string; username: string; score: number | null };
    away?: { userId: string; username: string; score: number | null };
    evidences?: string[];
    hubOwnerId?: string;
    canManage?: boolean;
    isRoundLocked?: boolean;
    canRevert?: boolean;
    requireResultApproval?: boolean;
    /** MatchStage of this match. Drives the elimination-only Double Walkover action. */
    stage?: number;
    /** Downstream links — a Double Walkover needs somewhere to advance the surviving opponent into. */
    nextMatchId?: string | null;
    nextMatchLoserBracketId?: string | null;
    /** Backend tournament status (4 = Completed). When completed, the chat tab is hidden for everyone. */
    tournamentStatus?: number;
    /**
     * Which tab to show first when the modal opens. Defaults to "match". The tournament details page
     * passes "chat" when an admin enters from the help-requests inbox.
     */
    defaultTab?: 'match' | 'chat';
}

type ActiveTab = 'match' | 'chat' | 'stream' | 'schedule' | 'insights';

/**
 * Web port of gamehubz-mobile/src/components/modals/MatchDetailsModal.tsx.
 *
 * Everything the mobile modal does is here: availability picker, result reporting (single game or
 * game-by-game best-of series with tiebreaks), the approval-proposal flow, edit/delete with the
 * cascade-reopen confirmation, double walkover, evidence (screenshots and clips), admin-help
 * escalation, the organizer's scheduling view, chat (with per-thread mute) and streams.
 *
 * The interaction shape differs where RN and the web genuinely differ: every `Alert.alert`
 * confirmation becomes a `ConfirmationModal` (so the cascade listing is readable rather than
 * squeezed into an alert body), the expo-image-picker becomes a hidden `<input type="file">`, clips
 * are size/duration-checked instead of transcoded (see lib/evidence), and the keyboard-avoidance
 * machinery is dropped — the browser handles that.
 */
export function MatchDetailsModal({
    visible,
    onClose,
    matchId,
    tournamentId,
    tournamentName,
    roundName,
    opponentName,
    status,
    deadline = 'TBD',
    scheduledTime,
    opponentAvailability = [],
    myAvailability = [],
    onMatchUpdate,
    home,
    away,
    evidences,
    hubOwnerId,
    canManage = false,
    isRoundLocked = false,
    canRevert = false,
    requireResultApproval = false,
    stage,
    nextMatchId,
    nextMatchLoserBracketId,
    tournamentStatus,
    defaultTab = 'match',
}: MatchDetailsModalProps) {
    const { user } = useAuth();
    const { t } = useTranslation('match');
    const { t: tCommon } = useTranslation('common');
    const { t: tw } = useTranslation('web');
    const navigate = useNavigate();
    const fetchSequence = useRef(0);
    useEffect(() => { fetchSequence.current++; setMatchDetails(null); }, [matchId]);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Availability state
    const [mySlots, setMySlots] = useState<string[]>(myAvailability);
    const [opponentSlots, setOpponentSlots] = useState<string[]>(opponentAvailability);
    // Both sides named, sent only to a caller who can manage the tournament. Distinct from the pair
    // above, which is relative to whoever is asking and says nothing to a non-participant.
    const [adminAvailability, setAdminAvailability] = useState<AdminAvailability | null>(null);
    const [confirmedTime, setConfirmedTime] = useState<string | undefined>(scheduledTime);
    // Raw backend timestamp behind confirmedTime — the timing strip formats it itself (clock + date
    // on separate lines), which a pre-localized string can't be split back into.
    const [confirmedTimeIso, setConfirmedTimeIso] = useState<string | undefined>(undefined);
    const [currentStatus, setCurrentStatus] = useState<MatchStatus>(status);
    const [localDeadline, setLocalDeadline] = useState<string>(deadline);
    /** The locked chat's "Open calendar": the slot editor opens as soon as the picker is on screen. */
    const [calendarRequested, setCalendarRequested] = useState(false);
    // A request the picker never got to (closed while loading) must not pop the editor next time.
    useEffect(() => { if (!visible) setCalendarRequested(false); }, [visible]);
    /** Bumped after the viewer saves availability, so a locked chat on screen asks again. */
    const [availabilityVersion, setAvailabilityVersion] = useState(0);

    // Reporting state
    const [homeScore, setHomeScore] = useState('');
    const [awayScore, setAwayScore] = useState('');

    // Series entry state. This modal renders in DB home/away order, so no side-flipping is needed.
    const [seriesGames, setSeriesGames] = useState<SeriesGame[]>([]);
    const [seriesOutcome, setSeriesOutcome] = useState<SeriesOutcome | null>(null);
    const [isSeriesComplete, setIsSeriesComplete] = useState(false);
    // False while a just-opened tiebreak is empty: the level series in front of it is already reported.
    const [seriesHasNewGames, setSeriesHasNewGames] = useState(true);
    const [error, setError] = useState<string | null>(null);
    // Files already validated and ready to send (images, and clips that passed the size and length
    // checks), so the pending strip shows exactly what will be uploaded.
    const [selectedImages, setSelectedImages] = useState<PreparedEvidence[]>([]);
    const [isPreparingMedia, setIsPreparingMedia] = useState(false);

    // Details for completed matches. Starts true: the details fetch is kicked off by an effect, which
    // runs after the first render. Defaulting to false let that first frame draw with no details at
    // all — which for a best-of match meant the single-score form appeared and was then replaced.
    const [matchDetails, setMatchDetails] = useState<MatchResultDetailDto | null>(null);
    const [isLoadingDetails, setIsLoadingDetails] = useState(true);

    // Backend MatchStatus.NoShow (5): a fixture an admin closed as a double walkover. Terminal like
    // Completed — and reversible — so it shares the completed rendering path, with its own framing
    // (no score, no winner) and relabelled actions.
    const isNoShow = matchDetails?.status === 5;

    // MatchStatus.TieBreakRequired (6): the series was reported but finished level, so the match is
    // played-but-undecided and still owes a tiebreak. Not terminal — it stays reportable.
    const isTieBreakPending = matchDetails?.status === 6;

    // Series format for this match, resolved server-side. A backend without the feature (or a plain
    // single-game match) reports Bo1 with no games, which keeps the original two-input form.
    // Memoised because it is handed straight to SeriesScoreEntry.
    const seriesFormat: SeriesFormat = useMemo(() => ({
        bestOf: normalizeBestOf(matchDetails?.bestOf),
        tiebreakBestOf: matchDetails?.tiebreakBestOf ?? null,
        condition: normalizeCondition(matchDetails?.seriesWinCondition),
    }), [matchDetails?.bestOf, matchDetails?.tiebreakBestOf, matchDetails?.seriesWinCondition]);
    const reportedGames = useMemo(() => matchDetails?.games ?? [], [matchDetails?.games]);
    // Games behind a result that is still awaiting approval. They live apart from `games` until the
    // proposal is approved, so the proposal card and the edit form have to read them from here.
    const proposedGames = useMemo(() => matchDetails?.proposedGames ?? [], [matchDetails?.proposedGames]);
    const isSeriesMatch = seriesFormat.bestOf > 1 || reportedGames.length > 0 || proposedGames.length > 0;
    // What the entry form opens with. Editing a pending proposal has nothing in `games` yet.
    const entrySeedGames = reportedGames.length > 0 ? reportedGames : proposedGames;

    const [previewItem, setPreviewItem] = useState<EvidenceItem | null>(null);
    const [isEditMode, setIsEditMode] = useState(false);
    const [isEvidenceOpen, setIsEvidenceOpen] = useState(false);

    // Approval flow state
    const [isApproving, setIsApproving] = useState(false);
    const [isRejecting, setIsRejecting] = useState(false);
    const [isEditingProposal, setIsEditingProposal] = useState(false);

    // Delete-result (revert) state — reopens a completed match as Scheduled.
    const [isDeletingResult, setIsDeletingResult] = useState(false);

    // Double-walkover state — admin closes an unplayed match with no winner so the opponent advances.
    const [isApplyingWalkover, setIsApplyingWalkover] = useState(false);
    const [showWalkoverConfirm, setShowWalkoverConfirm] = useState(false);

    // Clear-schedule state — admin cancels a confirmed kick-off and sends the pair back to the scheduler.
    const [isClearingSchedule, setIsClearingSchedule] = useState(false);
    const [showClearScheduleConfirm, setShowClearScheduleConfirm] = useState(false);

    /**
     * The mobile Alert.alert confirmations become one ConfirmationModal driven by this descriptor.
     * `cascade` carries through to the mutation so "Delete all" / "Change & reopen" can request the
     * downstream reopen the plain confirm doesn't.
     */
    const [actionConfirm, setActionConfirm] = useState<{
        title: string;
        message: string;
        confirmText: string;
        destructive: boolean;
        run: () => void;
    } | null>(null);

    // Follow-up prompt shown to an admin who just settled a match that still has an open help
    // request — entering the result is usually the answer to it, so we offer to close it too.
    const [showResolveHelpPrompt, setShowResolveHelpPrompt] = useState(false);
    const [isResolvingHelp, setIsResolvingHelp] = useState(false);
    // What the admin just did, so the prompt opens with an accurate confirmation of it.
    const [settleSummary, setSettleSummary] = useState(() => t('details.resultSaved'));

    const [activeTab, setActiveTab] = useState<ActiveTab>(defaultTab);

    // Streams for this match — drives the Stream tab (live POVs + replays) and its LIVE dot.
    const [streams, setStreams] = useState<MatchStream[]>([]);

    const [isUploadingEvidence, setIsUploadingEvidence] = useState(false);

    // Mute lives in the header, opposite the close button: it is a property of the conversation,
    // not a row inside it. Only fetched while the chat tab is actually open.
    // Desktop-width windows dock the chat beside the match (see chatDocked below), so the mute
    // state is needed whenever the modal is open there, not just on the chat tab.
    const isWide = useMinWidth(1024);
    const chatMute = useMatchChatMute(matchId, visible && (activeTab === 'chat' || isWide));

    const formatAvatarUrl = (url?: string) => {
        if (!url) return '';
        if (url.startsWith('http')) return url;
        const baseUrl = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
        const path = url.startsWith('/') ? url : `/${url}`;
        return `${baseUrl}${path}`;
    };

    // Reset per-match input state when the host switches to a different match (the parent keeps the
    // modal mounted and just swaps matchId).
    useEffect(() => {
        setHomeScore('');
        setAwayScore('');
        setSelectedImages(prev => { releasePreparedEvidence(prev); return []; });
        setError(null);
        setIsEditMode(false);
        setIsEditingProposal(false);
        setShowResolveHelpPrompt(false);
        // Timing is per-match too — without this the previous match's deadline stayed on screen
        // until (and unless) the new one's details came back with its own.
        setLocalDeadline(deadline);
        setConfirmedTimeIso(undefined);
    }, [matchId, deadline]);

    // Apply the host-requested starting tab whenever the modal opens or the match changes.
    useEffect(() => {
        if (visible) setActiveTab(defaultTab);
    }, [matchId, visible, defaultTab]);

    // Free the object URLs behind any pending previews when the modal goes away.
    const selectedImagesRef = useRef(selectedImages);
    selectedImagesRef.current = selectedImages;
    useEffect(() => () => releasePreparedEvidence(selectedImagesRef.current), []);

    const anyConfirmOpen = !!actionConfirm || showResolveHelpPrompt || showWalkoverConfirm || showClearScheduleConfirm;

    // Escape closes the topmost layer. The evidence preview and the confirmations handle their own
    // Escape; the modal itself only closes when nothing is stacked on top of it.
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (!previewItem && !anyConfirmOpen) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, previewItem, anyConfirmOpen, onClose]);

    /**
     * Picks our sub-match out of a parent team-match DTO and reshapes it into the
     * MatchResultDetailDto the solo modal renders. Mirrors the backend TeamSubMatchDto field names.
     */
    const mapSubMatchDetails = (data: any, subMatches: any[]): MatchResultDetailDto => {
        const sub = subMatches.find(
            (s: any) => (s.matchId || s.MatchId || '').toLowerCase() === (matchId || '').toLowerCase(),
        );
        const hp = sub?.homePlayer || sub?.HomePlayer;
        const ap = sub?.awayPlayer || sub?.AwayPlayer;
        return {
            status: sub?.status ?? sub?.Status,
            homeUser: hp?.username || hp?.Username || '',
            homeUserId: hp?.userId || hp?.UserId || '',
            awayUser: ap?.username || ap?.Username || '',
            awayUserId: ap?.userId || ap?.UserId || '',
            // TeamMemberDto already carries the username plainly; the nickname rides alongside it.
            homeUsername: hp?.username || hp?.Username || '',
            awayUsername: ap?.username || ap?.Username || '',
            homeNickname: hp?.nickname ?? hp?.Nickname ?? null,
            awayNickname: ap?.nickname ?? ap?.Nickname ?? null,
            homeUserScore: sub?.homeScore ?? sub?.HomeScore ?? 0,
            awayUserScore: sub?.awayScore ?? sub?.AwayScore ?? 0,
            evidences: sub?.evidences || sub?.Evidences || [],
            evidenceItems: normalizeEvidenceItems(evidenceItemsFrom(sub), sub?.evidences || sub?.Evidences),
            scheduledTime: sub?.scheduledStartTime || sub?.ScheduledStartTime || data.scheduledTime || data.ScheduledTime,
            homeUserAvatarUrl: formatAvatarUrl(hp?.avatarUrl || hp?.AvatarUrl),
            awayUserAvatarUrl: formatAvatarUrl(ap?.avatarUrl || ap?.AvatarUrl),
            requireResultApproval: data.requireResultApproval ?? data.RequireResultApproval ?? false,
            proposedHomeScore: sub?.proposedHomeScore ?? sub?.ProposedHomeScore ?? null,
            proposedAwayScore: sub?.proposedAwayScore ?? sub?.ProposedAwayScore ?? null,
            proposedByUserId: sub?.proposedByUserId ?? sub?.ProposedByUserId ?? null,
            adminHelpRequested: sub?.adminHelpRequested ?? sub?.AdminHelpRequested ?? false,
            adminHelpRequestedByUserId: sub?.adminHelpRequestedByUserId ?? sub?.AdminHelpRequestedByUserId ?? null,
            // Series format lives on the sub-match; the criterion is tournament-wide and sits on the
            // parent DTO. A level sub-match is never replayed — the tie decides it.
            bestOf: normalizeBestOf(sub?.bestOf ?? sub?.BestOf),
            tiebreakBestOf: sub?.tiebreakBestOf ?? sub?.TiebreakBestOf ?? null,
            seriesWinCondition: data.seriesWinCondition ?? data.SeriesWinCondition ?? 0,
            games: seriesGamesFrom(sub),
            proposedGames: seriesGamesFrom({ games: sub?.proposedGames ?? sub?.ProposedGames }),
            allowsTieBreak: false,
            requireMatchCheckIn: data?.requireMatchCheckIn ?? data?.RequireMatchCheckIn,
            checkInGraceMinutes: data?.checkInGraceMinutes ?? data?.CheckInGraceMinutes,
            requireResultVerification: data?.requireResultVerification ?? data?.RequireResultVerification,
            // Tournament-wide, so on a team tie both sit on the parent DTO like the ready check.
            // Only an explicit false turns the shortcut off — a server that predates it sends nothing.
            allowScheduleOutsideApp: (data?.allowScheduleOutsideApp ?? data?.AllowScheduleOutsideApp) !== false,
            requireAvailabilityForChat: Boolean(data?.requireAvailabilityForChat ?? data?.RequireAvailabilityForChat ?? false),
            hasVerificationRecords: sub?.hasVerificationRecords ?? sub?.HasVerificationRecords,
            homeCheckedInOn: sub?.homeCheckedInOn ?? sub?.HomeCheckedInOn,
            awayCheckedInOn: sub?.awayCheckedInOn ?? sub?.AwayCheckedInOn,
            checkInOpensAt: sub?.checkInOpensAt ?? sub?.CheckInOpensAt,
            checkInDeadline: sub?.checkInDeadline ?? sub?.CheckInDeadline,
            isTeamSub: true,
        };
    };

    const fetchMatchDetails = async (background = false) => {
        if (!matchId) return;
        const sequence = ++fetchSequence.current;
        if (!background) { setIsLoadingDetails(true); setError(null); }
        try {
            // Combo endpoint: details + streams + availability in one round-trip.
            const response = await authenticatedFetch(ENDPOINTS.GET_MATCH_DETAILS_FULL(matchId));
            if (response.ok) {
                const envelope = await response.json();
                if (sequence !== fetchSequence.current) return;
                // /details/full response shape: { details, streams, availability?, adminAvailability? }.
                // Older /details returned the details DTO at the top level, so fall back to that.
                const data = envelope?.details ?? envelope?.Details ?? envelope;
                const inlineStreams = envelope?.streams ?? envelope?.Streams;
                if (Array.isArray(inlineStreams)) setStreams(inlineStreams);
                // Assigned unconditionally: the modal is reused across matches, and a stale organizer
                // panel from the previous fixture would be worse than none.
                setAdminAvailability(envelope?.adminAvailability ?? envelope?.AdminAvailability ?? null);
                const inlineAvailability = envelope?.availability ?? envelope?.Availability;
                if (inlineAvailability) {
                    if (inlineAvailability.mySlots) setMySlots(inlineAvailability.mySlots);
                    if (inlineAvailability.opponentSlots) setOpponentSlots(inlineAvailability.opponentSlots);
                    if (inlineAvailability.matchDeadline) setLocalDeadline(inlineAvailability.matchDeadline);
                    if (inlineAvailability.confirmedTime) {
                        const confirmedDate = parseUtcDate(inlineAvailability.confirmedTime);
                        setConfirmedTime(confirmedDate.toLocaleString(dateLocale()));
                        setConfirmedTimeIso(inlineAvailability.confirmedTime);
                        setCurrentStatus('scheduled');
                    }
                }
                // For a team-tournament sub-match, GET_MATCH_DETAILS returns the parent team-match
                // DTO (no top-level home/away). Resolve our sub-match so the solo modal renders the
                // real pairing & result instead of an empty 0:0.
                const subMatches = data.subMatches || data.SubMatches;
                const normalizedData: MatchResultDetailDto = Array.isArray(subMatches)
                    ? mapSubMatchDetails(data, subMatches)
                    : {
                        ...data,
                        status: data.status ?? data.Status,
                        homeUser: data.homeUser || data.HomeUser || '',
                        homeUserId: data.homeUserId || data.HomeUserId || '',
                        awayUser: data.awayUser || data.AwayUser || '',
                        awayUserId: data.awayUserId || data.AwayUserId || '',
                        homeUsername: data.homeUsername || data.HomeUsername || '',
                        awayUsername: data.awayUsername || data.AwayUsername || '',
                        homeNickname: data.homeNickname ?? data.HomeNickname ?? null,
                        awayNickname: data.awayNickname ?? data.AwayNickname ?? null,
                        homeUserScore: data.homeUserScore ?? data.HomeUserScore ?? 0,
                        awayUserScore: data.awayUserScore ?? data.AwayUserScore ?? 0,
                        evidences: data.evidences || data.Evidences || [],
                        evidenceItems: normalizeEvidenceItems(evidenceItemsFrom(data), data.evidences || data.Evidences),
                        scheduledTime: data.scheduledTime || data.ScheduledTime,
                        homeUserAvatarUrl: formatAvatarUrl(data.homeUserAvatarUrl || data.HomeUserAvatarUrl),
                        awayUserAvatarUrl: formatAvatarUrl(data.awayUserAvatarUrl || data.AwayUserAvatarUrl),
                        requireResultApproval: data.requireResultApproval ?? data.RequireResultApproval ?? false,
                        proposedHomeScore: data.proposedHomeScore ?? data.ProposedHomeScore ?? null,
                        proposedAwayScore: data.proposedAwayScore ?? data.ProposedAwayScore ?? null,
                        proposedByUserId: data.proposedByUserId ?? data.ProposedByUserId ?? null,
                        adminHelpRequested: data.adminHelpRequested ?? data.AdminHelpRequested ?? false,
                        adminHelpRequestedByUserId: data.adminHelpRequestedByUserId ?? data.AdminHelpRequestedByUserId ?? null,
                        bestOf: normalizeBestOf(data.bestOf ?? data.BestOf),
                        tiebreakBestOf: data.tiebreakBestOf ?? data.TiebreakBestOf ?? null,
                        seriesWinCondition: data.seriesWinCondition ?? data.SeriesWinCondition ?? 0,
                        games: seriesGamesFrom(data),
                        proposedGames: seriesGamesFrom({ games: data.proposedGames ?? data.ProposedGames }),
                        requireMatchCheckIn: data.requireMatchCheckIn ?? data.RequireMatchCheckIn,
                        checkInGraceMinutes: data.checkInGraceMinutes ?? data.CheckInGraceMinutes,
                        requireResultVerification: data.requireResultVerification ?? data.RequireResultVerification,
                        allowScheduleOutsideApp: (data.allowScheduleOutsideApp ?? data.AllowScheduleOutsideApp) !== false,
                        requireAvailabilityForChat: Boolean(data.requireAvailabilityForChat ?? data.RequireAvailabilityForChat ?? false),
                        hasVerificationRecords: data.hasVerificationRecords ?? data.HasVerificationRecords,
                        homeCheckedInOn: data.homeCheckedInOn ?? data.HomeCheckedInOn,
                        awayCheckedInOn: data.awayCheckedInOn ?? data.AwayCheckedInOn,
                        checkInOpensAt: data.checkInOpensAt ?? data.CheckInOpensAt,
                        checkInDeadline: data.checkInDeadline ?? data.CheckInDeadline,
                        allowsTieBreak: Boolean(data.allowsTieBreak ?? data.AllowsTieBreak ?? false),
                    };
                setMatchDetails(normalizedData);
                if (normalizedData.scheduledTime) {
                    setConfirmedTimeIso(normalizedData.scheduledTime);
                    // Clock stacked under the date — the tile is too narrow for one line.
                    setConfirmedTime(formatDateTimeShort(normalizedData.scheduledTime, '\n'));
                }
            } else {
                setError(t('details.loadResultsFailed'));
            }
        } catch (err) {
            console.error('Error fetching match details:', err);
            setError(t('details.loadResultsError'));
        } finally {
            if (!background && sequence === fetchSequence.current) { setIsLoadingDetails(false); setIsEditMode(false); }
        }
    };

    useEffect(() => {
        if (visible && matchId) {
            // /details/full returns details + streams + the caller's availability in one round-trip.
            fetchMatchDetails();
        } else {
            // Closed: re-arm for the next open. matchDetails deliberately survives the close
            // (reopening the same match is instant), but it must not be rendered as if it were
            // already refreshed. Open with no matchId is the opposite case — nothing will ever
            // arrive, so the form must not sit behind the loading gate forever.
            setIsLoadingDetails(!visible);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, status, matchId, evidences, home, away]);

    // ─── Evidence picking ────────────────────────────────────────────────
    const pickImages = () => fileInputRef.current?.click();

    const handleFilesPicked = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const list = Array.from(files);
        // Reset the input so re-picking the same file fires change again.
        if (fileInputRef.current) fileInputRef.current.value = '';

        try {
            // Stills are gated on their own size; clips get their own checks below.
            const oversized = list.filter(f => !isImageWithinLimit(f));
            const usable = list.filter(f => isImageWithinLimit(f));

            if (oversized.length > 0) {
                const oversizedNames = oversized.map(f => f.name || t('details.imageFallbackName')).join(', ');
                setError(t('details.imagesTooLarge', { names: oversizedNames, max: formatFileSize(MAX_FILE_SIZE) }));
            }

            if (usable.length === 0) return;

            setIsPreparingMedia(true);
            try {
                const { prepared, rejected } = await prepareEvidenceForUpload(usable);

                if (rejected.length > 0) {
                    // One message covering the batch, ordered by how actionable the reason is.
                    const names = (reason: string) => rejected.filter(r => r.reason === reason).map(r => r.name).join(', ');
                    setError(
                        rejected.some(r => r.reason === 'tooLong')
                            ? t('details.videoTooLong', { names: names('tooLong'), seconds: MAX_VIDEO_DURATION_SECONDS })
                            : rejected.some(r => r.reason === 'tooLarge')
                                ? tw('evidence.videoTooLarge', { names: names('tooLarge'), max: formatFileSize(MAX_VIDEO_SIZE) })
                                : rejected.some(r => r.reason === 'unsupported')
                                    ? tw('evidence.videoUnsupported', { names: names('unsupported') })
                                    : t('details.videoPrepareFailed', { names: rejected.map(r => r.name).join(', ') }),
                    );
                }

                if (prepared.length > 0) {
                    setSelectedImages(prev => [...prev, ...prepared]);
                }
            } finally {
                setIsPreparingMedia(false);
            }
        } catch (err) {
            console.error('Error picking evidence:', err);
            setError(t('details.pickImagesFailed'));
        }
    };

    const removeImage = (uri: string) => {
        setSelectedImages(prev => {
            releasePreparedEvidence(prev.filter(img => img.uri === uri));
            return prev.filter(img => img.uri !== uri);
        });
    };

    const clearSelectedImages = () => {
        setSelectedImages(prev => { releasePreparedEvidence(prev); return []; });
    };

    const handleUploadOnly = async () => {
        if (!matchId || selectedImages.length === 0) return;

        setIsUploadingEvidence(true);
        setError(null);

        try {
            // Uncompressed clips can add up past the server's request cap, so a large batch goes
            // over in several requests, each within it.
            for (const chunk of chunkEvidenceForUpload(selectedImages)) {
                const formData = new FormData();
                // The content type has to be honest: the server whitelists on it to tell a
                // screenshot from a clip, and routes the upload accordingly.
                chunk.forEach(file => formData.append('files', new File([file.file], file.name, { type: file.type })));

                const response = await authenticatedFetch(ENDPOINTS.UPLOAD_MATCH_EVIDENCE(matchId), {
                    method: 'POST',
                    body: formData,
                });

                if (!response.ok) {
                    const text = await response.text();
                    throw new Error(text || t('details.uploadImagesFailed'));
                }
            }

            clearSelectedImages();
            if (onMatchUpdate) onMatchUpdate();
            fetchMatchDetails();
        } catch (err: any) {
            console.error('Upload evidence error:', err);
            setError(err.message || t('details.uploadEvidenceError'));
        } finally {
            setIsUploadingEvidence(false);
        }
    };

    // ─── Permission / derived state ──────────────────────────────────────
    // canManage covers hub owner, hub admin and platform admin.
    const isHubOwner = !!(hubOwnerId && user?.id && hubOwnerId.toLowerCase() === user.id.toLowerCase());

    const isHome = (home?.userId || matchDetails?.homeUserId)?.toLowerCase() === user?.id?.toLowerCase();
    const isAway = (away?.userId || matchDetails?.awayUserId)?.toLowerCase() === user?.id?.toLowerCase();
    const isParticipant = !!(isHome || isAway);

    /**
     * Deep links open this modal with only a matchId, so the status/home/away props are missing. The
     * /details/full payload is then the only source of truth: trust its Status when it says
     * Completed (4) or NoShow (5) so a settled match never renders the empty submit form, and fall
     * back to its pairing for the names the shell can't provide. Props win when present.
     */
    const effectiveStatus: MatchStatus = matchDetails?.status === 4 || isNoShow ? 'completed' : matchDetails?.status === 3 || matchDetails?.status === 6 ? 'ready_phase' : currentStatus;
    const effectiveHome = home ?? (matchDetails?.homeUser
        ? { userId: matchDetails.homeUserId, username: matchDetails.homeUser, score: null }
        : undefined);
    const effectiveAway = away ?? (matchDetails?.awayUser
        ? { userId: matchDetails.awayUserId, username: matchDetails.awayUser, score: null }
        : undefined);

    // What PlayerIdentity prints for each side: the account username on the main line, the in-game
    // nickname on the gamepad line below it. Older backends only send the collapsed `homeUser`
    // (nickname-or-username) and no `homeNickname` — those fall back to a single line.
    const homeIdentity = {
        username: matchDetails?.homeUsername || matchDetails?.homeUser || '',
        nickname: matchDetails?.homeNickname || null,
    };
    const awayIdentity = {
        username: matchDetails?.awayUsername || matchDetails?.awayUser || '',
        nickname: matchDetails?.awayNickname || null,
    };
    // One player having a nickname makes their column taller — reserve the line on both sides so
    // the pairing (and the winner chip under it) stays level.
    const pairingHasNickname = hasNickname(homeIdentity.nickname) || hasNickname(awayIdentity.nickname);

    // Participants only get Edit/Delete when the result is cleanly revertable (canRevert).
    // Owners/admins also get them when the bracket has progressed downstream — they can
    // cascade-reopen the collateral. Byes (a missing side) carry no result to edit.
    const canEditResult = effectiveStatus === 'completed' && !isEditMode
        && (canRevert || ((isHubOwner || canManage) && !!effectiveHome && !!effectiveAway));

    const canSubmit = isParticipant || isHubOwner || canManage;

    // Approval-flow derived state.
    const approvalRequired = !!(requireResultApproval || matchDetails?.requireResultApproval);
    const proposedByUserId = matchDetails?.proposedByUserId || null;
    const hasPendingProposal = approvalRequired && !!proposedByUserId && effectiveStatus !== 'completed';
    const isProposer = hasPendingProposal && !!user?.id && proposedByUserId?.toLowerCase() === user.id.toLowerCase();
    const isPrivileged = isHubOwner || canManage;
    const checkInLive = !!matchDetails?.requireMatchCheckIn && !!matchDetails.checkInDeadline && effectiveStatus !== 'completed';
    const bothCheckedIn = !!matchDetails?.homeCheckedInOn && !!matchDetails?.awayCheckedInOn;
    const checkInBlocksReport = checkInLive && !bothCheckedIn && !isPrivileged;
    const showVerification = !!(matchDetails?.requireResultVerification || matchDetails?.hasVerificationRecords);
    const verification = useQuery({ queryKey: ['match-verification', matchId], queryFn: () => fetchVerificationPanel(matchId), enabled: visible && showVerification, staleTime: 0, refetchInterval: visible && showVerification ? 15_000 : false });
    // Result verification: the server's gate, run on the score being typed — a proof of every game in
    // it, except a parked tiebreak's level series, which is on record already. Unknown reads as blocked
    // here: the web cannot record a proof, so it never offers a report the server may refuse. An organizer
    // entering the match from the bracket is exempt (AsOrganizer), even in a match they play.
    const verificationBlocksReport = !isPrivileged && !!matchDetails?.requireResultVerification && (
        verification.isPending || verification.isError || verification.fetchStatus === 'paused' || !verification.data
        || proofsMissing(verification.data, seriesFormat, seriesGames.length > 0 ? seriesGames : proposedGames, reportedGames));
    const reportGated = checkInBlocksReport || verificationBlocksReport;
    // Matchup form is for the two players only — spectators and organizers don't get the tab. It also
    // needs both sides known; the left side is always "you".
    const showInsightsTab = isParticipant && !!(matchDetails?.homeUserId && matchDetails?.awayUserId);
    useEffect(() => {
        if (!visible || !checkInLive || bothCheckedIn || isEditMode || isSubmitting) return;
        const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void fetchMatchDetails(true); }, 5000);
        return () => window.clearInterval(timer);
    }, [visible, matchId, checkInLive, bothCheckedIn, isEditMode, isSubmitting]);
    useEffect(() => { if (activeTab === 'insights' && !showInsightsTab) setActiveTab('match'); }, [activeTab, showInsightsTab]);
    // What the card shows each game as: the completed view reviews the result on record; the open one
    // reads the score being typed, else a pending proposal, else the parked tiebreak's level series.
    const verificationReview = effectiveStatus === 'completed';
    const verificationSlots = verification.data
        ? buildVerificationSlots(
            verification.data,
            seriesFormat,
            verificationReview ? reportedGames
                : seriesGames.length > 0 ? seriesGames : proposedGames.length > 0 ? proposedGames : reportedGames,
            verificationReview || (seriesGames.length > 0 ? isSeriesComplete : reportedGames.length > 0 || proposedGames.length > 0),
            verificationReview ? [] : reportedGames,
        )
        : null;
    const verificationCard = showVerification ? (
        <ResultVerificationCard
            panel={verification.data}
            loading={verification.isFetching && verification.fetchStatus !== 'paused'}
            failed={verification.isError || verification.fetchStatus === 'paused'}
            onRefresh={() => { void verification.refetch(); }}
            onPreview={setPreviewItem}
            slots={verificationSlots}
            currentUserId={user?.id}
            // Wrapped: navigateToProfile is declared further down this component.
            onOpenProfile={userId => navigateToProfile(userId)}
        />
    ) : null;

    // Opponent (or any privileged user) can confirm; the proposer cannot self-approve.
    const canDecideOnProposal = hasPendingProposal && !isProposer && (isParticipant || isPrivileged);

    /**
     * Double walkover: admin/owner only, on an unplayed match with both players set. Elimination
     * matches additionally need somewhere to advance the surviving opponent into. Group/league/Swiss
     * matches close as a NoShow double forfeit instead. Team-tie games never need a downstream.
     * Backend re-validates.
     */
    const isEliminationMatch = !matchDetails?.isTeamSub
        && stage !== undefined && stage !== null && Number(stage) !== MatchStage.GroupStage;
    const hasDownstream = !!nextMatchId || !!nextMatchLoserBracketId;
    const bothPlayersSet = !!(home?.username || matchDetails?.homeUserId) && !!(away?.username || matchDetails?.awayUserId);
    const canDoubleWalkover = isPrivileged && effectiveStatus !== 'completed' && effectiveStatus !== 'pending_availability'
        && !isNoShow && bothPlayersSet
        && (!isEliminationMatch || hasDownstream);

    const adminHelpRequested = !!matchDetails?.adminHelpRequested;
    /**
     * Chat & admin-help visibility:
     *  - tournament completed → nobody sees the chat tab (not even admins)
     *  - participants see it for their own matches
     *  - privileged users can read the chat at any time while the tournament runs
     *  - spectators keep the read-only match view
     */
    const isTournamentCompleted = Number(tournamentStatus) === 4;
    const showChatTab = !isTournamentCompleted && (isParticipant || isPrivileged);
    // On a desktop-width window the chat is a standing column beside the match instead of a tab,
    // so a player can agree a time or argue a result without losing sight of the score.
    const chatDocked = isWide && showChatTab;
    const bodyTab: ActiveTab = chatDocked && activeTab === 'chat' ? 'match' : activeTab;
    // Streaming is relevant once a match is scheduled (live POVs) or done (replay).
    const showStreamTab = effectiveStatus !== 'pending_availability';
    // Organizer-only tab: who answered the scheduler. Nothing to referee once the match is played,
    // and the payload itself only reaches a caller who can manage the tournament.
    const showScheduleTab = isPrivileged && !!adminAvailability && effectiveStatus !== 'completed';
    // Dot on the tab for the one case an organizer has to act on — one side answered and the other
    // never did. "Both answered, no shared hour" is not an alert: nobody is at fault.
    const scheduleNeedsAttention = !!adminAvailability
        && !adminAvailability.confirmedTime
        && sideAnswered(adminAvailability.home) !== sideAnswered(adminAvailability.away);

    // Four tabs share the row an organizer sees; rather than let the widest label ellipsise (Spanish
    // runs longer than English), the whole bar steps down a size once the fourth tab is in play.
    const tabCount = 1 + (showInsightsTab ? 1 : 0) + (showChatTab && !chatDocked ? 1 : 0) + (showStreamTab ? 1 : 0) + (showScheduleTab ? 1 : 0);
    const tabLabelClass = tabCount >= 4
        ? 'text-xs font-semibold'
        : 'text-xs font-semibold';

    // The Schedule tab is gated on a payload that arrives after the modal opens and can go away again
    // (a refetch that settles the match). Leaving it selected would render nothing.
    useEffect(() => {
        if (activeTab === 'schedule' && !showScheduleTab) setActiveTab('match');
    }, [activeTab, showScheduleTab]);

    const hasLiveStream = streams.some(s => s.status === MatchStreamStatus.Live);
    // Completed matches keep the conversation visible but block new messages. A no-show stays
    // writable: it's the state players contest and the admin can still reopen it.
    const isChatReadOnly = effectiveStatus === 'completed' && !isNoShow;
    // Details kept from an earlier opening may predate an organizer switching the lock, so the chat
    // waits (null) until this opening's load settles; a failed load lets the chat ask the server,
    // which knows the setting too. Only a match still waiting for a time can be locked — the server
    // answers the rest: the viewer's side, organizers who are not playing.
    const chatRequiresAvailability: boolean | null = isLoadingDetails
        ? null
        : !matchDetails || (!!matchDetails.requireAvailabilityForChat && currentStatus === 'pending_availability');
    // The calendar is the Match tab's own content while a time is pending; the slot editor opens
    // straight away. With the chat docked the Match tab is already beside it.
    const openAvailabilityFromChat = () => { setCalendarRequested(true); setActiveTab('match'); };
    // Hidden until the tournament setting is known, and whenever it is off.
    const allowScheduleOutsideApp = !!matchDetails && matchDetails.allowScheduleOutsideApp !== false;
    const adminHelpRequestedByMe = !!user?.id
        && matchDetails?.adminHelpRequestedByUserId?.toLowerCase() === user.id.toLowerCase();

    const adminHelpRequesterId = matchDetails?.adminHelpRequestedByUserId?.toLowerCase() || null;
    const adminHelpRequesterName = !adminHelpRequesterId
        ? null
        : matchDetails?.homeUserId?.toLowerCase() === adminHelpRequesterId
            ? matchDetails?.homeUser || null
            : matchDetails?.awayUserId?.toLowerCase() === adminHelpRequesterId
                ? matchDetails?.awayUser || null
                : null;

    const chatAvatars: Record<string, string | undefined> = {};
    if (matchDetails?.homeUserId) chatAvatars[matchDetails.homeUserId.toLowerCase()] = matchDetails.homeUserAvatarUrl || undefined;
    if (matchDetails?.awayUserId) chatAvatars[matchDetails.awayUserId.toLowerCase()] = matchDetails.awayUserAvatarUrl || undefined;

    // ─── Settle / help-request follow-up ─────────────────────────────────
    /**
     * Closing move for an admin action that settles the match. When a help request is still open,
     * that request is almost always what the result answers — so instead of closing straight away we
     * ask whether to mark it resolved too. Declining is a valid answer.
     */
    const finishAfterSettle = (summary: string) => {
        if (isPrivileged && adminHelpRequested) {
            setSettleSummary(summary);
            setShowResolveHelpPrompt(true);
            return;
        }
        onClose();
    };

    const closeAfterPrompt = () => {
        setShowResolveHelpPrompt(false);
        onClose();
    };

    const confirmResolveHelp = async () => {
        if (!matchId) {
            closeAfterPrompt();
            return;
        }
        setIsResolvingHelp(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.RESOLVE_MATCH_ADMIN_HELP(matchId), { method: 'POST' });
            if (!response.ok) {
                const text = await response.text().catch(() => '');
                throw new Error(text || t('details.resolveHelpFailed'));
            }
            if (onMatchUpdate) onMatchUpdate();
            closeAfterPrompt();
        } catch (err) {
            console.error('Resolve admin help error:', err);
            // The result itself is already saved, so don't lose it behind an error toast — keep the
            // modal open with the message and the AdminHelpSection's "Mark Resolved" for a retry.
            // Refetch first: fetchMatchDetails clears `error` on entry and would wipe the message.
            setShowResolveHelpPrompt(false);
            await fetchMatchDetails();
            setError(t('details.helpNotClosed', { summary: settleSummary }));
        } finally {
            setIsResolvingHelp(false);
        }
    };

    // ─── Mutations ───────────────────────────────────────────────────────
    const handleSubmitResult = async (cascade: boolean = false) => {
        if (!matchId || !tournamentId) return;
        if (reportGated && !isEditMode) { setError(t(checkInBlocksReport ? 'checkIn.blockedShort' : 'verification.blockedShort')); return; }

        if (isSeriesMatch) {
            if (seriesGames.length === 0) {
                setError(t('details.enterAtLeastOneGame'));
                return;
            }
            // A tiebreak opened after a reported level series asks for its games: resending the series
            // as it stands would change nothing.
            if (!isSeriesComplete || !seriesHasNewGames) {
                setError(t('details.enterRemainingGames'));
                return;
            }
        } else if (homeScore === '' || awayScore === '') {
            setError(t('details.enterBothScores'));
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            // A series goes through v2, which takes the games and derives the result; v1 can only
            // carry one score line and cannot express a tiebreak-pending match.
            const endpoint = isSeriesMatch ? ENDPOINTS.REPORT_MATCH_SERIES_RESULT : ENDPOINTS.REPORT_MATCH_RESULT;

            const payload = isSeriesMatch
                ? {
                    MatchId: matchId,
                    TournamentId: tournamentId,
                    Cascade: cascade,
                    // Only the bracket hands this modal canManage / the hub owner: there an organizer
                    // enters even their own match as the organizer, outside result verification.
                    // From Home and My Matches they report as the player they are. The server checks
                    // the rights and ignores it for anyone who does not manage the tournament.
                    AsOrganizer: isPrivileged,
                    Games: seriesGames.map(g => ({
                        HomeScore: g.homeScore,
                        AwayScore: g.awayScore,
                        SeriesNumber: g.seriesNumber,
                    })),
                }
                : {
                    MatchId: matchId,
                    HomeScore: parseInt(homeScore, 10),
                    AwayScore: parseInt(awayScore, 10),
                    TournamentId: tournamentId,
                    Cascade: cascade,
                    AsOrganizer: isPrivileged,
                };

            const response = await authenticatedFetch(endpoint, {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || t('details.reportResultFailed'));
            }

            // Backend returns the freshly computed bracket structure inline so the parent can update
            // state directly without an extra GET. Body may be empty on very old servers.
            let freshStructure: any = undefined;
            try {
                const body = await response.json();
                freshStructure = body?.structure ?? body?.Structure ?? undefined;
            } catch { /* legacy servers return an empty body — parent will refetch */ }

            if (selectedImages.length > 0) {
                await handleUploadOnly();
            }

            // When approval is required and the submitter is a regular participant, the result
            // becomes a pending proposal — keep the modal open so they immediately see the
            // "Awaiting approval" state instead of getting bounced back to the bracket.
            const willCreateProposal = approvalRequired && !(isHubOwner || canManage) && status !== 'completed';

            // A level knockout series is recorded but undecided — stay put and refetch so the
            // reporter lands on the tiebreak state instead of being bounced back to the bracket.
            const awaitingTiebreak = isSeriesMatch
                && !!matchDetails?.allowsTieBreak
                && !!seriesOutcome?.isLevel;

            if (onMatchUpdate) onMatchUpdate(freshStructure);

            if (willCreateProposal || awaitingTiebreak) {
                setHomeScore('');
                setAwayScore('');
                clearSelectedImages();
                setIsEditMode(false);
                await fetchMatchDetails();
                // The tiebreak it now waits for is a series the panel did not list yet.
                if (awaitingTiebreak && showVerification) void verification.refetch();
            } else {
                finishAfterSettle(isEditMode ? t('details.resultUpdated') : t('details.resultSaved'));
            }
        } catch (err: any) {
            console.error('Report result error:', err);
            setError(err.message || t('details.reportResultError'));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleApproveProposal = async () => {
        if (!matchId) return;
        setIsApproving(true);
        setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.APPROVE_MATCH_RESULT, {
                method: 'POST',
                body: JSON.stringify({ MatchId: matchId }),
            });
            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || t('details.approveResultFailed'));
            }
            if (onMatchUpdate) onMatchUpdate();
            finishAfterSettle(t('details.resultApproved'));
        } catch (err: any) {
            setError(err.message || t('details.approveResultError'));
        } finally {
            setIsApproving(false);
        }
    };

    const handleRejectProposal = async () => {
        if (!matchId) return;
        setIsRejecting(true);
        setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.REJECT_MATCH_RESULT, {
                method: 'POST',
                body: JSON.stringify({ MatchId: matchId }),
            });
            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || t('details.rejectResultFailed'));
            }
            if (onMatchUpdate) onMatchUpdate();
            await fetchMatchDetails();
        } catch (err: any) {
            setError(err.message || t('details.rejectResultError'));
        } finally {
            setIsRejecting(false);
        }
    };

    const navigateToProfile = (userId?: string) => {
        if (!userId) return;
        onClose();
        navigate(`/player/${userId}`);
    };

    const handleEditResult = () => {
        if (!matchDetails) return;
        // A no-show carries no score (the DTO reports 0:0 for its nulls) — start the inputs empty so
        // the admin types the real result rather than editing a phantom 0:0.
        setHomeScore(isNoShow ? '' : matchDetails.homeUserScore.toString());
        setAwayScore(isNoShow ? '' : matchDetails.awayUserScore.toString());
        setIsEditMode(true);
    };

    const submitDeleteResult = async (cascade: boolean = false) => {
        if (!matchId) return;
        setActionConfirm(null);
        setIsDeletingResult(true);
        setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.REVERT_MATCH_RESULT, {
                method: 'POST',
                body: JSON.stringify({ MatchId: matchId, Cascade: cascade }),
            });
            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || t('details.deleteResultFailed'));
            }
            if (onMatchUpdate) onMatchUpdate();
            onClose();
        } catch (err: any) {
            setError(err.message || t('details.deleteResultError'));
        } finally {
            setIsDeletingResult(false);
        }
    };

    /** Builds a short human label for a downstream match the cascade would reopen. */
    const describeAffected = (a: any): string => {
        const round = a.round ?? a.Round ?? 0;
        const isUpper = a.isUpperBracket ?? a.IsUpperBracket ?? true;
        const hs = a.homeScore ?? a.HomeScore ?? 0;
        const as = a.awayScore ?? a.AwayScore ?? 0;
        const side = isUpper ? t('details.roundLabel', { round }) : t('details.losersRoundLabel', { round });
        return `${side}  ·  ${hs}–${as}`;
    };

    /**
     * Fetches the list of already-played downstream matches this action would reopen, then routes to
     * the right confirmation: a plain confirm when nothing downstream is affected, or a cascade
     * confirm listing the collateral when there is. `onConfirm(cascade)` runs the actual mutation.
     */
    const confirmWithCascade = async (
        mode: 'delete' | 'edit',
        onConfirm: (cascade: boolean) => void,
    ) => {
        if (!matchId) return;
        let affected: any[] = [];
        try {
            const res = await authenticatedFetch(ENDPOINTS.CASCADE_REVERT_PREVIEW, {
                method: 'POST',
                body: JSON.stringify({ MatchId: matchId }),
            });
            if (res.ok) {
                affected = await res.json();
            }
            // A non-OK preview (e.g. not privileged) just falls through to the plain confirm; the
            // backend stays the source of truth and will reject if the action really isn't allowed.
        } catch {
            // A network hiccup on the preview shouldn't block the action — fall back to plain confirm.
        }

        const count = Array.isArray(affected) ? affected.length : 0;

        if (count === 0) {
            if (mode === 'delete') {
                // Undoing a no-show isn't deleting a played result — it just reopens a fixture
                // nobody played, so it gets its own, non-alarming copy.
                setActionConfirm({
                    title: isNoShow ? t('details.undoNoShowTitle') : t('details.deleteResultTitle'),
                    message: isNoShow ? t('details.undoNoShowBody') : t('details.deleteResultBody'),
                    confirmText: isNoShow ? t('details.undo') : tCommon('delete'),
                    destructive: true,
                    run: () => onConfirm(false),
                });
            } else {
                setActionConfirm({
                    title: t('details.saveChangesTitle'),
                    message: isNoShow ? t('details.replaceNoShowBody') : t('details.changeWinnerBody'),
                    confirmText: tCommon('save'),
                    destructive: false,
                    run: () => onConfirm(false),
                });
            }
            return;
        }

        const list = affected.map(a => `•  ${describeAffected(a)}`).join('\n');
        setActionConfirm({
            title: t('details.linkedReopenTitle', { count }),
            message: t(mode === 'delete' ? 'details.linkedReopenBodyDelete' : 'details.linkedReopenBodyChange', { count, list }),
            confirmText: mode === 'delete' ? t('details.deleteAll') : t('details.changeAndReopen'),
            destructive: true,
            run: () => onConfirm(true),
        });
    };

    const handleDeleteResult = () => {
        confirmWithCascade('delete', cascade => submitDeleteResult(cascade));
    };

    /**
     * Editing an existing (completed) result. Always confirms. When only the score changes but the
     * winner stays the same the bracket is untouched; when the winner flips we may need to reopen
     * downstream matches, so route through the cascade confirmation.
     */
    const handleSubmitEdit = () => {
        if (isSeriesMatch) {
            if (!isSeriesComplete) {
                setError(t('details.enterRemainingGames'));
                return;
            }
        } else if (homeScore === '' || awayScore === '') {
            setError(t('details.enterBothScores'));
            return;
        }

        // For a series the headline score is the deciding series' tally, which is exactly what the
        // outcome reports — so the winner-change check below reads the same numbers either way.
        const newHome = isSeriesMatch ? (seriesOutcome?.homeHeadline ?? 0) : parseInt(homeScore, 10);
        const newAway = isSeriesMatch ? (seriesOutcome?.awayHeadline ?? 0) : parseInt(awayScore, 10);
        const oldHome = matchDetails?.homeUserScore ?? 0;
        const oldAway = matchDetails?.awayUserScore ?? 0;

        const scoresUnchanged = newHome === oldHome && newAway === oldAway;
        const winnerUnchanged =
            scoresUnchanged ||
            (oldHome > oldAway && newHome > newAway) ||
            (oldAway > oldHome && newAway > newHome);

        if (winnerUnchanged) {
            setActionConfirm({
                title: t('details.saveChangesTitle'),
                message: t('details.updatesResultBody'),
                confirmText: tCommon('save'),
                destructive: false,
                run: () => { setActionConfirm(null); handleSubmitResult(false); },
            });
            return;
        }

        confirmWithCascade('edit', cascade => { setActionConfirm(null); handleSubmitResult(cascade); });
    };

    const submitDoubleWalkover = async () => {
        if (!matchId) return;
        setShowWalkoverConfirm(false);
        setIsApplyingWalkover(true);
        setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DOUBLE_WALKOVER, {
                method: 'POST',
                body: JSON.stringify({ MatchId: matchId }),
            });
            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || t('details.doubleWalkoverFailed'));
            }
            if (onMatchUpdate) onMatchUpdate();
            finishAfterSettle(t('details.doubleWalkoverApplied'));
        } catch (err: any) {
            setError(err.message || t('details.doubleWalkoverError'));
        } finally {
            setIsApplyingWalkover(false);
        }
    };

    const sideNames = () => ({
        home: home?.username || matchDetails?.homeUser || t('details.player1'),
        away: away?.username || matchDetails?.awayUser || t('details.player2'),
    });

    const walkoverMessage = (() => {
        const names = sideNames();
        if (matchDetails?.isTeamSub) return t('details.dwGameBody', names);
        return isEliminationMatch ? t('details.dwEliminationBody', names) : t('details.dwDefaultBody', names);
    })();

    const submitClearSchedule = async () => {
        if (!matchId) return;
        setShowClearScheduleConfirm(false);
        setIsClearingSchedule(true);
        setError(null);
        try {
            const response = await authenticatedFetch(ENDPOINTS.CLEAR_MATCH_SCHEDULE(matchId), { method: 'POST' });
            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || t('adminAvailability.clearScheduleFailed'));
            }

            // Cleared locally first: fetchMatchDetails only ever SETS a confirmed time (it has no
            // "and otherwise forget it" branch), so without this the hero would keep showing the
            // kick-off that no longer exists.
            setConfirmedTime(undefined);
            setConfirmedTimeIso(undefined);
            setCurrentStatus('pending_availability');
            setMySlots([]);
            setOpponentSlots([]);

            await fetchMatchDetails();
            if (onMatchUpdate) onMatchUpdate();
        } catch (err: any) {
            console.error('Clear schedule error:', err);
            setError(err.message || t('adminAvailability.clearScheduleFailed'));
        } finally {
            setIsClearingSchedule(false);
        }
    };

    const handleCancelEdit = () => {
        setIsEditMode(false);
        setHomeScore('');
        setAwayScore('');
        clearSelectedImages();
        setError(null);
    };

    /**
     * Determine winner for completed matches. A no-show has no winner at all — its scores come back
     * as 0:0 (the DTO coalesces the nulls), which would otherwise read as a legitimate draw.
     */
    const getWinnerSide = () => {
        if (!matchDetails || isNoShow) return null;
        if (matchDetails.homeUserScore > matchDetails.awayUserScore) return 'home';
        if (matchDetails.awayUserScore > matchDetails.homeUserScore) return 'away';
        return 'draw';
    };

    if (!visible) return null;

    // ─── Render pieces ───────────────────────────────────────────────────
    const scoreInput = (value: string, onChange: (v: string) => void, label: string, disabled = false) => (
        <input
            type="text"
            inputMode="numeric"
            aria-label={label}
            className={cn(
                'bg-ink/5 w-20 h-14 rounded-xl text-center text-2xl font-semibold text-ink border border-ink/10 outline-none focus:border-primary/40 transition-colors placeholder:text-ink-5',
                disabled && 'opacity-40',
            )}
            placeholder="0"
            value={value}
            onChange={e => onChange(e.target.value.replace(/[^0-9]/g, ''))}
            disabled={disabled}
        />
    );

    const errorBanner = (className = 'mb-4') => error ? (
        <div className={cn('bg-red-500/10 p-3 rounded-xl border border-red-500/20', className)}>
            <p className="text-destructive text-sm text-center font-medium whitespace-pre-line">{error}</p>
        </div>
    ) : null;

    const uploadedGallery = (items: EvidenceItem[], width?: number, height?: number) => (
        <div className="flex flex-row gap-3 overflow-x-auto pb-1">
            {items.map((item, idx) => (
                <EvidenceThumb
                    key={`${item.url}-${idx}`}
                    item={item}
                    width={width}
                    height={height}
                    className="shrink-0"
                    onClick={() => setPreviewItem(item)}
                />
            ))}
        </div>
    );

    const preparingTile = () => (
        <div className="h-20 border border-dashed border-ink/10 rounded-xl flex flex-col items-center justify-center bg-ink/[0.02]">
            <Loader2 size={18} className="animate-spin text-info" />
        </div>
    );

    const dropzone = (label: string) => (
        <button
            type="button"
            onClick={pickImages}
            className="w-full h-20 border border-dashed border-ink/10 rounded-xl flex flex-col items-center justify-center bg-ink/[0.02] hover:bg-ink/[0.04] transition-colors"
        >
            <Images size={22} className="text-ink-5" />
            <span className="text-[10px] text-ink-5 mt-1 font-bold">{label}</span>
        </button>
    );

    const pendingOrDropzone = (emptyLabel: string) =>
        isPreparingMedia
            ? preparingTile()
            : selectedImages.length > 0
                ? <PendingEvidenceStrip files={selectedImages} onRemove={removeImage} />
                : dropzone(emptyLabel);

    /** Two-input single-game form: avatar + names + score box per side, VS chip in between. */
    const singleGameForm = (sides: {
        homeName: string;
        awayName: string;
        homeAvatar: string;
        awayAvatar: string;
        disabled?: boolean;
    }) => (
        <div className="flex flex-row items-center justify-center gap-4">
            <div className="flex-1 flex flex-col items-center gap-3 min-w-0">
                <PlayerAvatar src={sides.homeAvatar} name={sides.homeName} size="lg" className="rounded-xl border-0" />
                <PlayerIdentity
                    username={sides.homeName}
                    nickname={homeIdentity.nickname}
                    tone="home"
                    reserveNicknameSpace={pairingHasNickname}
                />
                {scoreInput(homeScore, setHomeScore, sides.homeName, sides.disabled)}
            </div>
            {/* Bottom-anchored so the chip centers on the score inputs (h-14), not on the whole column. */}
            <div className="w-10 flex items-end justify-center self-stretch shrink-0">
                <span className="h-14 flex items-center">
                    <span className="bg-ink/5 py-1 px-2.5 rounded-lg border border-ink/10 text-[8px] text-ink-4 font-semibold">
                        VS
                    </span>
                </span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-3 min-w-0">
                <PlayerAvatar src={sides.awayAvatar} name={sides.awayName} size="lg" className="rounded-xl border-0" />
                <PlayerIdentity
                    username={sides.awayName}
                    nickname={awayIdentity.nickname}
                    tone="away"
                    reserveNicknameSpace={pairingHasNickname}
                />
                {scoreInput(awayScore, setAwayScore, sides.awayName, sides.disabled)}
            </div>
        </div>
    );

    const seriesEntry = (key: string, sides: {
        homeName: string;
        awayName: string;
        homeAvatar: string;
        awayAvatar: string;
        editable?: boolean;
    }) => (
        <SeriesScoreEntry
            key={`${key}-${matchId}-${entrySeedGames.length}-${seriesFormat.bestOf}`}
            leftName={sides.homeName}
            leftNickname={homeIdentity.nickname}
            leftAvatarUrl={sides.homeAvatar}
            rightName={sides.awayName}
            rightNickname={awayIdentity.nickname}
            rightAvatarUrl={sides.awayAvatar}
            format={seriesFormat}
            allowTiebreak={!!matchDetails?.allowsTieBreak}
            initialGames={entrySeedGames}
            editable={sides.editable ?? true}
            // Only from the result on record, never from a pending proposal's games: a level series
            // already reported opens straight onto its tiebreak.
            openTiebreak={reportedGames.length > 0}
            onChange={(games, outcome, complete, isNew) => {
                setSeriesGames(games);
                setSeriesOutcome(outcome);
                setIsSeriesComplete(complete);
                setSeriesHasNewGames(isNew);
            }}
        />
    );

    const renderCompletedMatch = () => {
        if (isLoadingDetails) {
            return (
                <div className="flex flex-col items-center justify-center py-20">
                    <Loader2 size={32} className="animate-spin text-primary" />
                    <p className="text-ink-4 mt-4 font-bold text-xs">{t('details.loadingMatchData')}</p>
                </div>
            );
        }

        if (!matchDetails) {
            return (
                <div className="py-20 flex flex-col items-center">
                    <AlertCircle size={48} className="text-ink-4" />
                    <p className="text-muted-foreground mt-2">{error || t('details.noDetailsAvailable')}</p>
                </div>
            );
        }

        if (isEditMode) return renderEditMode();

        const winner = getWinnerSide();
        const homeAvatar = matchDetails.homeUserAvatarUrl || matchDetails.HomeUserAvatarUrl || '';
        const awayAvatar = matchDetails.awayUserAvatarUrl || matchDetails.AwayUserAvatarUrl || '';
        const evidenceItems = matchDetails.evidenceItems ?? [];

        return (
            <div>
                <div className="mx-5 mt-4">{verificationCard}</div>
                {/* Score card */}
                <div className="mx-5 mt-4 mb-5">
                    <div className="bg-card rounded-xl border border-ink/10 shadow-panel p-6 overflow-hidden">
                        <div className="flex flex-col items-center mb-5">
                            <span
                                className={cn(
                                    'px-4 py-1.5 rounded-full border',
                                    isNoShow ? 'bg-warning/10 border-warning/20' : 'bg-primary/10 border-primary/20',
                                )}
                            >
                                <span className={cn('text-xs font-semibold', isNoShow ? 'text-warning' : 'text-primary')}>
                                    {isNoShow ? t('details.noShowHeading') : t('details.finalScore')}
                                </span>
                            </span>
                            {isNoShow && (
                                <p className="text-[10px] text-ink-4 mt-2 font-bold text-center px-6">
                                    {t('details.nobodyPlayed')}
                                </p>
                            )}
                        </div>

                        <div className="flex flex-row items-start justify-between">
                            <ScoreSide
                                name={homeIdentity.username}
                                nickname={homeIdentity.nickname}
                                tone="home"
                                reserveNickname={pairingHasNickname}
                                avatar={homeAvatar}
                                winnerLabel={winner === 'home' ? t('details.winner') : undefined}
                                onClick={() => navigateToProfile(matchDetails.homeUserId)}
                            />

                            {/* A no-show has no score to show, so dashes stand in for the 0:0 the DTO reports. */}
                            <div className="flex flex-col items-center px-2 pt-1">
                                <div className="flex flex-row items-baseline">
                                    <span className={cn('text-5xl font-semibold', winner === 'home' ? 'text-primary' : 'text-ink/20')}>
                                        {isNoShow ? '—' : matchDetails.homeUserScore}
                                    </span>
                                    <span className="text-2xl font-semibold text-ink/10 mx-2">:</span>
                                    <span className={cn('text-5xl font-semibold', winner === 'away' ? 'text-primary' : 'text-ink/20')}>
                                        {isNoShow ? '—' : matchDetails.awayUserScore}
                                    </span>
                                </div>
                            </div>

                            <ScoreSide
                                name={awayIdentity.username}
                                nickname={awayIdentity.nickname}
                                tone="away"
                                reserveNickname={pairingHasNickname}
                                avatar={awayAvatar}
                                winnerLabel={winner === 'away' ? t('details.winner') : undefined}
                                onClick={() => navigateToProfile(matchDetails.awayUserId)}
                            />
                        </div>

                        {/* Series breakdown. The big number above is the deciding series' tally —
                            without the games behind it, "2 : 1" says nothing about what was played. */}
                        <SeriesBreakdown className="mt-5" games={reportedGames} format={seriesFormat} />
                    </div>
                </div>

                {/* Evidence gallery — same collapsed row as the reporting view. */}
                <EvidenceSection
                    className="mx-5 mb-5"
                    uploadedCount={evidenceItems.length}
                    open={isEvidenceOpen}
                    onToggle={setIsEvidenceOpen}
                >
                    {evidenceItems.length > 0 ? (
                        uploadedGallery(evidenceItems, 144, 192)
                    ) : (
                        <div className="bg-ink/5 rounded-xl py-6 flex flex-col items-center justify-center border border-ink/10 border-dashed">
                            <span className="w-10 h-10 rounded-full bg-indigo-500/10 flex items-center justify-center mb-2 text-info">
                                <Images size={18} />
                            </span>
                            <span className="text-xs font-semibold text-ink-3">{t('details.noEvidenceAttached')}</span>
                        </div>
                    )}
                </EvidenceSection>

                {/* Edit / delete result */}
                {canEditResult && (
                    <div className="mx-5 mb-6 flex flex-col gap-3">
                        {errorBanner('')}
                        <button
                            type="button"
                            onClick={handleEditResult}
                            className="bg-ink/[0.03] rounded-xl border border-ink/[0.06] p-4 flex flex-row items-center justify-center gap-2.5 hover:bg-ink/[0.06] transition-colors"
                        >
                            <span className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                <Pencil size={16} />
                            </span>
                            <span className="text-sm font-semibold text-primary">
                                {isNoShow ? t('details.enterResult') : t('details.editResult')}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={handleDeleteResult}
                            disabled={isDeletingResult}
                            className="bg-red-500/[0.06] rounded-xl border border-red-500/20 p-4 flex flex-row items-center justify-center gap-2.5 hover:bg-red-500/[0.1] transition-colors disabled:opacity-60"
                        >
                            {isDeletingResult ? (
                                <Loader2 size={18} className="animate-spin text-destructive" />
                            ) : (
                                <>
                                    <span className="w-8 h-8 rounded-xl bg-red-500/10 flex items-center justify-center text-destructive">
                                        <Trash2 size={16} />
                                    </span>
                                    <span className="text-sm font-semibold text-destructive">
                                        {isNoShow ? t('details.undoNoShow') : t('details.deleteResultBtn')}
                                    </span>
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>
        );
    };

    const renderEditMode = () => {
        if (!matchDetails) return null;

        const homeAvatar = matchDetails.homeUserAvatarUrl || matchDetails.HomeUserAvatarUrl || '';
        const awayAvatar = matchDetails.awayUserAvatarUrl || matchDetails.AwayUserAvatarUrl || '';

        return (
            <div className="mx-5 mt-4">
                <div className="flex flex-col items-center mb-5">
                    <span className="bg-warning/10 px-4 py-1.5 rounded-full border border-warning/20">
                        <span className="text-xs font-semibold text-warning">
                            {isNoShow ? t('details.enteringResult') : t('details.editingResult')}
                        </span>
                    </span>
                    <p className="text-[10px] text-ink-4 mt-2 font-bold">
                        {isNoShow ? t('details.replacesTheNoShow') : isHubOwner ? t('details.hubOwnerPrivileges') : t('details.fixYourScore')}
                    </p>
                </div>

                {errorBanner()}

                {/* A series is entered game by game, a single game keeps the original two-input layout. */}
                {isSeriesMatch ? (
                    <div className="mb-5">
                        {seriesEntry('edit', {
                            homeName: homeIdentity.username,
                            awayName: awayIdentity.username,
                            homeAvatar,
                            awayAvatar,
                        })}
                    </div>
                ) : (
                    <div className="bg-card rounded-xl border border-ink/10 shadow-panel p-5 mb-5">
                        {singleGameForm({
                            homeName: homeIdentity.username,
                            awayName: awayIdentity.username,
                            homeAvatar,
                            awayAvatar,
                        })}
                    </div>
                )}

                {/* Evidence */}
                <div className="mb-5">
                    <div className="flex flex-row items-center justify-between mb-3">
                        <div className="flex flex-row items-center gap-2">
                            <span className="w-7 h-7 rounded-xl bg-indigo-500/10 flex items-center justify-center text-info">
                                <Images size={14} />
                            </span>
                            <span className="text-xs font-semibold text-ink">{t('details.evidence')}</span>
                        </div>
                        <button
                            type="button"
                            onClick={pickImages}
                            className="flex flex-row items-center bg-primary/10 px-3 py-2 rounded-xl border border-primary/20 hover:bg-primary/20 transition-colors"
                        >
                            <Plus size={14} className="text-primary" />
                            <span className="text-xs font-semibold text-primary ml-1.5">{t('details.addEvidence')}</span>
                        </button>
                    </div>
                    {pendingOrDropzone(t('details.noPhotosSelected'))}
                </div>

                <div className="flex flex-row gap-3 mb-6">
                    <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="flex-1 bg-ink/5 rounded-xl py-4 flex items-center justify-center border border-ink/[0.06] hover:bg-ink/[0.08] transition-colors"
                    >
                        <span className="text-sm font-semibold text-ink-3">{tCommon('cancel')}</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmitEdit}
                        className="flex-1 bg-primary rounded-xl py-4 flex items-center justify-center hover:opacity-90 transition-opacity"
                    >
                        {isSubmitting ? (
                            <Loader2 size={18} className="animate-spin text-primary-foreground" />
                        ) : (
                            <span className="text-sm font-semibold text-primary-foreground">{tCommon('save')}</span>
                        )}
                    </button>
                </div>
            </div>
        );
    };

    const renderPendingProposalCard = () => {
        if (!matchDetails) return null;
        const homeAvatar = matchDetails.homeUserAvatarUrl || matchDetails.HomeUserAvatarUrl || '';
        const awayAvatar = matchDetails.awayUserAvatarUrl || matchDetails.AwayUserAvatarUrl || '';
        const phs = matchDetails.proposedHomeScore ?? 0;
        const pas = matchDetails.proposedAwayScore ?? 0;

        // Whose name to display as "reported by". Username, matching the primary line of the
        // pairing right below this sentence.
        const proposerIsHome = proposedByUserId?.toLowerCase() === matchDetails.homeUserId?.toLowerCase();
        const proposerName = proposerIsHome ? homeIdentity.username : awayIdentity.username;

        return (
            <div className="mb-3">
                <div className="bg-card rounded-xl border border-ink/10 shadow-panel p-6 overflow-hidden">
                    <div className="flex flex-col items-center mb-5">
                        <span className="bg-warning/10 px-4 py-1.5 rounded-full">
                            <span className="text-xs font-semibold text-warning">
                                {isProposer ? t('details.awaitingApprovalHeading') : t('details.resultReported')}
                            </span>
                        </span>
                        <p className="text-[10px] text-ink-3 mt-2 font-bold text-center">
                            {isProposer
                                ? t('details.opponentMustConfirm')
                                : t('details.proposerReported', { name: proposerName })}
                        </p>
                    </div>

                    {errorBanner()}

                    <div className="flex flex-row items-start justify-between">
                        <ScoreSide
                            name={homeIdentity.username}
                            nickname={homeIdentity.nickname}
                            tone="home"
                            reserveNickname={pairingHasNickname}
                            avatar={homeAvatar}
                            onClick={() => navigateToProfile(matchDetails.homeUserId)}
                            hideWinnerSlot
                        />
                        <div className="flex flex-col items-center px-2 pt-1">
                            <div className="flex flex-row items-baseline">
                                <span className="text-5xl font-semibold text-warning">{phs}</span>
                                <span className="text-2xl font-semibold text-ink/10 mx-2">:</span>
                                <span className="text-5xl font-semibold text-warning">{pas}</span>
                            </div>
                        </div>
                        <ScoreSide
                            name={awayIdentity.username}
                            nickname={awayIdentity.nickname}
                            tone="away"
                            reserveNickname={pairingHasNickname}
                            avatar={awayAvatar}
                            onClick={() => navigateToProfile(matchDetails.awayUserId)}
                            hideWinnerSlot
                        />
                    </div>

                    {/* The games behind the proposed headline. Approving is a judgement on what was
                        played, so the same breakdown the settled result gets belongs here too. */}
                    <SeriesBreakdown className="mt-5" games={proposedGames} format={seriesFormat} tone="proposed" />

                    {(canDecideOnProposal || ((isProposer || isPrivileged) && !isEditingProposal)) && (
                        <div className="flex flex-row gap-2.5 mt-6">
                            {canDecideOnProposal && (
                                <button
                                    type="button"
                                    onClick={handleRejectProposal}
                                    disabled={isRejecting || isApproving}
                                    className="flex-1 bg-red-500/10 border border-red-500/20 rounded-xl py-3.5 flex items-center justify-center hover:bg-red-500/20 transition-colors disabled:opacity-60"
                                >
                                    {isRejecting ? (
                                        <Loader2 size={16} className="animate-spin text-destructive" />
                                    ) : (
                                        <span className="text-xs font-semibold text-destructive">{t('details.reject')}</span>
                                    )}
                                </button>
                            )}
                            {canDecideOnProposal && (
                                <button
                                    type="button"
                                    onClick={handleApproveProposal}
                                    disabled={isApproving || isRejecting}
                                    className="flex-1 bg-primary rounded-xl py-3.5 flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-60"
                                >
                                    {isApproving ? (
                                        <Loader2 size={16} className="animate-spin text-primary-foreground" />
                                    ) : (
                                        <span className="text-xs font-semibold text-primary-foreground">{t('details.approve')}</span>
                                    )}
                                </button>
                            )}
                            {(isProposer || isPrivileged) && !isEditingProposal && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setHomeScore(String(phs ?? ''));
                                        setAwayScore(String(pas ?? ''));
                                        setIsEditingProposal(true);
                                    }}
                                    className="flex-1 bg-warning/10 border border-warning/25 rounded-xl py-3.5 flex items-center justify-center hover:bg-warning/20 transition-colors"
                                >
                                    <span className="text-xs font-semibold text-warning">{tCommon('edit')}</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <div className="h-px bg-ink/[0.08] mt-5" />
            </div>
        );
    };

    const renderScheduledMatch = () => {
        const homeAvatar = matchDetails?.homeUserAvatarUrl || matchDetails?.HomeUserAvatarUrl || '';
        const awayAvatar = matchDetails?.awayUserAvatarUrl || matchDetails?.AwayUserAvatarUrl || '';

        // Spectators still get the evidence section (read-only) — only the pickers are gated.
        const canAttachEvidence = isParticipant || isPrivileged;
        const uploadedEvidence = matchDetails?.evidenceItems ?? [];
        const uploadedEvidenceCount = uploadedEvidence.length;

        // While a proposal is pending we hide the manual submit form so the proposal card alone
        // drives the decision. Anyone with the right to act can open the form via "Edit".
        const submitFormSuppressed = hasPendingProposal && !isEditingProposal;
        const submitBlocked = (isRoundLocked && !isHubOwner) || !canSubmit || reportGated;

        const homeName = effectiveHome?.username || t('details.homeSide');
        const awayName = effectiveAway?.username || opponentName || t('details.awaySide');

        return (
            <div className="mx-5 mt-4">
                {/* Kick-off + round deadline. Outside the submit form on purpose — a pending proposal
                    hides the form, but "when is this due" still has to be readable. */}
                <MatchTimingStrip
                    className="mb-5"
                    matchTimeIso={confirmedTimeIso || matchDetails?.scheduledTime}
                    matchTimeText={confirmedTime || scheduledTime}
                    deadline={localDeadline}
                    isLoading={isLoadingDetails || !matchDetails}
                />

                {checkInLive && matchDetails && <MatchCheckInPanel matchId={matchId} state={matchDetails} scheduledTimeIso={confirmedTimeIso || matchDetails.scheduledTime} isHome={isParticipant ? isHome : null} homeLabel={homeIdentity.username || t('checkIn.homeSide')} awayLabel={awayIdentity.username || t('checkIn.awaySide')} graceMinutes={matchDetails.checkInGraceMinutes} onCheckedIn={next => { setMatchDetails(current => current ? { ...current, ...next } : current); onMatchUpdate?.(); }} />}
                {verificationCard}
                {hasPendingProposal && !isEditingProposal && renderPendingProposalCard()}

                {submitFormSuppressed ? null : (
                    <>
                        {isEditingProposal && (
                            <div className="mb-5">
                                <div className="bg-warning/[0.08] rounded-xl border border-warning/20 p-4 flex flex-row items-center gap-3">
                                    <span className="w-10 h-10 shrink-0 rounded-xl bg-warning/15 flex items-center justify-center text-warning">
                                        <Pencil size={18} />
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-semibold text-warning">
                                            {isPrivileged && !isProposer ? t('details.editAndFinalize') : t('details.editingYourReport')}
                                        </p>
                                        <p className="text-[11px] text-ink-3 mt-0.5">
                                            {isPrivileged && !isProposer ? t('details.overwriteProposal') : t('details.updateAndNotify')}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Score reporting */}
                        <div className="bg-card rounded-xl border border-ink/10 shadow-panel p-5 mb-5">
                            {!hasPendingProposal && errorBanner()}

                            {/* A tiebreak-pending match already has its main series in — say why more
                                games are being asked for before the form does. */}
                            {isTieBreakPending && (
                                <div className="flex flex-row items-center gap-3 mb-4 p-3.5 rounded-xl bg-warning/[0.08] border border-warning/20">
                                    <Zap size={16} className="text-warning shrink-0" />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-semibold text-warning">{t('details.tiebreakNeeded')}</p>
                                        <p className="text-[11px] text-ink-3 mt-0.5">{t('details.tiebreakNeededBody')}</p>
                                    </div>
                                </div>
                            )}

                            {/* Game by game for a series, one line for a single game. Held back until
                                the details arrive: the format is what decides which of the two forms is
                                correct, and swapping one for the other mid-view reads as a glitch. */}
                            {isLoadingDetails ? (
                                <div className="py-10 flex items-center justify-center">
                                    <Loader2 size={20} className="animate-spin text-primary" />
                                </div>
                            ) : isSeriesMatch ? (
                                seriesEntry('report', { homeName, awayName, homeAvatar, awayAvatar, editable: canSubmit })
                            ) : (
                                singleGameForm({ homeName, awayName, homeAvatar, awayAvatar, disabled: !canSubmit })
                            )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex flex-row gap-3 mb-4">
                            <button
                                type="button"
                                onClick={() => {
                                    if (isEditingProposal) {
                                        setIsEditingProposal(false);
                                        setHomeScore('');
                                        setAwayScore('');
                                        setError(null);
                                    } else {
                                        setHomeScore('');
                                        setAwayScore('');
                                        setError(null);
                                        clearSelectedImages();
                                    }
                                }}
                                className="flex-1 bg-ink/5 rounded-xl py-4 flex items-center justify-center border border-ink/[0.06] hover:bg-ink/[0.08] transition-colors"
                            >
                                <span className="text-sm font-semibold text-ink-3">
                                    {isEditingProposal ? tCommon('cancel') : t('details.clear')}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={async () => { await handleSubmitResult(); setIsEditingProposal(false); }}
                                disabled={submitBlocked}
                                className={cn(
                                    'flex-1 rounded-xl py-4 flex items-center justify-center transition-opacity hover:opacity-90',
                                    submitBlocked ? 'bg-ink/5 border border-ink/[0.06]' : 'bg-primary',
                                )}
                            >
                                {isSubmitting ? (
                                    <Loader2 size={18} className={cn('animate-spin', canSubmit ? 'text-primary-foreground' : 'text-ink-4')} />
                                ) : (
                                    <span
                                        className={cn(
                                            'text-sm font-semibold truncate px-2',
                                            submitBlocked ? 'text-ink-4' : 'text-primary-foreground',
                                        )}
                                    >
                                        {(isRoundLocked && !isHubOwner)
                                            ? t('details.locked')
                                            : reportGated
                                                ? t(checkInBlocksReport ? 'checkIn.blockedShort' : 'verification.blockedShort')
                                            : !canSubmit
                                                ? t('details.viewOnly')
                                                : isEditingProposal
                                                    ? t('details.updateReport')
                                                    : (approvalRequired && !isPrivileged ? t('details.report') : t('details.submit'))}
                                    </span>
                                )}
                            </button>
                        </div>
                    </>
                )}

                {/* Double walkover — admin/owner only. The subtitle spells out what it does. */}
                {canDoubleWalkover && (
                    <div className="mb-5">
                        <div className="h-px bg-ink/[0.08] mb-4" />
                        <button
                            type="button"
                            onClick={() => setShowWalkoverConfirm(true)}
                            disabled={isApplyingWalkover}
                            className="w-full bg-warning/10 border border-warning/25 rounded-xl py-3.5 flex flex-row items-center justify-center gap-2 hover:bg-warning/20 transition-colors disabled:opacity-60"
                        >
                            {isApplyingWalkover ? (
                                <Loader2 size={16} className="animate-spin text-warning" />
                            ) : (
                                <>
                                    <SkipForward size={16} className="text-warning" />
                                    <span className="text-sm font-semibold text-warning">{t('details.doubleWalkoverBtn')}</span>
                                </>
                            )}
                        </button>
                        <p className="text-[11px] text-ink-4 mt-2 text-center px-2 leading-4">
                            {matchDetails?.isTeamSub
                                ? t('details.dwHintGame')
                                : isEliminationMatch
                                    ? t('details.dwHintElimination')
                                    : t('details.dwHintDefault')}
                        </p>
                    </div>
                )}

                {/* Evidence — one collapsed row holding both what's already attached (either side can
                    verify a proposal from it) and the picker. */}
                {(canAttachEvidence || uploadedEvidenceCount > 0) && (
                    <EvidenceSection
                        className="mb-5"
                        uploadedCount={uploadedEvidenceCount}
                        pendingCount={selectedImages.length}
                        onAdd={canAttachEvidence ? pickImages : undefined}
                        open={isEvidenceOpen}
                        onToggle={setIsEvidenceOpen}
                    >
                        {uploadedEvidenceCount > 0 && (
                            <div className={cn(canAttachEvidence && 'mb-4')}>
                                <p className="text-xs font-semibold text-ink-4 mb-2">{t('details.uploaded')}</p>
                                {uploadedGallery(uploadedEvidence)}
                            </div>
                        )}

                        {canAttachEvidence && pendingOrDropzone(t('details.tapToAddScreenshots'))}

                        {canAttachEvidence && selectedImages.length > 0 && submitFormSuppressed && (
                            <button
                                type="button"
                                onClick={handleUploadOnly}
                                className="mt-3 w-full bg-indigo-500/10 rounded-xl py-3 flex flex-row items-center justify-center gap-2 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                            >
                                {isUploadingEvidence ? (
                                    <Loader2 size={14} className="animate-spin text-info" />
                                ) : (
                                    <>
                                        <CloudUpload size={14} className="text-info" />
                                        <span className="text-xs font-semibold text-info">{t('details.uploadEvidence')}</span>
                                    </>
                                )}
                            </button>
                        )}
                    </EvidenceSection>
                )}
            </div>
        );
    };

    const clearScheduleNames = sideNames();

    return (
        <>
            <div
                className="fixed inset-0 z-50 flex flex-col bg-pine/40 backdrop-blur-[3px] sm:p-6 xl:p-8 animate-fade-in"
                role="dialog"
                aria-modal="true"
                aria-label={`${tournamentName} — ${roundName}`}
            >
                {/* Hidden picker driving every "Add evidence" affordance. */}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept={EVIDENCE_ACCEPT}
                    multiple
                    className="hidden"
                    onChange={e => { void handleFilesPicked(e.target.files); }}
                />

                <div className={cn('mx-auto w-full flex-1 flex flex-col min-h-0 bg-background sm:rounded-xl sm:border sm:border-ink/10 overflow-hidden shadow-float', chatDocked ? 'max-w-[1240px]' : 'max-w-4xl')}>
                    {/* Header bar: title left, tools and close right — the desktop dialog convention. */}
                    <div className="flex flex-row items-center justify-between gap-4 px-6 py-4 border-b border-ink/[0.08] bg-card shrink-0">
                        <div className="flex flex-col min-w-0">
                            <span className="text-[17px] font-semibold text-ink truncate">{tournamentName}</span>
                            {roundName && <span className="text-sm text-ink-4 mt-0.5 truncate">{roundName}</span>}
                        </div>
                        <div className="flex flex-row items-center gap-2 shrink-0">
                        {/* Same 40px footprint whichever way it renders, so the title stays centred
                            and nothing shifts when the user moves between tabs. */}
                        {(activeTab === 'chat' || chatDocked) && showChatTab && chatMute.isMuted !== null && (
                            <button
                                type="button"
                                onClick={chatMute.toggle}
                                disabled={chatMute.isSaving}
                                aria-pressed={chatMute.isMuted}
                                aria-label={t('chat.chat')}
                                title={t('chat.chat')}
                                className={cn(
                                    'web-icon-button',
                                    chatMute.isMuted && 'border-warning/30 bg-warning/10 text-warning hover:bg-warning/20 hover:text-warning',
                                    chatMute.isSaving && 'opacity-50',
                                )}
                            >
                                {chatMute.isMuted ? <BellOff size={17} /> : <Bell size={17} />}
                            </button>
                        )}
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label={tCommon('close')}
                                title={tCommon('close')}
                                className="web-icon-button"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 min-h-0 flex flex-row">
                    <div className="flex-1 min-w-0 flex flex-col">

                    {/* Match / Chat / Schedule / Stream tabs. The bar appears if any of the optional
                        ones is available; Match is always present. */}
                    {((showChatTab && !chatDocked) || showStreamTab || showScheduleTab || showInsightsTab) && (
                        <div className="flex flex-row mx-6 mt-4 mb-2 rounded-lg p-1 bg-background-deep/80 shrink-0">
                            <TabButton active={bodyTab === 'match'} onClick={() => setActiveTab('match')}>
                                <span className={cn(tabLabelClass, 'truncate')}>{t('tournament:details.match')}</span>
                            </TabButton>
                            {showInsightsTab && <TabButton active={bodyTab === 'insights'} onClick={() => setActiveTab('insights')}><span className={cn(tabLabelClass, 'truncate')}>{t('insights.tab')}</span></TabButton>}
                            {showChatTab && !chatDocked && (
                                <TabButton active={activeTab === 'chat'} onClick={() => setActiveTab('chat')}>
                                    <span className="flex flex-row items-center gap-1.5 min-w-0">
                                        <MessagesSquare size={12} className="shrink-0" />
                                        <span className={cn(tabLabelClass, 'truncate')}>{t('chat.chat')}</span>
                                        {adminHelpRequested && <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-warning shrink-0" />}
                                    </span>
                                </TabButton>
                            )}
                            {showScheduleTab && (
                                <TabButton active={bodyTab === 'schedule'} onClick={() => setActiveTab('schedule')}>
                                    <span className="flex flex-row items-center gap-1.5 min-w-0">
                                        <span className={cn(tabLabelClass, 'truncate')}>{t('adminAvailability.tab')}</span>
                                        {scheduleNeedsAttention && <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-warning shrink-0" />}
                                    </span>
                                </TabButton>
                            )}
                            {showStreamTab && (
                                <TabButton active={bodyTab === 'stream'} onClick={() => setActiveTab('stream')}>
                                    <span className="flex flex-row items-center gap-1.5 min-w-0">
                                        <span className={cn(tabLabelClass, 'truncate')}>{tCommon('stream')}</span>
                                        {hasLiveStream && (
                                            <span className="flex flex-row items-center gap-1 bg-red-500/15 px-1.5 py-0.5 rounded-md shrink-0">
                                                <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-red-500" />
                                                <span className="text-[10px] font-semibold text-destructive">{t('details.liveBadge')}</span>
                                            </span>
                                        )}
                                    </span>
                                </TabButton>
                            )}
                        </div>
                    )}

                    {isLoadingDetails && !matchDetails && (
                        <div className="py-2 flex justify-center shrink-0">
                            <Loader2 size={18} className="animate-spin text-primary" />
                        </div>
                    )}

                    {bodyTab === 'insights' && showInsightsTab && matchDetails ? (
                        <div className="flex-1 min-h-0 overflow-y-auto"><MatchInsightsPanel primary={{ id: isAway ? matchDetails.awayUserId : matchDetails.homeUserId, name: isAway ? awayIdentity.username : homeIdentity.username }} opponent={{ id: isAway ? matchDetails.homeUserId : matchDetails.awayUserId, name: isAway ? homeIdentity.username : awayIdentity.username }} onPlayerPress={navigateToProfile} /></div>
                    ) : bodyTab === 'schedule' && showScheduleTab && adminAvailability ? (
                        <div className="flex-1 min-h-0 overflow-y-auto px-6 pt-2 pb-8">
                            {/* Every other error banner lives in the result tab, which is not on
                                screen here — a failed cancel would otherwise fail silently. */}
                            {errorBanner('mb-3')}
                            <AdminAvailabilityPanel
                                availability={adminAvailability}
                                onClearSchedule={() => setShowClearScheduleConfirm(true)}
                                isClearingSchedule={isClearingSchedule}
                            />
                        </div>
                    ) : bodyTab === 'stream' && showStreamTab ? (
                        <div className="flex-1 min-h-0 overflow-y-auto px-6 pt-2 pb-6">
                            <MatchStreamPanel
                                matchId={matchId}
                                isParticipant={isParticipant}
                                isCompleted={effectiveStatus === 'completed'}
                                currentUserId={user?.id}
                                initialStreams={streams}
                                onStreamsChange={setStreams}
                            />
                        </div>
                    ) : bodyTab === 'chat' && showChatTab ? (
                        <MatchChatPanel
                            matchId={matchId}
                            active={visible && activeTab === 'chat'}
                            participantIds={[home?.userId, away?.userId, matchDetails?.homeUserId, matchDetails?.awayUserId]}
                            avatarsByUserId={chatAvatars}
                            readOnly={isChatReadOnly}
                            requireAvailability={chatRequiresAvailability}
                            onOpenAvailability={openAvailabilityFromChat}
                            accessRefreshKey={availabilityVersion}
                        />
                    ) : (
                        <div className="flex-1 min-h-0 overflow-y-auto pb-10">
                            {effectiveStatus === 'completed' ? (
                                renderCompletedMatch()
                            ) : (effectiveStatus === 'scheduled' || effectiveStatus === 'ready_phase') ? (
                                renderScheduledMatch()
                            ) : currentStatus === 'pending_availability' ? (
                                // The scheduling choices wait for the details (the loader above
                                // stands in), so the "agreed outside the app" shortcut never pops in
                                // above a calendar card that is already on screen.
                                isLoadingDetails && !matchDetails ? null : <div className="px-5 mt-4">
                                    <HourlyAvailabilityPicker
                                        deadline={localDeadline}
                                        opponentName={opponentName}
                                        opponentAvatarUrl={matchDetails?.awayUserAvatarUrl || undefined}
                                        opponentAvailability={opponentSlots}
                                        initialSlots={mySlots}
                                        onSubmit={async (_slots: string[], dateTimeSlots: string[]) => {
                                            try {
                                                setIsSubmitting(true);
                                                const response = await authenticatedFetch(ENDPOINTS.SUBMIT_MATCH_AVAILABILITY, {
                                                    method: 'POST',
                                                    body: JSON.stringify({ matchId, selectedSlots: dateTimeSlots }),
                                                });
                                                // A rejected submit has to reach the picker so it can undo its
                                                // optimistic state — swallowing it left the player sure they had
                                                // answered when nothing was saved.
                                                if (!response.ok) {
                                                    const text = await response.text().catch(() => '');
                                                    throw new Error(text || t('schedule.submitFailed'));
                                                }
                                                const result = await response.json();
                                                if (result.data?.confirmedTime) {
                                                    // parseUtcDate, not new Date(): the backend serializes without a
                                                    // Z suffix, so raw parsing reads UTC as local and shifts the time.
                                                    const confirmedDate = parseUtcDate(result.data.confirmedTime);
                                                    setConfirmedTime(confirmedDate.toLocaleString(dateLocale()));
                                                    setConfirmedTimeIso(result.data.confirmedTime);
                                                    setCurrentStatus('scheduled');
                                                }
                                                // This side has offered hours now — a chat locked until
                                                // then asks the server again.
                                                setAvailabilityVersion(version => version + 1);
                                                if (onMatchUpdate) onMatchUpdate();
                                            } catch (err) {
                                                console.error('Error submitting availability:', err);
                                                throw err;
                                            } finally {
                                                setIsSubmitting(false);
                                            }
                                        }}
                                        openRequested={calendarRequested}
                                        onOpenRequestHandled={() => setCalendarRequested(false)}
                                        onMarkScheduled={isParticipant && allowScheduleOutsideApp ? async () => {
                                            // "Already agreed on a time?" — the mobile MatchScheduleCard's own copy of
                                            // this modal owns this call; MatchDetailsModal never passed it. Wired here so
                                            // the single web modal covers both entry points.
                                            try {
                                                setIsSubmitting(true);
                                                const response = await authenticatedFetch(ENDPOINTS.SET_MATCH_SCHEDULED(matchId), {
                                                    method: 'POST',
                                                });
                                                if (response.ok) {
                                                    setCurrentStatus('scheduled');
                                                    setConfirmedTime(t('card.agreedOutsideApp'));
                                                    setConfirmedTimeIso(undefined);
                                                    if (onMatchUpdate) onMatchUpdate();
                                                } else {
                                                    setError(await response.text().catch(() => t('card.markScheduledFailed')));
                                                }
                                            } catch (err: any) {
                                                setError(err.message || t('card.genericError'));
                                            } finally {
                                                setIsSubmitting(false);
                                            }
                                        } : undefined}
                                    />
                                    {errorBanner('mt-4')}
                                </div>
                            ) : (
                                <div className="py-10 flex items-center justify-center">
                                    <p className="text-muted-foreground italic">{t('details.schedulingNotSupported')}</p>
                                </div>
                            )}

                            {/* Admin-help escalation — request (participants) / resolve (admins) */}
                            {(isParticipant || isPrivileged) && matchDetails && (
                                <div className="mx-5 mt-2 mb-6">
                                    <AdminHelpSection
                                        matchId={matchId}
                                        requested={adminHelpRequested}
                                        requestedByMe={adminHelpRequestedByMe}
                                        isParticipant={isParticipant}
                                        canResolve={isPrivileged}
                                        onChanged={() => {
                                            fetchMatchDetails();
                                            if (onMatchUpdate) onMatchUpdate();
                                        }}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                    </div>

                    {chatDocked && (
                        <aside aria-label={t('chat.chat')} className="flex w-[380px] shrink-0 flex-col border-l border-ink/[0.08] bg-card xl:w-[420px]">
                            <div className="flex items-center gap-2 border-b border-ink/[0.08] px-5 py-3">
                                <MessagesSquare size={16} className="text-ink-4" />
                                <h3 className="text-sm font-semibold text-ink">{t('chat.chat')}</h3>
                                {adminHelpRequested && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-warning" />}
                            </div>
                            <MatchChatPanel
                                matchId={matchId}
                                active={visible}
                                participantIds={[home?.userId, away?.userId, matchDetails?.homeUserId, matchDetails?.awayUserId]}
                                avatarsByUserId={chatAvatars}
                                readOnly={isChatReadOnly}
                                requireAvailability={chatRequiresAvailability}
                                onOpenAvailability={openAvailabilityFromChat}
                                accessRefreshKey={availabilityVersion}
                            />
                        </aside>
                    )}
                    </div>
                </div>
            </div>

            {/* Every mobile Alert.alert lands here. */}
            <ConfirmationModal
                visible={!!actionConfirm}
                onClose={() => setActionConfirm(null)}
                onConfirm={() => actionConfirm?.run()}
                title={actionConfirm?.title ?? ''}
                message={actionConfirm?.message ?? ''}
                confirmText={actionConfirm?.confirmText ?? tCommon('confirm')}
                cancelText={tCommon('cancel')}
                isDestructive={actionConfirm?.destructive ?? true}
                isLoading={isDeletingResult || isSubmitting}
                stacked
            />

            <ConfirmationModal
                visible={showWalkoverConfirm}
                onClose={() => setShowWalkoverConfirm(false)}
                onConfirm={submitDoubleWalkover}
                title={t('details.doubleWalkoverTitle')}
                message={walkoverMessage}
                confirmText={t('details.doubleWalkover')}
                cancelText={tCommon('cancel')}
                isLoading={isApplyingWalkover}
                stacked
            />

            {/* Destructive for the players (their offered hours go with the time), so it is confirmed
                and spells out the consequence. Backend re-checks permission and state. */}
            <ConfirmationModal
                visible={showClearScheduleConfirm}
                onClose={() => setShowClearScheduleConfirm(false)}
                onConfirm={submitClearSchedule}
                title={t('adminAvailability.clearScheduleTitle')}
                message={t('adminAvailability.clearScheduleBody', clearScheduleNames)}
                confirmText={t('adminAvailability.clearScheduleConfirm')}
                cancelText={tCommon('cancel')}
                isLoading={isClearingSchedule}
                stacked
            />

            {/* Admin just settled a match with an open help request — offer to close it in one go. */}
            <ConfirmationModal
                visible={showResolveHelpPrompt}
                onClose={closeAfterPrompt}
                onConfirm={confirmResolveHelp}
                title={t('details.closeHelpTitle')}
                message={t('details.closeHelpMessage', { summary: settleSummary, name: adminHelpRequesterName || t('details.aPlayer') })}
                confirmText={t('details.markResolved')}
                cancelText={t('details.keepItOpen')}
                isDestructive={false}
                isLoading={isResolvingHelp}
                stacked
            />

            {/* Fullscreen evidence preview — image or clip. */}
            <EvidencePreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
        </>
    );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'flex-1 min-w-0 py-2 px-2 flex items-center justify-center rounded-md text-sm font-medium transition-colors',
                active ? 'bg-card text-ink shadow-sm shadow-ink/10' : 'bg-transparent text-ink-3 hover:bg-card/60 hover:text-ink',
            )}
        >
            {children}
        </button>
    );
}

/**
 * One player column of a score card — avatar with an optional winner ring, both names, and the
 * winner pill.
 */
function ScoreSide({
    name,
    nickname,
    tone,
    reserveNickname,
    avatar,
    winnerLabel,
    hideWinnerSlot = false,
    onClick,
}: {
    name: string;
    nickname?: string | null;
    tone: 'home' | 'away';
    reserveNickname: boolean;
    avatar: string;
    /** Set on the winning side only; the slot is still rendered so names stay at the same height. */
    winnerLabel?: string;
    /** The proposal card has no winner yet — drop the reserved slot entirely there. */
    hideWinnerSlot?: boolean;
    onClick: () => void;
}) {
    const isWinner = !!winnerLabel;
    return (
        <button type="button" onClick={onClick} className="flex-1 min-w-0 flex flex-col items-center hover:opacity-80 transition-opacity">
            {/* Fixed-size wrapper so the winner border doesn't shift layout. */}
            <span
                className="block overflow-hidden"
                style={{
                    width: 60,
                    height: 60,
                    borderRadius: 16,
                    border: `2px solid ${isWinner ? 'rgba(11,132,87,0.4)' : 'transparent'}`,
                }}
            >
                <PlayerAvatar src={avatar} name={name} size="lg" className="rounded-xl border-0" />
            </span>
            <PlayerIdentity
                className="mt-2.5"
                username={name}
                nickname={nickname}
                tone={tone}
                reserveNicknameSpace={reserveNickname}
            />
            {!hideWinnerSlot && (
                <span className="mt-1.5 h-5 flex items-center justify-center">
                    {isWinner && (
                        <span className="bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20 text-[8px] font-semibold text-primary">
                            {winnerLabel}
                        </span>
                    )}
                </span>
            )}
        </button>
    );
}
