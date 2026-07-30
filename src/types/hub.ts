export enum HubRole {
    HubOwner = 1,
    HubAdmin = 2,
    HubMember = 3,
    // Privilege sits between Admin and Member: can join exclusive-only tournaments.
    // Mirrors GameHubz.DataModels.Enums.HubRole — keep in sync.
    HubExclusive = 4,
}

export interface HubMember {
    userId: string;
    username: string;
    pushToken?: string;
    avatarUrl?: string;
    hubRole: HubRole;
}

/** One entry of `hubSocials` on the hub overview — mirrors the backend HubSocialDto. */
export interface HubSocialItem {
    id?: string;
    Id?: string;
    /** Newer payloads name it `socialType`; older ones `type`. Values are the SocialType enum. */
    socialType?: number;
    SocialType?: number;
    type?: number;
    username?: string;
    Username?: string;
    url?: string;
    Url?: string;
}

/**
 * GET /api/Hub/{id} — the backend `HubOverviewDto`. Fields are declared in both casings
 * because the API has shipped both over time and the mobile screen reads both; the current
 * DTO has no `logoUrl` / `ownerId`, but the mobile fallback chains for them are kept so a
 * response from an older deployment still resolves.
 */
export interface HubOverview {
    id?: string;
    Id?: string;
    name?: string;
    Name?: string;
    description?: string;
    Description?: string;
    numberOfUsers?: number;
    NumberOfUsers?: number;
    numberOfTournaments?: number;
    NumberOfTournaments?: number;
    isUserFollowHub?: boolean;
    IsUserFollowHub?: boolean;
    isUserOwner?: boolean;
    IsUserOwner?: boolean;
    isUserAdmin?: boolean;
    IsUserAdmin?: boolean;
    isPublic?: boolean;
    IsPublic?: boolean;
    isVerified?: boolean;
    IsVerified?: boolean;
    hasPendingJoinRequest?: boolean;
    HasPendingJoinRequest?: boolean;
    hubSocials?: HubSocialItem[];
    HubSocials?: HubSocialItem[];
    /** The hub owner's user id — the DTO calls it `userId`. */
    userId?: string;
    UserId?: string;
    ownerId?: string;
    OwnerId?: string;
    createdBy?: string;
    CreatedBy?: string;
    ownerName?: string;
    OwnerName?: string;
    avatarUrl?: string;
    AvatarUrl?: string;
    logoUrl?: string;
    createdOn?: string;
    CreatedOn?: string;
    /** Caller's own role in this hub; null when they aren't a member. */
    userHubRole?: HubRole | null;
    UserHubRole?: HubRole | null;
    /** Owner-only — stripped by the backend for everyone else. */
    discordWebhookUrl?: string | null;
    DiscordWebhookUrl?: string | null;
    discordNotificationSettings?: string | null;
    DiscordNotificationSettings?: string | null;
}

/** One row of GET /api/Hub/{id}/members[/paged] — the backend `UserHubOverview`. */
export interface HubMemberListItem {
    userId?: string;
    UserId?: string;
    username?: string;
    Username?: string;
    avatarUrl?: string;
    AvatarUrl?: string;
    hubRole?: HubRole;
    HubRole?: HubRole;
}

/**
 * A member row normalised out of GET /api/Hub/{id}/members (the backend `UserHubOverview`).
 * `nickname` is kept from the mobile normaliser even though the current DTO never sends it.
 */
export interface HubMemberRow {
    userId: string;
    username: string;
    nickname?: string;
    avatarUrl?: string;
    hubRole: HubRole;
}

/** One row of GET /api/Hub/{id}/join-requests — the backend `UserHubRequestDto`. */
export interface HubJoinRequestRow {
    requestId: string;
    userId: string;
    username: string;
    avatarUrl?: string;
    requestedAt?: string;
}

/** One row of GET /api/Hub/{id}/bans — the backend `HubBanOverview`. */
export interface HubBanRow {
    userId: string;
    username: string;
    avatarUrl?: string;
    bannedAt?: string;
}

/** Mirrors GameHubz.DataModels.Enums.HubVerificationStatus — keep in sync. */
export enum HubVerificationStatus {
    Pending = 0,
    Approved = 1,
    Rejected = 2,
}

/** GET/POST /api/Hub/{id}/verification-request — the backend `HubVerificationRequestDto`. */
export interface HubVerificationRequest {
    id?: string;
    hubId?: string;
    reason?: string;
    status?: HubVerificationStatus;
    createdOn?: string;
}

/** Shape returned by the hub list endpoints (joined + discovery). */
export interface HubListItem {
    id: string;
    name: string;
    description: string;
    userId: string;
    userDisplayName: string | null;
    numberOfUsers: number;
    numberOfTournaments: number;
    avatarUrl?: string;
    logoUrl?: string;
    isVerified?: boolean;
}
