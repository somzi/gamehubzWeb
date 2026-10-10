import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    ArrowLeft,
    AlertCircle,
    CheckCircle2,
    Clock,
    Globe,
    LayoutGrid,
    Loader2,
    Lock,
    Radio,
    RefreshCw,
    Settings,
    Share2,
    Trophy,
    Users,
    WifiOff,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { TournamentTable } from '../components/tournament/TournamentTable';
import { SearchInput } from '../components/ui/SearchInput';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { StatusModal } from '../components/modals/StatusModal';
import { ShareHubCardModal } from '../components/modals/ShareHubCardModal';
import { SourceNotificationsButton } from '../components/ui/SourceNotificationsButton';
import { HubHero } from '../components/hub/HubHero';
import { HubRoleBadge } from '../components/hub/HubRoleBadge';
import { useAuth } from '../context/AuthContext';
import { useBadges } from '../context/BadgesContext';
import { ENDPOINTS, authenticatedFetch, getErrorMessage } from '../lib/api';
import { formatDateSafe, formatLocalDateTime, getCurrencySymbol } from '../lib/utils';
import { dateLocale } from '../i18n';
import { useDebouncedValue, useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { hubKeys, useHubDetails, useHubMembers, useHubTournaments } from '../hooks/useHubProfile';
import { HubRole } from '../types/hub';
import type { HubMemberListItem, HubOverview, HubSocialItem } from '../types/hub';
import { getTournamentRegionName, getTournamentStatus } from '../types/tournament';
import type { TournamentListItem } from '../types/tournament';

type HubTab = 'overview' | 'tournaments' | 'members';
type TournamentFilter = 'live' | 'upcoming' | 'past';

/** Filter tab → the raw TournamentStatus the endpoint filters on, as on mobile. */
const FILTER_TO_STATUS: Record<TournamentFilter, number> = {
    live: 3,      // InProgress
    upcoming: 1,  // RegistrationOpen (the backend folds the other pre-live states in here)
    past: 4,      // Completed
};

const EMPTY_TOURNAMENTS: TournamentListItem[] = [];
const EMPTY_MEMBERS: HubMemberListItem[] = [];

/**
 * Web port of gamehubz-mobile/src/screens/HubProfileScreen.tsx.
 *
 * Deviations from mobile, all deliberate:
 *  - `handleUpdateHub` is dropped: it is declared on the mobile screen but never called from
 *    it (hub editing lives in ManageHub / EditHubModal).
 *  - Region labels come from `getTournamentRegionName` instead of the mobile screen's inline
 *    `region === 1 ? 'North America' : 'Europe'`, which mislabels the other five regions. The
 *    rest of this web app already uses the shared helper.
 *  - Members render as SocialPrimitives cards in a responsive grid rather than one hairline
 *    -divided column.
 */
export default function HubProfilePage() {
    useTranslation();
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { tournamentApprovals, hubApprovalDetail, tournamentsForHub } = useBadges();
    const queryClient = useQueryClient();

    const [hubTab, setHubTab] = useState<HubTab>('overview');
    const [tournamentFilter, setTournamentFilter] = useState<TournamentFilter>('live');
    const [memberSearch, setMemberSearch] = useState('');
    const debouncedMemberSearch = useDebouncedValue(memberSearch.trim(), 300);

    const [isRequestingJoin, setIsRequestingJoin] = useState(false);
    const [isUnfollowing, setIsUnfollowing] = useState(false);
    const [showUnfollowConfirm, setShowUnfollowConfirm] = useState(false);
    const [shareCardVisible, setShareCardVisible] = useState(false);
    // Alert.alert on mobile — a result message, so StatusModal rather than a confirm dialog.
    const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);

    const hubQuery = useHubDetails(id);
    const hub = hubQuery.data;

    // ─── Flags the mobile screen mirrors into local state after each fetch ──────────────
    const isFollowing = hub?.isUserFollowHub ?? hub?.IsUserFollowHub ?? false;
    const isOwner = hub?.isUserOwner ?? hub?.IsUserOwner ?? false;
    const isAdmin = hub?.isUserAdmin ?? hub?.IsUserAdmin ?? false;
    const isPublic = (hub?.isPublic ?? hub?.IsPublic) !== false;
    const hasPendingRequest = hub?.hasPendingJoinRequest ?? hub?.HasPendingJoinRequest ?? false;
    const hubName = hub?.name || hub?.Name || 'Hub';
    useDocumentTitle(hubName);
    // `logoUrl` is not on the current HubOverviewDto; kept because mobile reads it as a fallback.
    const hubAvatarUrl = hub?.avatarUrl || hub?.AvatarUrl || hub?.logoUrl;
    const hubDescription = hub?.description || hub?.Description;
    // Private content (tournaments + members) is gated on the same pair mobile gates on.
    const canSeePrivate = isFollowing || isOwner;

    // ─── Badge dots ─────────────────────────────────────────────────────────────────────
    // Split this hub's pending-approvals total so the Tournaments and Members tabs each show
    // their own share (join requests live on Members; registrations / admin-help live under
    // Tournaments).
    const hubDetail = hubApprovalDetail(id);
    const hubJoinCount = hubDetail?.joinRequests ?? 0;
    const hubTournamentsCount = Math.max(0, (hubDetail?.count ?? 0) - hubJoinCount);
    // Bucket the hub's tournaments-with-pending by status so each Live/Upcoming/Past filter tab
    // shows where the items are (status 3 = Live, 4 = Past, everything else = Upcoming).
    const hubTournamentApprovals = tournamentsForHub(id);
    const sumApprovals = (pred: (status: number) => boolean) =>
        hubTournamentApprovals.filter(t => pred(t.status)).reduce((acc, t) => acc + t.total, 0);
    const liveApprovals = sumApprovals(s => s === 3);
    const pastApprovals = sumApprovals(s => s === 4);
    const upcomingApprovals = sumApprovals(s => s !== 3 && s !== 4);

    // ─── Lists (only fetched for the tab that's actually open, as on mobile) ─────────────
    const tournamentsQuery = useHubTournaments(
        id,
        FILTER_TO_STATUS[tournamentFilter],
        hubTab === 'tournaments' && canSeePrivate,
    );
    const tournaments = useMemo(
        () => tournamentsQuery.data?.pages.flatMap(p => p.items) ?? EMPTY_TOURNAMENTS,
        [tournamentsQuery.data],
    );

    const membersQuery = useHubMembers(id, debouncedMemberSearch, hubTab === 'members' && canSeePrivate);
    const members = useMemo(
        () => membersQuery.data?.pages.flatMap(p => p.items) ?? EMPTY_MEMBERS,
        [membersQuery.data],
    );

    const loadMoreTournaments = useCallback(() => {
        tournamentsQuery.fetchNextPage();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tournamentsQuery.fetchNextPage]);
    const tournamentsSentinel = useInfiniteScroll(
        loadMoreTournaments,
        !!tournamentsQuery.hasNextPage && !tournamentsQuery.isFetchingNextPage,
    );

    const loadMoreMembers = useCallback(() => {
        membersQuery.fetchNextPage();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [membersQuery.fetchNextPage]);
    const membersSentinel = useInfiniteScroll(
        loadMoreMembers,
        !!membersQuery.hasNextPage && !membersQuery.isFetchingNextPage,
    );

    // ─── Follow / join / unfollow ───────────────────────────────────────────────────────
    // Mobile flips its local flags after a 2xx; here the same flip is a cache patch, then the
    // detail query is invalidated so the server stays the authority.
    const patchHub = useCallback(
        (patch: Partial<HubOverview>) => {
            queryClient.setQueryData<HubOverview>(hubKeys.detail(id), prev => (prev ? { ...prev, ...patch } : prev));
            queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
            // The Hubs list carries joined/discovery membership, so it's stale after either.
            queryClient.invalidateQueries({ queryKey: ['hubs'] });
        },
        [id, queryClient],
    );

    const handleFollowToggle = async () => {
        if (!user?.id) return;

        if (isFollowing) {
            setShowUnfollowConfirm(true);
            return;
        }

        if (hasPendingRequest) {
            setIsRequestingJoin(true);
            try {
                const response = await authenticatedFetch(ENDPOINTS.CANCEL_HUB_JOIN_REQUEST(id), { method: 'DELETE' });
                if (response.ok) {
                    patchHub({ hasPendingJoinRequest: false, HasPendingJoinRequest: false });
                } else {
                    const text = await response.text();
                    setErrorModal({ title: i18n.t("hub:profile.unableToCancel"), message: getErrorMessage(text) || 'Failed to cancel join request.' });
                }
            } catch (error) {
                setErrorModal({ title: i18n.t("hub:profile.unableToCancel"), message: getErrorMessage(error) });
            } finally {
                setIsRequestingJoin(false);
            }
            return;
        }

        setIsRequestingJoin(true);
        try {
            // Unified join endpoint — the backend decides between an immediate follow (public hub)
            // and a pending request (private hub).
            const response = await authenticatedFetch(ENDPOINTS.REQUEST_HUB_JOIN(id), { method: 'POST' });
            if (response.ok) {
                patchHub(
                    isPublic
                        ? { isUserFollowHub: true, IsUserFollowHub: true }
                        : { hasPendingJoinRequest: true, HasPendingJoinRequest: true },
                );
            } else {
                const text = await response.text();
                setErrorModal({ title: i18n.t("hub:profile.unableToJoin"), message: getErrorMessage(text) || i18n.t("hub:profile.joinFailed") });
            }
        } catch (error) {
            setErrorModal({ title: i18n.t("hub:profile.unableToJoin"), message: getErrorMessage(error) });
        } finally {
            setIsRequestingJoin(false);
        }
    };

    const handleConfirmUnfollow = async () => {
        if (!user?.id) return;
        setIsUnfollowing(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.UNFOLLOW_HUB(user.id, id), { method: 'DELETE' });
            if (response.ok) {
                patchHub({ isUserFollowHub: false, IsUserFollowHub: false });
                setShowUnfollowConfirm(false);
            } else {
                const text = await response.text();
                setErrorModal({ title: i18n.t("hub:profile.unableToUnfollow"), message: getErrorMessage(text) || i18n.t("hub:profile.unfollowFailed") });
            }
        } catch (error) {
            setErrorModal({ title: i18n.t("hub:profile.unableToUnfollow"), message: getErrorMessage(error) });
        } finally {
            setIsUnfollowing(false);
        }
    };

    const handleRefresh = () => {
        queryClient.invalidateQueries({ queryKey: hubKeys.detail(id) });
        queryClient.invalidateQueries({ queryKey: ['hub-tournaments', id] });
        queryClient.invalidateQueries({ queryKey: ['hub-members', id] });
    };

    // ─── Full-page states ───────────────────────────────────────────────────────────────
    // react-query parks a query in fetchStatus 'paused' — not 'error' — when it can't reach the
    // network at all. Checked before isPending, or this renders a spinner that never resolves.
    if (hubQuery.fetchStatus === 'paused' && !hub) {
        return (
            <div>
                <PageHeader title={i18n.t("hub:profile.headerHub")} showBack backTo="/hubs" />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <div className="w-16 h-16 rounded-xl bg-amber-500/10 flex items-center justify-center mb-4">
                        <WifiOff size={28} className="text-warning" />
                    </div>
                    <p className="text-sm text-warning text-center font-semibold mb-1">{i18n.t("web:offline.title")}</p>
                    <p className="text-xs text-ink-5 text-center">{i18n.t("web:copy.offlineHint")}</p>
                </div>
            </div>
        );
    }

    if (hubQuery.isPending) {
        return (
            <div>
                <PageHeader title={i18n.t("hub:profile.headerHub")} showBack backTo="/hubs" />
                <div className="flex flex-col items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin text-primary" />
                    <p className="text-muted-foreground mt-4">{i18n.t("hub:profile.loadingHub")}</p>
                </div>
            </div>
        );
    }

    if (hubQuery.isError || !hub) {
        return (
            <div>
                <PageHeader title={i18n.t("hub:profile.headerHub")} showBack backTo="/hubs" />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-destructive mt-4 text-center font-medium">
                        {hubQuery.error ? getErrorMessage(hubQuery.error) : i18n.t("hub:profile.hubNotFound")}
                    </p>
                    <Button onClick={() => hubQuery.refetch()} className="mt-6">{i18n.t("common:retry")}</Button>
                </div>
            </div>
        );
    }

    const hubTabs: PremiumTabItem[] = [
        { label: i18n.t("hub:profile.tabOverview"), value: 'overview', icon: <LayoutGrid size={12} /> },
        {
            label: i18n.t("common:nav.tournaments"), value: 'tournaments', icon: <Trophy size={12} />,
            badge: hubTournamentsCount > 0 ? hubTournamentsCount : undefined,
            badgeTone: 'alert',
        },
        {
            label: i18n.t("hub:members.tabMembers"), value: 'members', icon: <Users size={12} />,
            badge: hubJoinCount > 0 ? hubJoinCount : undefined,
            badgeTone: 'alert',
        },
    ];

    const tournamentFilterTabs: PremiumTabItem[] = [
        { label: i18n.t("hub:profile.tabLive"), value: 'live', icon: <Radio size={12} />, badge: liveApprovals || undefined, badgeTone: 'alert' },
        { label: i18n.t("hub:profile.tabUpcoming"), value: 'upcoming', icon: <Clock size={12} />, badge: upcomingApprovals || undefined, badgeTone: 'alert' },
        { label: i18n.t("hub:profile.tabPast"), value: 'past', icon: <CheckCircle2 size={12} />, badge: pastApprovals || undefined, badgeTone: 'alert' },
    ];

    // Old backends don't send userHubRole — fall back to the flags we do have.
    const myRole = hub.userHubRole ?? hub.UserHubRole
        ?? (isOwner ? HubRole.HubOwner : isAdmin ? HubRole.HubAdmin : null);
    const ownerName = hub.ownerName || hub.OwnerName;
    const ownerId = hub.ownerId || hub.OwnerId || hub.userId || hub.UserId || hub.createdBy || hub.CreatedBy;
    const socials: HubSocialItem[] = hub.hubSocials || hub.HubSocials || [];

    const memberCount = hub.numberOfUsers ?? hub.NumberOfUsers ?? 0;
    const tournamentCount = hub.numberOfTournaments ?? hub.NumberOfTournaments ?? 0;
    const createdOn = hub.createdOn || hub.CreatedOn;
    const details: { label: string; value: ReactNode; onClick?: () => void }[] = [
        { label: i18n.t("hub:profile.accessLabel"), value: <span className="inline-flex items-center gap-1.5">{isPublic ? <Globe size={14} className="text-primary" /> : <Lock size={14} className="text-warning" />}{i18n.t(isPublic ? 'hub:profile.public' : 'hub:profile.private')}</span> },
        ...(myRole != null ? [{ label: i18n.t("hub:profile.yourRole"), value: <HubRoleBadge role={myRole} /> }] : []),
        ...(ownerName ? [{ label: i18n.t("hub:role.owner"), value: ownerName, onClick: ownerId ? () => navigate(`/player/${ownerId}`) : undefined }] : []),
        ...(createdOn ? [{ label: i18n.t("hub:profile.established"), value: formatDateSafe(createdOn) }] : []),
    ];
    const gutter = 'px-5 sm:px-8 xl:px-10';

    return (
        <div className="pb-12">
            {/* Page toolbar: the way back on the left, page-level tools on the right. */}
            <div className={`flex items-center justify-between gap-4 pb-4 pt-6 ${gutter}`}>
                <button type="button" onClick={() => { if (window.history.state?.idx > 0) navigate(-1); else navigate('/hubs'); }} className="inline-flex items-center gap-2 rounded-md py-1 pr-2 text-sm font-medium text-ink-3 transition-colors hover:text-ink">
                    <ArrowLeft size={16} />{i18n.t("common:nav.hubs")}
                </button>
                <div className="flex items-center gap-2">
                    <button type="button" onClick={handleRefresh} aria-label={i18n.t("web:refresh")} title={i18n.t("web:refresh")} className="web-icon-button">
                        <RefreshCw size={16} className={hubQuery.isFetching ? 'animate-spin' : undefined} />
                    </button>
                    {hub && (
                        <SourceNotificationsButton
                            kind="hubs"
                            id={id}
                            name={hubName}
                            avatarUrl={hubAvatarUrl}
                            involved={isFollowing || isOwner || isAdmin}
                        />
                    )}
                    <button type="button" onClick={() => setShareCardVisible(true)} aria-label={i18n.t("hub:profile.shareHub")} title={i18n.t("hub:profile.shareHub")} className="web-icon-button">
                        <Share2 size={16} />
                    </button>
                    {(isOwner || isAdmin) && (
                        <button type="button" onClick={() => navigate(`/hub/${id}/manage`)} className="desktop-secondary-button" aria-label={i18n.t("hub:manage.title")}>
                            <Settings size={16} /><span className="hidden sm:inline">{i18n.t("hub:manage.title")}</span>
                        </button>
                    )}
                </div>
            </div>

            <div className={gutter}>
                <HubHero
                    name={hubName}
                    avatarUrl={hubAvatarUrl}
                    isVerified={!!(hub.isVerified || hub.IsVerified)}
                    socials={socials}
                    isOwner={isOwner}
                    isFollowing={isFollowing}
                    hasPendingRequest={hasPendingRequest}
                    isPublic={isPublic}
                    isBusy={isRequestingJoin}
                    onFollowToggle={handleFollowToggle}
                    facts={[
                        { label: i18n.t("hub:members.tabMembers"), value: memberCount.toLocaleString(dateLocale()) },
                        { label: i18n.t("common:nav.tournaments"), value: tournamentCount.toLocaleString(dateLocale()) },
                    ]}
                />
            </div>

            <div className="mx-5 mb-8 border-b border-ink/10 sm:mx-8 xl:mx-10">
                <PremiumTabs
                    variant="underline"
                    tabs={hubTabs}
                    activeTab={hubTab}
                    onTabChange={value => setHubTab(value as HubTab)}
                />
            </div>

            {/* ─── OVERVIEW ─── */}
            {hubTab === 'overview' && (
                <div className={`grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px] ${gutter}`}>
                    <section className="min-w-0">
                        <h2 className="desktop-section-title">{i18n.t("hub:profile.about")}</h2>
                        <p className="mt-3 max-w-[70ch] whitespace-pre-line text-[15px] leading-7 text-ink-2">{hubDescription || <span className="text-ink-4">—</span>}</p>
                    </section>
                    <aside className="web-panel min-w-0 lg:sticky lg:top-24">
                        <h2 className="border-b border-ink/[0.08] px-5 py-3.5 text-sm font-semibold text-ink">{i18n.t("hub:profile.generalInfo")}</h2>
                        <dl className="divide-y divide-ink/[0.07] px-5">
                            {details.map(row => <div key={row.label} className="flex items-center justify-between gap-4 py-3">
                                <dt className="shrink-0 text-sm text-ink-3">{row.label}</dt>
                                <dd className="min-w-0 text-right text-sm font-medium text-ink">
                                    {row.onClick
                                        ? <button type="button" onClick={row.onClick} className="font-semibold text-primary hover:text-primary-bright">{row.value}</button>
                                        : row.value}
                                </dd>
                            </div>)}
                        </dl>
                    </aside>
                </div>
            )}

            {/* ─── MEMBERS ─── */}
            {hubTab === 'members' && (
                <div className={gutter}>
                    {canSeePrivate ? (
                        <>
                            <div className="mb-5 max-w-md">
                                <SearchInput value={memberSearch} onChange={setMemberSearch} placeholder={i18n.t("hub:members.searchMembers")} />
                            </div>

                            <ul className="web-panel grid overflow-hidden sm:grid-cols-2 xl:grid-cols-3 [&>li]:border-b [&>li]:border-ink/[0.07]">
                                {members.map((member, index) => {
                                    const mId = member.userId || member.UserId;
                                    const mName = member.username || member.Username || 'Unknown';
                                    const mAvatar = member.avatarUrl || member.AvatarUrl;
                                    const role = member.hubRole ?? member.HubRole ?? HubRole.HubMember;
                                    return (
                                        <li key={mId || `m-${index}`}>
                                            <button
                                                type="button"
                                                disabled={!mId}
                                                onClick={() => { if (mId) navigate(`/player/${mId}`); }}
                                                className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-card-elevated"
                                            >
                                                <PlayerAvatar src={mAvatar} name={mName} size="sm" />
                                                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink group-hover:text-primary">{mName}</span>
                                                {role !== HubRole.HubMember && <HubRoleBadge role={role} />}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>

                            <div ref={membersSentinel} aria-hidden />

                            {(membersQuery.isPending || membersQuery.isFetchingNextPage) && (
                                <div className="py-6 flex items-center justify-center">
                                    <Loader2 size={20} className="animate-spin text-info" />
                                </div>
                            )}

                            {!membersQuery.isPending && members.length === 0 && (
                                <div className="web-panel py-12 flex flex-col items-center px-6">
                                    <Users size={28} className="mb-3 text-ink-5" />
                                    <p className="text-sm font-semibold text-ink-4">
                                        {memberSearch ? i18n.t("hub:profile.noMatches") : i18n.t("hub:profile.noMembersYet")}
                                    </p>
                                    {memberSearch ? <p className="text-xs text-ink-5 mt-1">{i18n.t("hub:profile.tryDifferentSearch")}</p> : null}
                                </div>
                            )}
                        </>
                    ) : (
                        <PrivateContent message={i18n.t("hub:profile.privateMembersHint")} />
                    )}
                </div>
            )}

            {/* ─── TOURNAMENTS ─── */}
            {hubTab === 'tournaments' && (
                <div className={gutter}>
                    {canSeePrivate ? (
                        <>
                            <div className="mb-5 w-fit max-w-full">
                                <PremiumTabs
                                    tabs={tournamentFilterTabs}
                                    activeTab={tournamentFilter}
                                    onTabChange={value => setTournamentFilter(value as TournamentFilter)}
                                />
                            </div>

                            {tournaments.length === 0 && !tournamentsQuery.isFetching ? (
                                <div className="web-panel p-10 flex flex-col items-center">
                                    <Trophy size={28} className="text-ink-5" />
                                    <p className="text-ink-5 mt-4 text-center text-sm">{i18n.t("hub:profile.noTournamentsFound")}</p>
                                </div>
                            ) : (
                                <TournamentTable rows={tournaments.map(tournament => {
                                    const tId = tournament.id || tournament.Id || tournament.tournamentId || '';
                                    const opensAt = tournament.registrationOpensAt || tournament.RegistrationOpensAt || null;
                                    const status = getTournamentStatus(tournament.status ?? tournament.Status, opensAt);
                                    return {
                                        id: tId,
                                        name: tournament.name || tournament.Name || '',
                                        description: tournament.description || tournament.Description,
                                        status,
                                        date: status === 'scheduled' ? formatLocalDateTime(opensAt) : formatDateSafe(tournament.startDate || tournament.StartDate),
                                        region: getTournamentRegionName(tournament.region ?? tournament.Region),
                                        prizePool: `${getCurrencySymbol(tournament.prizeCurrency ?? tournament.PrizeCurrency)}${tournament.prize ?? tournament.Prize ?? 0}`,
                                        hubName,
                                        hubAvatarUrl,
                                        isPrivate: !!(tournament.isPrivate ?? tournament.IsPrivate),
                                        badgeCount: tournamentApprovals(tId)?.total ?? 0,
                                    };
                                })} />
                            )}

                            <div ref={tournamentsSentinel} aria-hidden />

                            {tournamentsQuery.isFetching && (
                                <div className="py-4 flex items-center justify-center">
                                    <Loader2 size={20} className="animate-spin text-primary" />
                                </div>
                            )}
                        </>
                    ) : (
                        <PrivateContent message={i18n.t("hub:profile.privateTournamentsHint")} />
                    )}
                </div>
            )}

            <ShareHubCardModal
                visible={shareCardVisible}
                onClose={() => setShareCardVisible(false)}
                hubId={id}
                name={hubName}
                avatarUrl={hubAvatarUrl}
                isVerified={!!(hub.isVerified || hub.IsVerified)}
                isPublic={isPublic}
                ownerName={ownerName || null}
                stats={{
                    followers: hub.numberOfUsers ?? hub.NumberOfUsers ?? 0,
                    tournaments: hub.numberOfTournaments ?? hub.NumberOfTournaments ?? 0,
                }}
            />

            <ConfirmationModal
                visible={showUnfollowConfirm}
                onClose={() => setShowUnfollowConfirm(false)}
                onConfirm={handleConfirmUnfollow}
                title={i18n.t("hub:profile.unfollowTitle")}
                message={i18n.t("hub:profile.unfollowMessage", { name: hubName })}
                isDestructive
                isLoading={isUnfollowing}
            />

            <StatusModal
                visible={!!errorModal}
                onClose={() => setErrorModal(null)}
                type="error"
                title={errorModal?.title ?? ''}
                message={errorModal?.message ?? ''}
                buttonText={i18n.t("hub:list.gotIt")}
            />
        </div>
    );
}

/** The locked panel non-followers see instead of the members / tournaments lists. */
function PrivateContent({ message }: { message: string }) {
    useTranslation();
    return (
        <div className="web-panel overflow-hidden">
            <div className="py-12 flex flex-col items-center justify-center px-6">
                <Lock size={28} className="mb-3 text-ink-5" />
                <p className="text-ink font-semibold text-base text-center">{i18n.t("hub:profile.privateContent")}</p>
                <p className="text-ink-4 mt-2 text-center text-sm px-6">{message}</p>
            </div>
        </div>
    );
}
