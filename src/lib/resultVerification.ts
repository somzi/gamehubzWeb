import i18n from '../i18n';
import { authenticatedFetch, ENDPOINTS } from './api';
import { EVIDENCE_IMAGE, EVIDENCE_VIDEO, type EvidenceItem } from './evidence';

/** Mirrors the server's MatchVerificationStatus. */
export const VERIFICATION_STARTED = 0;
export const VERIFICATION_BIOMETRIC_OK = 1;
export const VERIFICATION_VERIFIED = 2;
export const VERIFICATION_FAILED = 3;

export type VerificationFlag = 'newDevice' | 'freshKey' | 'sharedDevice' | 'emulator' | 'oldRecording' | 'noRecordingTime';

/** Another account registered on the phone a verification came from. Organizer view only. */
export interface VerificationDeviceAccount {
    userId: string;
    username: string;
    avatarUrl: string | null;
    /** When that account first registered on this phone. */
    firstSeenOn: string | null;
    /** It was on this phone before the account that verified — the phone is more likely theirs. */
    cameFirst: boolean;
}

export interface VerificationDevice {
    deviceId: string;
    platform: string;
    deviceModel: string | null;
    osVersion: string | null;
    appVersion: string | null;
    isPhysicalDevice: boolean;
    firstSeenOn: string | null;
    keyIssuedOn: string | null;
    otherAccountsOnDevice: number;
    /** Those accounts by name, earliest on the phone first. Empty outside the organizer view. */
    otherAccounts: VerificationDeviceAccount[];
    accountDeviceCount: number;
}

export interface VerificationRecord {
    /** The proven game; WHOLE_MATCH (0) for both on a proof of the whole match. */
    seriesNumber: number;
    gameNumber: number;
    /** Null for a player who has not verified — the row is still drawn, with their name. */
    id: string | null;
    userId: string;
    username: string;
    avatarUrl: string | null;
    status: number;
    biometricVerified: boolean;
    startedOn: string | null;
    biometricVerifiedOn: string | null;
    verifiedOn: string | null;
    evidence: EvidenceItem | null;
    evidenceExpired: boolean;
    evidenceDurationMs: number | null;
    recordedOn: string | null;
    failureReason: string | null;
    /** The organizer's view, and the player's own record. */
    device: VerificationDevice | null;
    /** Organizer view only. */
    flags: VerificationFlag[];
}

export interface VerificationPanel {
    matchId: string;
    required: boolean;
    canVerify: boolean;
    /**
     * The server would refuse this viewer's next report, judged before the score is known. Only read on a
     * server from before per-game verification; otherwise verificationBlocksReport runs the same gate on
     * the score being typed.
     */
    reportBlocked: boolean;
    isManager: boolean;
    /** The viewer plays this match — an organizer who does reports it with proofs. Null from an older server. */
    isParticipant: boolean | null;
    phoneApprovalPending: boolean;
    /** The first game's proof and records — what a server from before per-game verification sends. */
    mine: VerificationRecord | null;
    records: VerificationRecord[];
    /** Every game of the format, with its proofs. Empty from a server predating per-game verification. */
    games: VerificationGame[];
}

export interface VerificationTarget {
    seriesNumber: number;
    gameNumber: number;
}

export interface VerificationGame extends VerificationTarget {
    canVerify: boolean;
    mine: VerificationRecord | null;
    records: VerificationRecord[];
}

/** A step the server refused, carrying its (localized) reason. */
export class VerificationRequestError extends Error {
    constructor(message: string, public readonly status?: number) {
        super(message);
        this.name = 'VerificationRequestError';
    }
}

const pick = (source: any, camel: string) =>
    source?.[camel] ?? source?.[camel.charAt(0).toUpperCase() + camel.slice(1)];

