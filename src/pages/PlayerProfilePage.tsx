import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, BarChart3, Gamepad2, Loader2, Share2, Trophy, WifiOff } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { ProfileIdentityCard } from '../components/profile/ProfileIdentityCard';
import { ProfileStatsPanel } from '../components/profile/ProfileStatsPanel';
import { ProfileMatchesTab, ProfileTournamentsTab } from '../components/profile/ProfileTabLists';
import { FriendActionBar } from '../components/profile/FriendActionBar';
import { SharePlayerCardModal } from '../components/modals/SharePlayerCardModal';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api';
import { mapSocialsToLinks, withDiscordProfileLink } from '../lib/social';
import {
    useDedupedTournaments,
    usePlayerStats,
    useProfileMatches,
    useProfileTournaments,
    useUserInfo,
} from '../hooks/useProfileData';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const tabs: PremiumTabItem[] = [
    { label: 'Stats', value: 'stats', icon: <BarChart3 size={12} /> },
    { label: 'Tournaments', value: 'tournaments', icon: <Trophy size={12} /> },
    { label: 'Matches', value: 'matches', icon: <Gamepad2 size={12} /> },
];

/**
 * Web port of gamehubz-mobile/src/screens/PlayerProfileScreen.tsx.
 *
 * That screen and ProfileScreen.tsx are the same page twice over — identity card, the same three
 * tabs, the same stats panel — so here they share `components/profile/` and `useProfileData`, and
 * this file owns only what viewing *someone else* adds: the id from the URL, GET_USER_INFO instead
 * of AuthContext, and the FriendActionBar.
 *
 * Deviations from mobile, all deliberate:
 *  - Mobile clears the previous player's rows by hand when `id` changes; here each player's pages
 *    live under their own query key, so switching profiles can't show the previous player's rows.
 *  - Opening your own /player/:id URL shows the profile without the friend bar (the backend
 *    answers `Self`), rather than mobile's identical behaviour of just rendering it.
 */
export default function PlayerProfilePage() {
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState('stats');
    const [shareCardVisible, setShareCardVisible] = useState(false);

    const openTournament = useCallback((tid: string) => navigate(`/tournament/${tid}`), [navigate]);

    const infoQuery = useUserInfo(id);
    const statsQuery = usePlayerStats(id);
    const tournamentsQuery = useProfileTournaments(id, activeTab === 'tournaments');
    const matchesQuery = useProfileMatches(id, activeTab === 'matches');

    const userInfo = infoQuery.data;
    const userTournaments = useDedupedTournaments(tournamentsQuery.data);
    const userMatches = matchesQuery.data?.pages.flatMap(p => p.items) ?? [];

    // Above the early returns below — hooks can't sit behind a conditional.
    useDocumentTitle(userInfo?.nickName || userInfo?.username || 'Player Profile');

    // ─── Full-page states ───────────────────────────────────────────────────────────────
    // react-query parks a query in fetchStatus 'paused' — not 'error' — when it can't reach the
    // network at all. Checked before isPending, or this renders a spinner that never resolves.
    if (infoQuery.fetchStatus === 'paused' && !userInfo) {
        return (
            <div>
                <PageHeader title="Player Profile" showBack backTo="/social" />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <div className="w-16 h-16 rounded-3xl bg-amber-500/10 flex items-center justify-center mb-4">
                        <WifiOff size={28} className="text-warning" />
                    </div>
                    <p className="text-sm text-amber-400 text-center font-semibold mb-1">You appear to be offline</p>
                    <p className="text-xs text-slate-600 text-center">This profile will load as soon as the connection is back.</p>
                </div>
            </div>
        );
    }

    if (infoQuery.isPending) {
        return (
            <div>
                <PageHeader title="Player Profile" showBack backTo="/social" />
                <div className="flex flex-col items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin text-primary" />
                    <p className="text-muted-foreground mt-4">Loading stats...</p>
                </div>
            </div>
        );
    }

    if (infoQuery.isError || !userInfo) {
        return (
            <div>
                <PageHeader title="Player Profile" showBack backTo="/social" />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-destructive mt-4 text-center font-medium">
                        {infoQuery.error ? getErrorMessage(infoQuery.error) : 'Player not found'}
                    </p>
                    <Button onClick={() => infoQuery.refetch()} className="mt-6">Retry</Button>
                </div>
            </div>
        );
    }

    const username = userInfo.username || 'Unknown';
    const socialLinks = withDiscordProfileLink(
        mapSocialsToLinks(userInfo.userSocials),
        userInfo.discordUserId,
        userInfo.discordUsername,
    );
    const stats = statsQuery.data ?? null;
    // Rendering your own profile through /player/:id — the friend bar has nothing to offer.
    const isSelf = !!user?.id && user.id.toLowerCase() === id.toLowerCase();

    return (
        <div className="pb-8">
            <PageHeader
                title="Player Profile"
                showBack
                backTo="/social"
                rightElement={
                    <button
                        type="button"
                        onClick={() => setShareCardVisible(true)}
                        aria-label="Share profile"
                        title="Share profile"
                        className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white/5 border border-white/10 text-foreground hover:bg-white/10 transition-colors"
                    >
                        <Share2 size={18} />
                    </button>
                }
            />

            {/* Same split as the own-profile page: identity parks in a sticky left column on
                desktop, the tabs take the rest. */}
            <div className="px-5 mt-3 flex flex-col lg:flex-row lg:items-start gap-5">
                <div className="lg:w-80 xl:w-96 shrink-0 lg:sticky lg:top-5 flex flex-col gap-3">
                    <ProfileIdentityCard
                        username={username}
                        nickName={userInfo.nickName || username || 'No Nickname'}
                        avatarUrl={userInfo.avatarUrl}
                        region={userInfo.region}
                        countryName={userInfo.countryName}
                        countryFlag={userInfo.countryFlag}
                        socialLinks={socialLinks}
                    />

                    {!isSelf && (
                        <FriendActionBar
                            otherUserId={id}
                            otherUsername={username}
                            otherAvatarUrl={userInfo.avatarUrl}
                        />
                    )}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="mb-3">
                        <PremiumTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
                    </div>

                    {activeTab === 'stats' && (
                        <ProfileStatsPanel stats={stats?.stats ?? null} performance={stats?.performance ?? []} />
                    )}

                    {activeTab === 'tournaments' && (
                        <ProfileTournamentsTab
                            query={tournamentsQuery}
                            tournaments={userTournaments}
                            onOpenTournament={openTournament}
                        />
                    )}

                    {activeTab === 'matches' && (
                        <ProfileMatchesTab
                            query={matchesQuery}
                            matches={userMatches}
                            fallbackUserName={username}
                            fallbackUserAvatarUrl={userInfo.avatarUrl}
                        />
                    )}
                </div>
            </div>

            <SharePlayerCardModal
                visible={shareCardVisible}
                onClose={() => setShareCardVisible(false)}
                playerId={id}
                name={userInfo.nickName || username || 'Player'}
                avatarUrl={userInfo.avatarUrl}
                stats={{
                    matches: stats?.stats?.totalMatches ?? 0,
                    winRate: stats?.stats?.winRate ?? 0,
                    wins: stats?.stats?.wins ?? 0,
                    draws: stats?.stats?.draws ?? 0,
                    losses: stats?.stats?.losses ?? 0,
                    trophies: stats?.stats?.tournamentsWon ?? 0,
                }}
            />
        </div>
    );
}
