import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Gamepad2, Settings, Share2, Trophy } from 'lucide-react';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { ProfileIdentityCard } from '../components/profile/ProfileIdentityCard';
import { ProfileStatsPanel } from '../components/profile/ProfileStatsPanel';
import { ProfileMatchesTab, ProfileTournamentsTab } from '../components/profile/ProfileTabLists';
import { SharePlayerCardModal } from '../components/modals/SharePlayerCardModal';
import { useAuth } from '../context/AuthContext';
import { mapSocialsToLinks, withDiscordProfileLink } from '../lib/social';
import {
    useDedupedTournaments,
    usePlayerStats,
    useProfileMatches,
    useProfileTournaments,
} from '../hooks/useProfileData';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const tabs: PremiumTabItem[] = [
    { label: 'Stats', value: 'stats', icon: <BarChart3 size={12} /> },
    { label: 'Tournaments', value: 'tournaments', icon: <Trophy size={12} /> },
    { label: 'Matches', value: 'matches', icon: <Gamepad2 size={12} /> },
];

/**
 * Web port of gamehubz-mobile/src/screens/ProfileScreen.tsx.
 *
 * The identity card, the stats panel and both tab lists live in `components/profile/` and are
 * shared with PlayerProfilePage — on mobile the two screens carry the same markup twice. What
 * stays here is what makes this the *own* profile: the identity comes from AuthContext instead of
 * GET_USER_INFO, there is no friend bar, and the header opens Settings.
 */
export default function ProfilePage() {
    useDocumentTitle('My Profile');
    const { user, refreshUser } = useAuth();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('stats');
    const [shareCardVisible, setShareCardVisible] = useState(false);

    const userId = user?.id ?? '';
    const openTournament = useCallback((id: string) => navigate(`/tournament/${id}`), [navigate]);

    // Mobile re-runs refreshUser on every tab focus (its screens stay mounted). On the web the
    // route remounts, so a single pass on mount is the equivalent.
    useEffect(() => {
        if (userId) refreshUser();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId]);

    const statsQuery = usePlayerStats(userId);
    const tournamentsQuery = useProfileTournaments(userId, activeTab === 'tournaments');
    const matchesQuery = useProfileMatches(userId, activeTab === 'matches');

    const userTournaments = useDedupedTournaments(tournamentsQuery.data);
    const userMatches = matchesQuery.data?.pages.flatMap(p => p.items) ?? [];

    const username = user?.username || 'Guest';
    const stats = statsQuery.data ?? null;
    const socialLinks = withDiscordProfileLink(
        mapSocialsToLinks(user?.userSocials),
        user?.discordUserId,
        user?.discordUsername,
    );

    return (
        <div className="pb-8">
            {/* Top Bar */}
            {/* text-2xl to match the Tournaments / Hubs / Social headers — the ported phone size
                (text-lg) looked like a different app once the pages sat side by side. */}
            {/* Same cap as the content below, or the title floats off on its own at the far left
                while the card it labels sits centred. */}
            <div className="mx-auto w-full max-w-[1040px] flex flex-row justify-between items-center px-6 pt-4 pb-2">
                <h1 className="text-2xl font-black text-white tracking-tight">Profile</h1>
                <div className="flex flex-row items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShareCardVisible(true)}
                        disabled={!userId}
                        aria-label="Share profile"
                        title="Share profile"
                        className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white/5 border border-white/10 text-foreground hover:bg-white/10 transition-colors disabled:opacity-50"
                    >
                        <Share2 size={20} />
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/settings')}
                        aria-label="Settings"
                        className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white/5 border border-white/10 text-foreground hover:bg-white/10 transition-colors"
                    >
                        <Settings size={20} />
                    </button>
                </div>
            </div>

            {/* Same stack as the phone — identity banner, tabs, content — in one capped, centred
                column. A sidebar split would leave the content ~1100px wide on a desktop monitor,
                and everything in it was drawn for a phone: stat rows become thin lines and match
                cards become banners. Capping the column is what keeps the density the mobile app
                has; the width is used by the layout inside each card, not by stretching it. */}
            <div className="px-5 mt-3 mx-auto w-full max-w-[1040px] flex flex-col gap-3">
                <ProfileIdentityCard
                    username={username}
                    nickName={user?.nickName || 'No Nickname'}
                    avatarUrl={user?.avatarUrl}
                    region={user?.region}
                    countryName={user?.countryName}
                    countryFlag={user?.countryFlag}
                    socialLinks={socialLinks}
                />

                <div>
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
                            fallbackUserAvatarUrl={user?.avatarUrl}
                        />
                    )}
                </div>
            </div>

            {userId && (
                <SharePlayerCardModal
                    visible={shareCardVisible}
                    onClose={() => setShareCardVisible(false)}
                    playerId={userId}
                    name={user?.nickName || user?.username || 'Player'}
                    avatarUrl={user?.avatarUrl}
                    stats={{
                        matches: stats?.stats?.totalMatches ?? 0,
                        winRate: stats?.stats?.winRate ?? 0,
                        wins: stats?.stats?.wins ?? 0,
                        draws: stats?.stats?.draws ?? 0,
                        losses: stats?.stats?.losses ?? 0,
                        trophies: stats?.stats?.tournamentsWon ?? 0,
                    }}
                />
            )}
        </div>
    );
}