function normalizeDevice(raw: any): VerificationDevice | null {
    if (!raw) return null;
    return {
        deviceId: pick(raw, 'deviceId') ?? '',
        platform: pick(raw, 'platform') ?? '',
        deviceModel: pick(raw, 'deviceModel') ?? null,
        osVersion: pick(raw, 'osVersion') ?? null,
        appVersion: pick(raw, 'appVersion') ?? null,
        isPhysicalDevice: pick(raw, 'isPhysicalDevice') ?? true,
        firstSeenOn: pick(raw, 'firstSeenOn') ?? null,
        keyIssuedOn: pick(raw, 'keyIssuedOn') ?? null,
        otherAccountsOnDevice: pick(raw, 'otherAccountsOnDevice') ?? 0,
        otherAccounts: ((pick(raw, 'otherAccounts') ?? []) as any[]).map(account => ({
            userId: pick(account, 'userId') ?? '',
            username: pick(account, 'username') ?? '',
            avatarUrl: pick(account, 'avatarUrl') ?? null,
            firstSeenOn: pick(account, 'firstSeenOn') ?? null,
            cameFirst: Boolean(pick(account, 'cameFirst')),
        })),
        accountDeviceCount: pick(raw, 'accountDeviceCount') ?? 0,
    };
}

export function normalizeRecord(raw: any): VerificationRecord {
    const evidence = pick(raw, 'evidence');
    return {
        seriesNumber: Number(pick(raw, 'seriesNumber') ?? 1),
        gameNumber: Number(pick(raw, 'gameNumber') ?? 1),
        id: pick(raw, 'id') ?? null,
        userId: pick(raw, 'userId') ?? '',
        username: pick(raw, 'username') ?? '',
        avatarUrl: pick(raw, 'avatarUrl') ?? null,
        status: Number(pick(raw, 'status') ?? VERIFICATION_STARTED),
        biometricVerified: Boolean(pick(raw, 'biometricVerified')),
        startedOn: pick(raw, 'startedOn') ?? null,
        biometricVerifiedOn: pick(raw, 'biometricVerifiedOn') ?? null,
        verifiedOn: pick(raw, 'verifiedOn') ?? null,
        evidence: evidence && pick(evidence, 'url')
            ? {
                url: pick(evidence, 'url'),
                mediaType: Number(pick(evidence, 'mediaType')) === EVIDENCE_VIDEO ? EVIDENCE_VIDEO : EVIDENCE_IMAGE,
            }
            : null,
        evidenceExpired: Boolean(pick(raw, 'evidenceExpired')),
        evidenceDurationMs: pick(raw, 'evidenceDurationMs') ?? null,
        recordedOn: pick(raw, 'recordedOn') ?? null,
        failureReason: pick(raw, 'failureReason') ?? null,
        device: normalizeDevice(pick(raw, 'device')),
        flags: (pick(raw, 'flags') ?? []) as VerificationFlag[],
    };
}

export function normalizePanel(raw: any): VerificationPanel {
    const mine = pick(raw, 'mine');
    return {
        matchId: pick(raw, 'matchId') ?? '',
        required: Boolean(pick(raw, 'required')),
        canVerify: Boolean(pick(raw, 'canVerify')),
        reportBlocked: Boolean(pick(raw, 'reportBlocked')),
        isManager: Boolean(pick(raw, 'isManager')),
        isParticipant: pick(raw, 'isParticipant') == null ? null : Boolean(pick(raw, 'isParticipant')),
        phoneApprovalPending: Boolean(pick(raw, 'phoneApprovalPending')),
        mine: mine ? normalizeRecord(mine) : null,
        records: (pick(raw, 'records') ?? []).map(normalizeRecord),
        games: ((pick(raw, 'games') ?? []) as any[]).map(game => ({
            seriesNumber: Number(pick(game, 'seriesNumber') ?? 1),
            gameNumber: Number(pick(game, 'gameNumber') ?? 1),
            canVerify: Boolean(pick(game, 'canVerify')),
            mine: pick(game, 'mine') ? normalizeRecord(pick(game, 'mine')) : null,
            records: (pick(game, 'records') ?? []).map(normalizeRecord),
        })),
    };
}

export const isVerified = (record: VerificationRecord | null | undefined) =>
    !!record && record.status === VERIFICATION_VERIFIED;

export async function fetchVerificationPanel(matchId: string): Promise<VerificationPanel | null> {
    const response = await authenticatedFetch(ENDPOINTS.VERIFICATION_PANEL(matchId));
    if (!response.ok) throw new VerificationRequestError(i18n.t("web:copy.loadVerificationFailed"), response.status);
    return normalizePanel(await response.json());
}

