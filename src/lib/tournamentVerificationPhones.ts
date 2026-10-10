import { authenticatedFetch, ENDPOINTS } from './api';
import { VerificationRequestError, type VerificationDeviceAccount } from './resultVerification';

/**
 * The organizer's side of "one phone per tournament", ported from
 * gamehubz-mobile/src/lib/tournamentVerificationPhones.ts. In a result-verification tournament a
 * player is pinned to the phone they joined with; a new phone waits here for an organizer.
 * Binding a phone (enrollVerificationPhone on mobile) needs the device key, so it stays mobile-only.
 */
export interface TournamentPhone {
    userDeviceId: string;
    platform: string;
    deviceModel: string | null;
}

export interface TournamentPhoneRequest {
    id: string;
    userId: string;
    username: string;
    avatarUrl: string | null;
    activePhone: TournamentPhone | null;
    requestedPhone: TournamentPhone;
    requestedOn: string | null;
    /** Other accounts seen on the requested phone — someone else may be playing. */
    otherAccounts: VerificationDeviceAccount[];
}

const pick = (raw: any, key: string) => raw?.[key] ?? raw?.[key[0].toUpperCase() + key.slice(1)];
const normalizePhone = (raw: any): TournamentPhone => ({
    userDeviceId: pick(raw, 'userDeviceId') ?? '',
    platform: pick(raw, 'platform') ?? '',
    deviceModel: pick(raw, 'deviceModel') ?? null,
});

export function normalizePhoneRequest(raw: any): TournamentPhoneRequest {
    return {
        id: pick(raw, 'id') ?? '',
        userId: pick(raw, 'userId') ?? '',
        username: pick(raw, 'username') ?? '',
        avatarUrl: pick(raw, 'avatarUrl') ?? null,
        activePhone: pick(raw, 'activePhone') ? normalizePhone(pick(raw, 'activePhone')) : null,
        requestedPhone: normalizePhone(pick(raw, 'requestedPhone')),
        requestedOn: pick(raw, 'requestedOn') ?? null,
        otherAccounts: ((pick(raw, 'otherAccounts') ?? []) as any[]).map(account => ({
            userId: pick(account, 'userId') ?? '',
            username: pick(account, 'username') ?? '',
            avatarUrl: pick(account, 'avatarUrl') ?? null,
            firstSeenOn: pick(account, 'firstSeenOn') ?? null,
            cameFirst: Boolean(pick(account, 'cameFirst')),
        })),
    };
}

export async function fetchPendingVerificationPhones(tournamentId: string): Promise<TournamentPhoneRequest[]> {
    const response = await authenticatedFetch(ENDPOINTS.VERIFICATION_PHONES_PENDING(tournamentId));
    // A backend that predates the phone inbox has nothing to show.
    if (response.status === 404) return [];
    if (!response.ok) throw new VerificationRequestError(await response.text(), response.status);
    const data = await response.json();
    return (Array.isArray(data) ? data : []).map(normalizePhoneRequest);
}

export async function decideVerificationPhone(tournamentId: string, request: TournamentPhoneRequest, approve: boolean): Promise<void> {
    const response = await authenticatedFetch(ENDPOINTS.VERIFICATION_PHONE_DECISION(tournamentId, request.id, approve ? 'approve' : 'reject'), {
        method: 'POST',
        // Refuse a stale decision if the player replaced the requested phone while this card was open.
        body: JSON.stringify({ userDeviceId: request.requestedPhone.userDeviceId }),
    });
    if (!response.ok) throw new VerificationRequestError(await response.text(), response.status);
}
