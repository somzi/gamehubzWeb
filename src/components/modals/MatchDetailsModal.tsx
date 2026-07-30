import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AlertCircle,
    CloudUpload,
    Images,
    Loader2,
    MessagesSquare,
    Pencil,
    SkipForward,
    Trash2,
    X,
} from 'lucide-react';
import { HourlyAvailabilityPicker } from '../match/HourlyAvailabilityPicker';
import { MatchTimingStrip } from '../match/MatchTimingStrip';
import { EvidenceSection } from '../match/EvidenceSection';
import { MatchChatPanel } from '../match/MatchChatPanel';
import { MatchStreamPanel } from '../match/MatchStreamPanel';
import { AdminHelpSection } from '../match/AdminHelpSection';
import { ConfirmationModal } from './ConfirmationModal';
import { MatchStreamStatus } from '../../types/stream';
import type { MatchStream } from '../../types/stream';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { API_BASE_URL, ENDPOINTS, authenticatedFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { MAX_FILE_SIZE, formatFileSize, getOptimizedCloudinaryUrl, isFileSizeValid } from '../../lib/image';
import { cn, parseUtcDate } from '../../lib/utils';
import { MatchStage } from '../../types/tournament';

export type MatchStatus = 'pending_availability' | 'scheduled' | 'ready_phase' | 'completed';

export interface MatchResultDetailDto {
    /**
     * Backend MatchStatus (1 Pending / 2 Scheduled / 3 Live / 4 Completed / 5 NoShow). Optional —
     * older backends don't send it; used to detect a settled match (Completed or NoShow) when the
     * modal was opened from a deep link with no bracket context.
     */
    status?: number;
    homeUser: string;
    homeUserId: string;
    awayUser: string;
    awayUserId: string;
    homeUserScore: number;
    awayUserScore: number;
    evidences: string[];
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
    /**
     * True when this match is one game of a team tie (resolved out of the parent team-match DTO).
     * Drives the team-aware double-walkover copy.
     */
    isTeamSub?: boolean;
}

/** A screenshot the user picked but hasn't uploaded yet, plus its preview object URL. */
interface PendingImage {
    file: File;
    url: string;
}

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

/**
 * Web port of gamehubz-mobile/src/components/modals/MatchDetailsModal.tsx.
 *
 * Everything the mobile modal does is here: availability picker, result reporting, the
 * approval-proposal flow, edit/delete with the cascade-reopen confirmation, double walkover,
 * evidence upload, admin-help escalation, chat and streams.
 *
 * The interaction shape differs where RN and the web genuinely differ: every `Alert.alert`
 * confirmation becomes a `ConfirmationModal` (so the cascade listing is readable rather than
 * squeezed into an alert body), the expo-image-picker becomes a hidden `<input type="file">`, and
 * the keyboard-avoidance machinery is dropped — the browser handles that.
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
    const navigate = useNavigate();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Availability state
    const [mySlots, setMySlots] = useState<string[]>(myAvailability);
    const [opponentSlots, setOpponentSlots] = useState<string[]>(opponentAvailability);
    const [confirmedTime, setConfirmedTime] = useState<string | undefined>(scheduledTime);
    // Raw backend timestamp behind confirmedTime — the timing strip formats it itself (clock + date
    // on separate lines), which a pre-localized string can't be split back into.
    const [confirmedTimeIso, setConfirmedTimeIso] = useState<string | undefined>(undefined);
    const [currentStatus, setCurrentStatus] = useState<MatchStatus>(status);
    const [localDeadline, setLocalDeadline] = useState<string>(deadline);

    // Reporting state
    const [homeScore, setHomeScore] = useState('');
    const [awayScore, setAwayScore] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [selectedImages, setSelectedImages] = useState<PendingImage[]>([]);

    // Details for completed matches
    const [matchDetails, setMatchDetails] = useState<MatchResultDetailDto | null>(null);
    const [isLoadingDetails, setIsLoadingDetails] = useState(false);

    // Backend MatchStatus.NoShow (5): a fixture an admin closed as a double walkover. Terminal like
    // Completed — and reversible — so it shares the completed rendering path, with its own framing
    // (no score, no winner) and relabelled actions.
    const isNoShow = matchDetails?.status === 5;

    const [previewImage, setPreviewImage] = useState<string | null>(null);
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
    const [settleSummary, setSettleSummary] = useState('Result saved');

    const [activeTab, setActiveTab] = useState<'match' | 'chat' | 'stream'>(defaultTab);

    // Streams for this match — drives the Stream tab (live POVs + replays) and its LIVE dot.
    const [streams, setStreams] = useState<MatchStream[]>([]);

    const [isUploadingEvidence, setIsUploadingEvidence] = useState(false);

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
        setSelectedImages([]);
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

    // Revoke the object URLs the file picker minted, so a long session doesn't leak blobs.
    useEffect(() => () => { selectedImages.forEach(img => URL.revokeObjectURL(img.url)); },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []);

    // Escape closes the topmost layer: the image preview first, then the modal itself.
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (previewImage) setPreviewImage(null);
            else if (!actionConfirm && !showResolveHelpPrompt && !showWalkoverConfirm) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, previewImage, actionConfirm, showResolveHelpPrompt, showWalkoverConfirm, onClose]);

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
            homeUserScore: sub?.homeScore ?? sub?.HomeScore ?? 0,
            awayUserScore: sub?.awayScore ?? sub?.AwayScore ?? 0,
            evidences: sub?.evidences || sub?.Evidences || [],
            scheduledTime: data.scheduledTime || data.ScheduledTime,
            homeUserAvatarUrl: formatAvatarUrl(hp?.avatarUrl || hp?.AvatarUrl),
            awayUserAvatarUrl: formatAvatarUrl(ap?.avatarUrl || ap?.AvatarUrl),
            requireResultApproval: data.requireResultApproval ?? data.RequireResultApproval ?? false,
            proposedHomeScore: sub?.proposedHomeScore ?? sub?.ProposedHomeScore ?? null,
            proposedAwayScore: sub?.proposedAwayScore ?? sub?.ProposedAwayScore ?? null,
            proposedByUserId: sub?.proposedByUserId ?? sub?.ProposedByUserId ?? null,
            adminHelpRequested: sub?.adminHelpRequested ?? sub?.AdminHelpRequested ?? false,
            adminHelpRequestedByUserId: sub?.adminHelpRequestedByUserId ?? sub?.AdminHelpRequestedByUserId ?? null,
            isTeamSub: true,
        };
    };

    const fetchMatchDetails = async () => {
        if (!matchId) return;
        setIsLoadingDetails(true);
        setError(null);
        try {
            // Combo endpoint: details + streams + availability in one round-trip.
            const response = await authenticatedFetch(ENDPOINTS.GET_MATCH_DETAILS_FULL(matchId));
            if (response.ok) {
                const envelope = await response.json();
                // /details/full response shape: { details, streams, availability? }. Older /details
                // returned the details DTO at the top level, so fall back to that.
                const data = envelope?.details ?? envelope?.Details ?? envelope;
                const inlineStreams = envelope?.streams ?? envelope?.Streams;
                if (Array.isArray(inlineStreams)) setStreams(inlineStreams);
                const inlineAvailability = envelope?.availability ?? envelope?.Availability;
                if (inlineAvailability) {
                    if (inlineAvailability.mySlots) setMySlots(inlineAvailability.mySlots);
                    if (inlineAvailability.opponentSlots) setOpponentSlots(inlineAvailability.opponentSlots);
                    if (inlineAvailability.matchDeadline) setLocalDeadline(inlineAvailability.matchDeadline);
                    if (inlineAvailability.confirmedTime) {
                        const confirmedDate = parseUtcDate(inlineAvailability.confirmedTime);
                        setConfirmedTime(confirmedDate.toLocaleString());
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
                        homeUserScore: data.homeUserScore ?? data.HomeUserScore ?? 0,
                        awayUserScore: data.awayUserScore ?? data.AwayUserScore ?? 0,
                        evidences: data.evidences || data.Evidences || [],
                        scheduledTime: data.scheduledTime || data.ScheduledTime,
                        homeUserAvatarUrl: formatAvatarUrl(data.homeUserAvatarUrl || data.HomeUserAvatarUrl),
                        awayUserAvatarUrl: formatAvatarUrl(data.awayUserAvatarUrl || data.AwayUserAvatarUrl),
                        requireResultApproval: data.requireResultApproval ?? data.RequireResultApproval ?? false,
                        proposedHomeScore: data.proposedHomeScore ?? data.ProposedHomeScore ?? null,
                        proposedAwayScore: data.proposedAwayScore ?? data.ProposedAwayScore ?? null,
                        proposedByUserId: data.proposedByUserId ?? data.ProposedByUserId ?? null,
                        adminHelpRequested: data.adminHelpRequested ?? data.AdminHelpRequested ?? false,
                        adminHelpRequestedByUserId: data.adminHelpRequestedByUserId ?? data.AdminHelpRequestedByUserId ?? null,
                    };
                setMatchDetails(normalizedData);
                if (normalizedData.scheduledTime) {
                    const date = parseUtcDate(normalizedData.scheduledTime);
                    setConfirmedTimeIso(normalizedData.scheduledTime);
                    setConfirmedTime(date.toLocaleString(undefined, {
                        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                    }));
                }
            } else {
                setError('Failed to load match results');
            }
        } catch (err) {
            console.error('Error fetching match details:', err);
            setError('An error occurred while loading results');
        } finally {
            setIsLoadingDetails(false);
            setIsEditMode(false);
        }
    };

    useEffect(() => {
        if (visible && matchId) {
            // /details/full returns details + streams + the caller's availability in one round-trip.
            fetchMatchDetails();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, status, matchId, evidences, home, away]);

    // ─── Evidence picking ────────────────────────────────────────────────
    const pickImages = () => fileInputRef.current?.click();

    const handleFilesPicked = (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const list = Array.from(files);
        const oversized = list.filter(f => !isFileSizeValid(f));

        if (oversized.length > 0) {
            const oversizedNames = oversized.map(f => f.name || 'Image').join(', ');
            setError(`Some images are too large: ${oversizedNames}. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`);
        }

        const valid = list.filter(f => isFileSizeValid(f));
        if (valid.length > 0) {
            setSelectedImages(prev => [...prev, ...valid.map(file => ({ file, url: URL.createObjectURL(file) }))]);
        }
        // Reset the input so re-picking the same file fires change again.
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const removeImage = (url: string) => {
        setSelectedImages(prev => {
            const target = prev.find(img => img.url === url);
            if (target) URL.revokeObjectURL(target.url);
            return prev.filter(img => img.url !== url);
        });
    };

    const handleUploadOnly = async () => {
        if (!matchId || selectedImages.length === 0) return;

        setIsUploadingEvidence(true);
        setError(null);

        try {
            const formData = new FormData();
            selectedImages.forEach((img, index) => {
                formData.append('files', img.file, img.file.name || `evidence-${index}.jpg`);
            });

            const response = await authenticatedFetch(ENDPOINTS.UPLOAD_MATCH_EVIDENCE(matchId), {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || 'Failed to upload images');
            }

            selectedImages.forEach(img => URL.revokeObjectURL(img.url));
            setSelectedImages([]);
            if (onMatchUpdate) onMatchUpdate();
            fetchMatchDetails();
        } catch (err: any) {
            setError(err.message || 'An error occurred while uploading evidence');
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
    const effectiveStatus: MatchStatus = matchDetails?.status === 4 || isNoShow ? 'completed' : status;
    const effectiveHome = home ?? (matchDetails?.homeUser
        ? { userId: matchDetails.homeUserId, username: matchDetails.homeUser, score: null }
        : undefined);
    const effectiveAway = away ?? (matchDetails?.awayUser
        ? { userId: matchDetails.awayUserId, username: matchDetails.awayUser, score: null }
        : undefined);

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
    // Opponent (or any privileged user) can confirm; the proposer cannot self-approve.
    const canDecideOnProposal = hasPendingProposal && !isProposer && (isParticipant || isPrivileged);

    /**
     * Double walkover: admin/owner only, on an unplayed match with both players set. Elimination
     * matches additionally need somewhere to advance the surviving opponent into. Group/league/Swiss
     * matches close as a NoShow double forfeit instead. Backend re-validates.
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
    // Streaming is relevant once a match is scheduled (live POVs) or done (replay).
    const showStreamTab = effectiveStatus !== 'pending_availability';
    const hasLiveStream = streams.some(s => s.status === MatchStreamStatus.Live);
    // Completed matches keep the conversation visible but block new messages. A no-show stays
    // writable: it's the state players contest and the admin can still reopen it.
    const isChatReadOnly = effectiveStatus === 'completed' && !isNoShow;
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
                throw new Error(text || 'Failed to resolve the help request');
            }
            if (onMatchUpdate) onMatchUpdate();
            closeAfterPrompt();
        } catch {
            // The result itself is already saved, so don't lose it behind an error toast — keep the
            // modal open with the message and the AdminHelpSection's "Mark Resolved" for a retry.
            // Refetch first: fetchMatchDetails clears `error` on entry and would wipe the message.
            setShowResolveHelpPrompt(false);
            await fetchMatchDetails();
            setError(`${settleSummary}, but the help request could not be closed — use "Mark Resolved" below to try again.`);
        } finally {
            setIsResolvingHelp(false);
        }
    };

    // ─── Mutations ───────────────────────────────────────────────────────
    const handleSubmitResult = async (cascade: boolean = false) => {
        if (!matchId || !tournamentId) return;
        if (homeScore === '' || awayScore === '') {
            setError('Please enter scores for both players');
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const response = await authenticatedFetch(ENDPOINTS.REPORT_MATCH_RESULT, {
                method: 'POST',
                body: JSON.stringify({
                    MatchId: matchId,
                    HomeScore: parseInt(homeScore, 10),
                    AwayScore: parseInt(awayScore, 10),
                    TournamentId: tournamentId,
                    Cascade: cascade,
                }),
            });

            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || 'Failed to report result');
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

            if (onMatchUpdate) onMatchUpdate(freshStructure);

            if (willCreateProposal) {
                setHomeScore('');
                setAwayScore('');
                setSelectedImages([]);
                await fetchMatchDetails();
            } else {
                finishAfterSettle(isEditMode ? 'Result updated' : 'Result saved');
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred while reporting result');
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
                throw new Error(text || 'Failed to approve result');
            }
            if (onMatchUpdate) onMatchUpdate();
            finishAfterSettle('Result approved');
        } catch (err: any) {
            setError(err.message || 'An error occurred while approving the result');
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
                throw new Error(text || 'Failed to reject result');
            }
            if (onMatchUpdate) onMatchUpdate();
            await fetchMatchDetails();
        } catch (err: any) {
            setError(err.message || 'An error occurred while rejecting the result');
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
                throw new Error(text || 'Failed to delete result');
            }
            if (onMatchUpdate) onMatchUpdate();
            onClose();
        } catch (err: any) {
            setError(err.message || 'An error occurred while deleting the result');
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
        const side = isUpper ? `Round ${round}` : `Losers R${round}`;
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
                    title: isNoShow ? 'Undo no-show?' : 'Delete result?',
                    message: isNoShow
                        ? 'This reopens the match so it can be played or reported normally. Standings are unaffected — a no-show never counted.'
                        : 'This clears the score and winner and reopens the match. You can report the result again afterwards.',
                    confirmText: isNoShow ? 'Undo' : 'Delete',
                    destructive: true,
                    run: () => onConfirm(false),
                });
            } else {
                setActionConfirm({
                    title: 'Save changes?',
                    message: isNoShow
                        ? 'This replaces the no-show with a real result and counts it towards the standings.'
                        : 'This changes the winner and re-advances the bracket.',
                    confirmText: 'Save',
                    destructive: false,
                    run: () => onConfirm(false),
                });
            }
            return;
        }

        const list = affected.map(a => `•  ${describeAffected(a)}`).join('\n');
        const verb = mode === 'delete' ? 'Deleting' : 'Changing';
        setActionConfirm({
            title: `${count} linked result${count > 1 ? 's' : ''} will also be reopened`,
            message: `${verb} this result first reopens ${count} already-played match${count > 1 ? 'es' : ''} below it — their scores will be cleared and they'll have to be played again:\n\n${list}\n\nThis cannot be undone. Continue?`,
            confirmText: mode === 'delete' ? 'Delete all' : 'Change & reopen',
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
        if (homeScore === '' || awayScore === '') {
            setError('Please enter scores for both players');
            return;
        }
        const newHome = parseInt(homeScore, 10);
        const newAway = parseInt(awayScore, 10);
        const oldHome = matchDetails?.homeUserScore ?? 0;
        const oldAway = matchDetails?.awayUserScore ?? 0;

        const scoresUnchanged = newHome === oldHome && newAway === oldAway;
        const winnerUnchanged =
            scoresUnchanged ||
            (oldHome > oldAway && newHome > newAway) ||
            (oldAway > oldHome && newAway > newHome);

        if (winnerUnchanged) {
            setActionConfirm({
                title: 'Save changes?',
                message: 'This updates the result. The winner stays the same, so the rest of the bracket is unaffected.',
                confirmText: 'Save',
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
                throw new Error(text || 'Failed to apply double walkover');
            }
            if (onMatchUpdate) onMatchUpdate();
            finishAfterSettle('Double walkover applied');
        } catch (err: any) {
            setError(err.message || 'An error occurred while applying the double walkover');
        } finally {
            setIsApplyingWalkover(false);
        }
    };

    const walkoverMessage = (() => {
        const homeName = home?.username || matchDetails?.homeUser || 'Player 1';
        const awayName = away?.username || matchDetails?.awayUser || 'Player 2';
        if (matchDetails?.isTeamSub) {
            return `Neither ${homeName} nor ${awayName} played this game, so it closes as a no-show and counts for neither team. The tie is decided by the games that were played — if none end up played, the whole tie is voided (both teams out, or zero points in a league). You can still enter a real result later. Continue?`;
        }
        return isEliminationMatch
            ? `Neither ${homeName} nor ${awayName} played, so both are eliminated and their opponent advances by walkover. This usually can't be undone once the opponent moves on. Continue?`
            : `Neither ${homeName} nor ${awayName} played, so the match closes as a no-show: no points for either player (not a draw) and the round can continue. You can still enter a real result later. Continue?`;
    })();

    const handleCancelEdit = () => {
        setIsEditMode(false);
        setHomeScore('');
        setAwayScore('');
        setSelectedImages([]);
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
    const scoreInput = (value: string, onChange: (v: string) => void, disabled = false) => (
        <input
            type="text"
            inputMode="numeric"
            className={cn(
                'bg-white/5 w-20 h-14 rounded-2xl text-center text-2xl font-black text-white border border-white/10 outline-none focus:border-primary/40 transition-colors placeholder:text-[#334155]',
                disabled && 'opacity-40',
            )}
            placeholder="0"
            value={value}
            onChange={e => onChange(e.target.value.replace(/[^0-9]/g, ''))}
            disabled={disabled}
        />
    );

    const uploadedGallery = (urls: string[], width: number, height: number) => (
        <div className="flex flex-row gap-3 overflow-x-auto pb-1">
            {urls.map((url, idx) => (
                <button key={idx} type="button" onClick={() => setPreviewImage(url)} className="shrink-0">
                    <span className="block rounded-2xl overflow-hidden border border-white/5">
                        <img
                            src={getOptimizedCloudinaryUrl(url, 400)}
                            alt={`Evidence ${idx + 1}`}
                            loading="lazy"
                            style={{ width, height, backgroundColor: '#1E293B' }}
                            className="object-cover"
                        />
                    </span>
                </button>
            ))}
        </div>
    );

    const pendingGallery = () => (
        <div className="flex flex-row gap-3 overflow-x-auto pb-1">
            {selectedImages.map(img => (
                <div key={img.url} className="relative shrink-0 mb-2">
                    <span className="block rounded-2xl overflow-hidden border border-white/5">
                        <img src={img.url} alt="" style={{ width: 80, height: 80 }} className="object-cover" />
                    </span>
                    <button
                        type="button"
                        onClick={() => removeImage(img.url)}
                        aria-label="Remove image"
                        className="absolute -top-1.5 -right-1.5 bg-red-500 w-5 h-5 rounded-full flex items-center justify-center border-2 border-background-deep text-white"
                    >
                        <X size={10} />
                    </button>
                </div>
            ))}
        </div>
    );

    const dropzone = (label: string) => (
        <button
            type="button"
            onClick={pickImages}
            className="w-full h-20 border border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center bg-white/[0.02] hover:bg-white/[0.04] transition-colors"
        >
            <Images size={22} className="text-slate-700" />
            <span className="text-[10px] text-slate-600 mt-1 font-bold">{label}</span>
        </button>
    );

    const renderCompletedMatch = () => {
        if (isLoadingDetails) {
            return (
                <div className="flex flex-col items-center justify-center py-20">
                    <Loader2 size={32} className="animate-spin text-primary" />
                    <p className="text-slate-500 mt-4 font-bold uppercase tracking-widest text-[10px]">Loading match data...</p>
                </div>
            );
        }

        if (!matchDetails) {
            return (
                <div className="py-20 flex flex-col items-center">
                    <AlertCircle size={48} className="text-[#71717A]" />
                    <p className="text-muted-foreground mt-2">{error || 'No details available'}</p>
                </div>
            );
        }

        if (isEditMode) return renderEditMode();

        const winner = getWinnerSide();
        const homeAvatar = matchDetails.homeUserAvatarUrl || matchDetails.HomeUserAvatarUrl || '';
        const awayAvatar = matchDetails.awayUserAvatarUrl || matchDetails.AwayUserAvatarUrl || '';

        return (
            <div>
                {/* Score card */}
                <div className="mx-5 mt-4 mb-5">
                    <div className="bg-[#111827]/60 rounded-[32px] border border-white/[0.06] p-6 overflow-hidden">
                        <div className="flex flex-col items-center mb-5">
                            <span
                                className={cn(
                                    'px-4 py-1.5 rounded-full border',
                                    isNoShow ? 'bg-warning/10 border-warning/20' : 'bg-primary/10 border-primary/20',
                                )}
                            >
                                <span className={cn('text-[9px] font-black uppercase tracking-[3px]', isNoShow ? 'text-warning' : 'text-primary')}>
                                    {isNoShow ? 'No-Show' : 'Final Score'}
                                </span>
                            </span>
                            {isNoShow && (
                                <p className="text-[10px] text-slate-500 mt-2 font-bold text-center px-6">
                                    Nobody played — no points for either side
                                </p>
                            )}
                        </div>

                        <div className="flex flex-row items-start justify-between">
                            <ScoreSide
                                name={matchDetails.homeUser}
                                avatar={homeAvatar}
                                isWinner={winner === 'home'}
                                onClick={() => navigateToProfile(matchDetails.homeUserId)}
                            />

                            {/* A no-show has no score to show, so dashes stand in for the 0:0 the DTO reports. */}
                            <div className="flex flex-col items-center px-2 pt-1">
                                <div className="flex flex-row items-baseline">
                                    <span className={cn('text-5xl font-black', winner === 'home' ? 'text-primary' : 'text-white/20')}>
                                        {isNoShow ? '—' : matchDetails.homeUserScore}
                                    </span>
                                    <span className="text-2xl font-black text-white/10 mx-2">:</span>
                                    <span className={cn('text-5xl font-black', winner === 'away' ? 'text-primary' : 'text-white/20')}>
                                        {isNoShow ? '—' : matchDetails.awayUserScore}
                                    </span>
                                </div>
                            </div>

                            <ScoreSide
                                name={matchDetails.awayUser}
                                avatar={awayAvatar}
                                isWinner={winner === 'away'}
                                onClick={() => navigateToProfile(matchDetails.awayUserId)}
                            />
                        </div>
                    </div>
                </div>

                {/* Evidence gallery — same collapsed row as the reporting view. */}
                <EvidenceSection
                    className="mx-5 mb-5"
                    uploadedCount={matchDetails.evidences?.length ?? 0}
                    open={isEvidenceOpen}
                    onToggle={setIsEvidenceOpen}
                >
                    {matchDetails.evidences && matchDetails.evidences.length > 0 ? (
                        uploadedGallery(matchDetails.evidences, 144, 192)
                    ) : (
                        <div className="bg-white/5 rounded-2xl py-6 flex flex-col items-center justify-center border border-white/10 border-dashed">
                            <span className="w-10 h-10 rounded-full bg-indigo-500/10 flex items-center justify-center mb-2 text-indigo-400">
                                <Images size={18} />
                            </span>
                            <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">No Evidence Attached</span>
                        </div>
                    )}
                </EvidenceSection>

                {/* Edit / delete result */}
                {canEditResult && (
                    <div className="mx-5 mb-6 flex flex-col gap-3">
                        {error && (
                            <div className="bg-red-500/10 p-3 rounded-2xl border border-red-500/20">
                                <p className="text-red-400 text-sm text-center font-medium whitespace-pre-line">{error}</p>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={handleEditResult}
                            className="bg-white/[0.03] rounded-2xl border border-white/[0.06] p-4 flex flex-row items-center justify-center gap-2.5 hover:bg-white/[0.06] transition-colors"
                        >
                            <span className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                <Pencil size={16} />
                            </span>
                            <span className="text-sm font-black text-primary uppercase tracking-widest">
                                {isNoShow ? 'Enter Result' : 'Edit Result'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={handleDeleteResult}
                            disabled={isDeletingResult}
                            className="bg-red-500/[0.06] rounded-2xl border border-red-500/20 p-4 flex flex-row items-center justify-center gap-2.5 hover:bg-red-500/[0.1] transition-colors disabled:opacity-60"
                        >
                            {isDeletingResult ? (
                                <Loader2 size={18} className="animate-spin text-red-400" />
                            ) : (
                                <>
                                    <span className="w-8 h-8 rounded-xl bg-red-500/10 flex items-center justify-center text-red-400">
                                        <Trash2 size={16} />
                                    </span>
                                    <span className="text-sm font-black text-red-400 uppercase tracking-widest">
                                        {isNoShow ? 'Undo No-Show' : 'Delete Result'}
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
                        <span className="text-[9px] font-black text-warning uppercase tracking-[3px]">
                            {isNoShow ? 'Entering Result' : 'Editing Result'}
                        </span>
                    </span>
                    <p className="text-[10px] text-slate-500 mt-2 font-bold">
                        {isNoShow ? 'Replaces The No-Show' : isHubOwner ? 'Hub Owner Privileges' : 'Fix Your Score'}
                    </p>
                </div>

                {error && (
                    <div className="bg-red-500/10 p-4 rounded-2xl mb-4 border border-red-500/20">
                        <p className="text-red-400 text-sm text-center font-medium whitespace-pre-line">{error}</p>
                    </div>
                )}

                <div className="bg-[#111827]/60 rounded-[28px] border border-white/[0.06] p-5 mb-5">
                    <div className="flex flex-row items-center justify-center gap-4">
                        <div className="flex-1 flex flex-col items-center gap-3 min-w-0">
                            <PlayerAvatar src={homeAvatar} name={matchDetails.homeUser} size="lg" className="rounded-2xl border-0" />
                            <span className="text-xs font-bold text-slate-300 text-center truncate max-w-full">{matchDetails.homeUser}</span>
                            {scoreInput(homeScore, setHomeScore)}
                        </div>
                        <div className="w-10 flex items-end justify-center self-stretch">
                            <span className="h-14 flex items-center">
                                <span className="bg-white/5 py-1 px-2.5 rounded-lg border border-white/10 text-[8px] text-slate-500 font-black uppercase tracking-widest">
                                    VS
                                </span>
                            </span>
                        </div>
                        <div className="flex-1 flex flex-col items-center gap-3 min-w-0">
                            <PlayerAvatar src={awayAvatar} name={matchDetails.awayUser} size="lg" className="rounded-2xl border-0" />
                            <span className="text-xs font-bold text-slate-300 text-center truncate max-w-full">{matchDetails.awayUser}</span>
                            {scoreInput(awayScore, setAwayScore)}
                        </div>
                    </div>
                </div>

                {/* Evidence */}
                <div className="mb-5">
                    <div className="flex flex-row items-center justify-between mb-3">
                        <div className="flex flex-row items-center gap-2">
                            <span className="w-7 h-7 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                                <Images size={14} />
                            </span>
                            <span className="text-[11px] font-black text-white uppercase tracking-[2px]">Evidence</span>
                        </div>
                        <button
                            type="button"
                            onClick={pickImages}
                            className="flex flex-row items-center bg-primary/10 px-3 py-2 rounded-xl border border-primary/20 hover:bg-primary/20 transition-colors"
                        >
                            <span className="text-primary text-lg leading-none">+</span>
                            <span className="text-[10px] font-black text-primary ml-1.5 uppercase tracking-wider">Add</span>
                        </button>
                    </div>
                    {selectedImages.length > 0 ? pendingGallery() : dropzone('No photos selected')}
                </div>

                <div className="flex flex-row gap-3 mb-6">
                    <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="flex-1 bg-white/5 rounded-2xl py-4 flex items-center justify-center border border-white/[0.06] hover:bg-white/[0.08] transition-colors"
                    >
                        <span className="text-sm font-black text-slate-400 uppercase tracking-wider">Cancel</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmitEdit}
                        className="flex-1 bg-primary rounded-2xl py-4 flex items-center justify-center hover:opacity-90 transition-opacity"
                    >
                        {isSubmitting ? (
                            <Loader2 size={18} className="animate-spin text-primary-foreground" />
                        ) : (
                            <span className="text-sm font-black text-primary-foreground uppercase tracking-wider">Save</span>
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

        const proposerIsHome = proposedByUserId?.toLowerCase() === matchDetails.homeUserId?.toLowerCase();
        const proposerName = proposerIsHome ? matchDetails.homeUser : matchDetails.awayUser;

        return (
            <div className="mb-3">
                <div className="bg-[#111827]/60 rounded-[32px] border border-white/[0.06] p-6 overflow-hidden">
                    <div className="flex flex-col items-center mb-5">
                        <span className="bg-warning/10 px-4 py-1.5 rounded-full">
                            <span className="text-[9px] font-black text-warning uppercase tracking-[3px]">
                                {isProposer ? 'Awaiting Approval' : 'Result Reported'}
                            </span>
                        </span>
                        <p className="text-[10px] text-slate-400 mt-2 font-bold text-center">
                            {isProposer
                                ? 'Your opponent needs to confirm before this match is final.'
                                : `${proposerName} reported the result. Confirm if it's correct.`}
                        </p>
                    </div>

                    {error && (
                        <div className="bg-red-500/10 p-3 rounded-2xl mb-4 border border-red-500/20">
                            <p className="text-red-400 text-sm text-center font-medium whitespace-pre-line">{error}</p>
                        </div>
                    )}

                    <div className="flex flex-row items-start justify-between">
                        <ScoreSide
                            name={matchDetails.homeUser}
                            avatar={homeAvatar}
                            onClick={() => navigateToProfile(matchDetails.homeUserId)}
                        />
                        <div className="flex flex-col items-center px-2 pt-1">
                            <div className="flex flex-row items-baseline">
                                <span className="text-5xl font-black text-warning">{phs}</span>
                                <span className="text-2xl font-black text-white/10 mx-2">:</span>
                                <span className="text-5xl font-black text-warning">{pas}</span>
                            </div>
                        </div>
                        <ScoreSide
                            name={matchDetails.awayUser}
                            avatar={awayAvatar}
                            onClick={() => navigateToProfile(matchDetails.awayUserId)}
                        />
                    </div>

                    {(canDecideOnProposal || ((isProposer || isPrivileged) && !isEditingProposal)) && (
                        <div className="flex flex-row gap-2.5 mt-6">
                            {canDecideOnProposal && (
                                <button
                                    type="button"
                                    onClick={handleRejectProposal}
                                    disabled={isRejecting || isApproving}
                                    className="flex-1 bg-red-500/10 border border-red-500/20 rounded-2xl py-3.5 flex items-center justify-center hover:bg-red-500/20 transition-colors disabled:opacity-60"
                                >
                                    {isRejecting ? (
                                        <Loader2 size={16} className="animate-spin text-red-400" />
                                    ) : (
                                        <span className="text-xs font-black text-red-400 uppercase tracking-wider">Reject</span>
                                    )}
                                </button>
                            )}
                            {canDecideOnProposal && (
                                <button
                                    type="button"
                                    onClick={handleApproveProposal}
                                    disabled={isApproving || isRejecting}
                                    className="flex-1 bg-primary rounded-2xl py-3.5 flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-60"
                                >
                                    {isApproving ? (
                                        <Loader2 size={16} className="animate-spin text-primary-foreground" />
                                    ) : (
                                        <span className="text-xs font-black text-primary-foreground uppercase tracking-wider">Approve</span>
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
                                    className="flex-1 bg-warning/10 border border-warning/25 rounded-2xl py-3.5 flex items-center justify-center hover:bg-warning/20 transition-colors"
                                >
                                    <span className="text-xs font-black text-warning uppercase tracking-wider">Edit</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <div className="h-px bg-white/[0.08] mt-5" />
            </div>
        );
    };

    const renderScheduledMatch = () => {
        const homeAvatar = matchDetails?.homeUserAvatarUrl || matchDetails?.HomeUserAvatarUrl || '';
        const awayAvatar = matchDetails?.awayUserAvatarUrl || matchDetails?.AwayUserAvatarUrl || '';

        // Spectators still get the evidence section (read-only) — only the pickers are gated.
        const canAttachEvidence = isParticipant || isPrivileged;
        const uploadedEvidenceCount = matchDetails?.evidences?.length ?? 0;

        // While a proposal is pending we hide the manual submit form so the proposal card alone
        // drives the decision. Anyone with the right to act can open the form via "Edit".
        const submitFormSuppressed = hasPendingProposal && !isEditingProposal;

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

                {hasPendingProposal && !isEditingProposal && renderPendingProposalCard()}

                {submitFormSuppressed ? null : (
                    <>
                        {isEditingProposal && (
                            <div className="mb-5">
                                <div className="bg-warning/[0.08] rounded-[24px] border border-warning/20 p-4 flex flex-row items-center gap-3">
                                    <span className="w-10 h-10 shrink-0 rounded-2xl bg-warning/15 flex items-center justify-center text-warning">
                                        <Pencil size={18} />
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-black text-warning uppercase tracking-[2px]">
                                            {isPrivileged && !isProposer ? 'Edit & Finalize' : 'Editing Your Report'}
                                        </p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {isPrivileged && !isProposer
                                                ? 'This will overwrite the proposal and finalize the match.'
                                                : 'Update the score and click Update Report to notify your opponent.'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Score reporting */}
                        <div className="bg-[#111827]/60 rounded-[28px] border border-white/[0.06] p-5 mb-5">
                            {error && !hasPendingProposal && (
                                <div className="bg-red-500/10 p-3 rounded-2xl mb-4 border border-red-500/20">
                                    <p className="text-red-400 text-sm text-center font-medium whitespace-pre-line">{error}</p>
                                </div>
                            )}

                            <div className="flex flex-row items-center justify-center gap-4">
                                <div className="flex-1 flex flex-col items-center gap-3 min-w-0">
                                    <PlayerAvatar src={homeAvatar} name={effectiveHome?.username || 'Home'} size="lg" className="rounded-2xl border-0" />
                                    <span className="text-xs font-bold text-slate-300 text-center truncate max-w-full">
                                        {effectiveHome?.username || 'Home'}
                                    </span>
                                    {scoreInput(homeScore, setHomeScore, !canSubmit)}
                                </div>
                                <div className="w-10 flex items-end justify-center self-stretch">
                                    <span className="h-14 flex items-center">
                                        <span className="bg-white/5 py-1 px-2.5 rounded-lg border border-white/10 text-[8px] text-slate-500 font-black uppercase tracking-widest">
                                            VS
                                        </span>
                                    </span>
                                </div>
                                <div className="flex-1 flex flex-col items-center gap-3 min-w-0">
                                    <PlayerAvatar
                                        src={awayAvatar}
                                        name={effectiveAway?.username || opponentName || 'Away'}
                                        size="lg"
                                        className="rounded-2xl border-0"
                                    />
                                    <span className="text-xs font-bold text-slate-300 text-center truncate max-w-full">
                                        {effectiveAway?.username || opponentName || 'Away'}
                                    </span>
                                    {scoreInput(awayScore, setAwayScore, !canSubmit)}
                                </div>
                            </div>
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
                                        setSelectedImages([]);
                                    }
                                }}
                                className="flex-1 bg-white/5 rounded-2xl py-4 flex items-center justify-center border border-white/[0.06] hover:bg-white/[0.08] transition-colors"
                            >
                                <span className="text-sm font-black text-slate-400 uppercase tracking-wider">
                                    {isEditingProposal ? 'Cancel' : 'Clear'}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={async () => { await handleSubmitResult(); setIsEditingProposal(false); }}
                                disabled={(isRoundLocked && !isHubOwner) || !canSubmit}
                                className={cn(
                                    'flex-1 rounded-2xl py-4 flex items-center justify-center transition-opacity hover:opacity-90',
                                    ((isRoundLocked && !isHubOwner) || !canSubmit)
                                        ? 'bg-white/5 border border-white/[0.06]'
                                        : 'bg-primary',
                                )}
                            >
                                {isSubmitting ? (
                                    <Loader2 size={18} className={cn('animate-spin', canSubmit ? 'text-primary-foreground' : 'text-[#71717A]')} />
                                ) : (
                                    <span
                                        className={cn(
                                            'text-sm font-black uppercase tracking-wider',
                                            ((isRoundLocked && !isHubOwner) || !canSubmit) ? 'text-slate-500' : 'text-primary-foreground',
                                        )}
                                    >
                                        {(isRoundLocked && !isHubOwner)
                                            ? 'Locked'
                                            : !canSubmit
                                                ? 'View Only'
                                                : isEditingProposal
                                                    ? 'Update Report'
                                                    : (approvalRequired && !isPrivileged ? 'Report' : 'Submit')}
                                    </span>
                                )}
                            </button>
                        </div>
                    </>
                )}

                {/* Double walkover — admin/owner only. */}
                {canDoubleWalkover && (
                    <div className="mb-5">
                        <div className="h-px bg-white/[0.08] mb-4" />
                        <button
                            type="button"
                            onClick={() => setShowWalkoverConfirm(true)}
                            disabled={isApplyingWalkover}
                            className="w-full bg-warning/10 border border-warning/25 rounded-2xl py-3.5 flex flex-row items-center justify-center gap-2 hover:bg-warning/20 transition-colors disabled:opacity-60"
                        >
                            {isApplyingWalkover ? (
                                <Loader2 size={16} className="animate-spin text-warning" />
                            ) : (
                                <>
                                    <SkipForward size={16} className="text-warning" />
                                    <span className="text-sm font-black text-warning uppercase tracking-wider">Double Walkover</span>
                                </>
                            )}
                        </button>
                        <p className="text-[11px] text-slate-500 mt-2 text-center px-2 leading-4">
                            {matchDetails?.isTeamSub
                                ? 'Both players failed to play — closes this game as a no-show. It counts for neither team; if no game of the tie is played, the whole tie is voided.'
                                : isEliminationMatch
                                    ? 'Both players failed to play — closes this match with no winner and advances their opponent automatically.'
                                    : 'Both players failed to play — closes this match as a no-show. No points for either player (not a draw).'}
                        </p>
                    </div>
                )}

                {/* Evidence — one collapsed row holding both what's already attached and the picker. */}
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
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Uploaded</p>
                                {uploadedGallery(matchDetails!.evidences, 112, 160)}
                            </div>
                        )}

                        {canAttachEvidence && (selectedImages.length > 0
                            ? pendingGallery()
                            : dropzone('Click to add result screenshots'))}

                        {canAttachEvidence && selectedImages.length > 0 && submitFormSuppressed && (
                            <button
                                type="button"
                                onClick={handleUploadOnly}
                                className="mt-3 w-full bg-indigo-500/10 rounded-2xl py-3 flex flex-row items-center justify-center gap-2 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                            >
                                {isUploadingEvidence ? (
                                    <Loader2 size={14} className="animate-spin text-indigo-400" />
                                ) : (
                                    <>
                                        <CloudUpload size={14} className="text-indigo-400" />
                                        <span className="text-xs font-black text-indigo-400 uppercase tracking-wider">Upload Evidence</span>
                                    </>
                                )}
                            </button>
                        )}
                    </EvidenceSection>
                )}
            </div>
        );
    };

    return (
        <>
            <div
                className="fixed inset-0 z-50 flex flex-col bg-background-deep animate-fade-in"
                role="dialog"
                aria-modal="true"
                aria-label={`${tournamentName} — ${roundName}`}
            >
                {/* Hidden picker driving every "Add evidence" affordance. */}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={e => handleFilesPicked(e.target.files)}
                />

                <div className="mx-auto w-full max-w-3xl flex-1 flex flex-col min-h-0">
                    {/* Header bar */}
                    <div className="flex flex-row items-center justify-between px-6 py-4 border-b border-white/5 shrink-0">
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close"
                            className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-slate-400 hover:bg-white/10 transition-colors"
                        >
                            <X size={20} />
                        </button>
                        <div className="flex flex-col items-center flex-1 mx-4 min-w-0">
                            <span className="text-sm font-black text-white uppercase tracking-[3px] truncate max-w-full">
                                {tournamentName}
                            </span>
                            <span className="text-[10px] text-slate-500 font-bold mt-0.5 truncate max-w-full">{roundName}</span>
                        </div>
                        <span className="w-10" />
                    </div>

                    {/* Match / Chat / Stream tabs */}
                    {(showChatTab || showStreamTab) && (
                        <div className="flex flex-row mx-6 mt-3 mb-2 rounded-2xl p-1 bg-card border border-white/[0.04] shrink-0">
                            <TabButton active={activeTab === 'match'} onClick={() => setActiveTab('match')}>
                                <span className="text-xs font-black uppercase tracking-widest">Match</span>
                            </TabButton>
                            {showChatTab && (
                                <TabButton active={activeTab === 'chat'} onClick={() => setActiveTab('chat')}>
                                    <span className="flex flex-row items-center gap-1.5">
                                        <MessagesSquare size={12} />
                                        <span className="text-xs font-black uppercase tracking-widest">Chat</span>
                                        {adminHelpRequested && <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-warning" />}
                                    </span>
                                </TabButton>
                            )}
                            {showStreamTab && (
                                <TabButton active={activeTab === 'stream'} onClick={() => setActiveTab('stream')}>
                                    <span className="flex flex-row items-center gap-1.5">
                                        <span className="text-xs font-black uppercase tracking-widest">Stream</span>
                                        {hasLiveStream && (
                                            <span className="flex flex-row items-center gap-1 bg-red-500/15 px-1.5 py-0.5 rounded-md">
                                                <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-red-500" />
                                                <span className="text-[8px] font-black text-red-400 uppercase">Live</span>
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

                    {activeTab === 'stream' && showStreamTab ? (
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
                    ) : activeTab === 'chat' && showChatTab ? (
                        <MatchChatPanel
                            matchId={matchId}
                            active={visible && activeTab === 'chat'}
                            participantIds={[home?.userId, away?.userId, matchDetails?.homeUserId, matchDetails?.awayUserId]}
                            avatarsByUserId={chatAvatars}
                            readOnly={isChatReadOnly}
                        />
                    ) : (
                        <div className="flex-1 min-h-0 overflow-y-auto pb-10">
                            {effectiveStatus === 'completed' ? (
                                renderCompletedMatch()
                            ) : (effectiveStatus === 'scheduled' || effectiveStatus === 'ready_phase') ? (
                                renderScheduledMatch()
                            ) : currentStatus === 'pending_availability' ? (
                                <div className="px-5 mt-4">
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
                                                if (response.ok) {
                                                    const result = await response.json();
                                                    if (result.data?.confirmedTime) {
                                                        // parseUtcDate, not new Date(): the backend serializes without a
                                                        // Z suffix, so raw parsing reads UTC as local and shifts the time.
                                                        const confirmedDate = parseUtcDate(result.data.confirmedTime);
                                                        setConfirmedTime(confirmedDate.toLocaleString());
                                                        setConfirmedTimeIso(result.data.confirmedTime);
                                                        setCurrentStatus('scheduled');
                                                    }
                                                    if (onMatchUpdate) onMatchUpdate();
                                                }
                                            } catch (err) {
                                                console.error('Error submitting availability:', err);
                                            } finally {
                                                setIsSubmitting(false);
                                            }
                                        }}
                                        onMarkScheduled={isParticipant ? async () => {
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
                                                    setConfirmedTime('Agreed outside app');
                                                    setConfirmedTimeIso(undefined);
                                                    if (onMatchUpdate) onMatchUpdate();
                                                } else {
                                                    setError(await response.text().catch(() => 'Failed to mark as scheduled'));
                                                }
                                            } catch (err: any) {
                                                setError(err.message || 'An error occurred');
                                            } finally {
                                                setIsSubmitting(false);
                                            }
                                        } : undefined}
                                    />
                                    {error && (
                                        <div className="bg-red-500/10 p-3 rounded-2xl border border-red-500/20 mt-4">
                                            <p className="text-red-400 text-sm text-center font-medium whitespace-pre-line">{error}</p>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="py-10 flex items-center justify-center">
                                    <p className="text-muted-foreground italic">Scheduling Not Supported Here</p>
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
            </div>

            {/* Every mobile Alert.alert lands here. */}
            <ConfirmationModal
                visible={!!actionConfirm}
                onClose={() => setActionConfirm(null)}
                onConfirm={() => actionConfirm?.run()}
                title={actionConfirm?.title ?? ''}
                message={actionConfirm?.message ?? ''}
                confirmText={actionConfirm?.confirmText ?? 'Confirm'}
                isDestructive={actionConfirm?.destructive ?? true}
                isLoading={isDeletingResult || isSubmitting}
                stacked
            />

            <ConfirmationModal
                visible={showWalkoverConfirm}
                onClose={() => setShowWalkoverConfirm(false)}
                onConfirm={submitDoubleWalkover}
                title="Double walkover?"
                message={walkoverMessage}
                confirmText="Double walkover"
                isLoading={isApplyingWalkover}
                stacked
            />

            {/* Admin just settled a match with an open help request — offer to close it in one go. */}
            <ConfirmationModal
                visible={showResolveHelpPrompt}
                onClose={closeAfterPrompt}
                onConfirm={confirmResolveHelp}
                title="Close the help request?"
                message={`${settleSummary} — ${adminHelpRequesterName || 'a player'} asked for help here.`}
                confirmText="Mark Resolved"
                cancelText="Keep It Open"
                isDestructive={false}
                isLoading={isResolvingHelp}
                stacked
            />

            {/* Fullscreen image preview */}
            {previewImage && (
                <div className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4 animate-fade-in">
                    <button
                        type="button"
                        onClick={() => setPreviewImage(null)}
                        aria-label="Close preview"
                        className="absolute top-6 right-6 z-10 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center border border-white/20 text-white"
                    >
                        <X size={24} />
                    </button>
                    <img src={previewImage} alt="Evidence" className="max-w-full max-h-full object-contain" />
                </div>
            )}
        </>
    );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'flex-1 py-2.5 flex items-center justify-center rounded-xl transition-colors',
                active ? 'bg-primary/15 text-primary' : 'bg-transparent text-slate-500 hover:text-slate-300',
            )}
        >
            {children}
        </button>
    );
}

/** One player column of a score card — avatar with an optional winner ring, name, winner pill. */
function ScoreSide({
    name,
    avatar,
    isWinner,
    onClick,
}: {
    name: string;
    avatar: string;
    isWinner?: boolean;
    onClick: () => void;
}) {
    return (
        <button type="button" onClick={onClick} className="flex-1 min-w-0 flex flex-col items-center hover:opacity-80 transition-opacity">
            {/* Fixed-size wrapper so the winner border doesn't shift layout. */}
            <span
                className="block overflow-hidden"
                style={{
                    width: 60,
                    height: 60,
                    borderRadius: 16,
                    border: `2px solid ${isWinner ? 'rgba(16,185,129,0.4)' : 'transparent'}`,
                }}
            >
                <PlayerAvatar src={avatar} name={name} size="lg" className="rounded-2xl border-0" />
            </span>
            <span className="text-xs font-bold text-slate-300 text-center mt-2.5 px-1 truncate max-w-full">{name}</span>
            {/* Always render the winner slot so names stay at the same height. */}
            <span className="mt-1.5 h-5 flex items-center justify-center">
                {isWinner && (
                    <span className="bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20 text-[8px] font-black text-primary uppercase tracking-widest">
                        Winner
                    </span>
                )}
            </span>
        </button>
    );
}
