import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Gamepad2, Pencil, Share2, Trophy } from 'lucide-react';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { ProfileIdentityCard } from '../components/profile/ProfileIdentityCard';
import { ProfileStatsContent } from '../components/profile/ProfileStatsContent';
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
    { get label() { return i18n.t("profile:tabStats"); }, value: 'stats', icon: <BarChart3 size={12} /> },
    { get label() { return i18n.t("profile:tournaments"); }, value: 'tournaments', icon: <Trophy size={12} /> },
    { get label() { return i18n.t("profile:tabMatches"); }, value: 'matches', icon: <Gamepad2 size={12} /> },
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
    useTranslation();
    useDocumentTitle(i18n.t("common:nav.profile"));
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

    const username = user?.username || i18n.t("profile:guest");
    const stats = statsQuery.data ?? null;
    const socialLinks = withDiscordProfileLink(
        mapSocialsToLinks(user?.userSocials),
        user?.discordUserId,
        user?.discordUsername,
    );

    return (
        <div className="pb-8">
            <div className="desktop-content">
                <ProfileIdentityCard
                    username={username}
                    nickName={user?.nickName || i18n.t("web:copy.noNickname")}
                    avatarUrl={user?.avatarUrl}
                    region={user?.region}
                    countryName={user?.countryName}
                    countryCode={user?.country}
                    countryFlag={user?.countryFlag}
                    socialLinks={socialLinks}
                    actions={<div className="flex flex-wrap items-center gap-3">
                    <button type="button" onClick={() => setShareCardVisible(true)} disabled={!userId} className="desktop-secondary-button"><Share2 size={15} />{i18n.t("profile:shareProfile")}</button>
                    <button type="button" onClick={() => navigate('/settings/profile')} className="desktop-secondary-button"><Pencil size={15} />{i18n.t("profile:socialModal.title")}</button>
                </div>}
                />

                <div className="min-w-0">
                    <div className="mb-2 border-b border-white/10">
                        <PremiumTabs variant="underline" tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
                    </div>

                    {activeTab === 'stats' && (
                        <ProfileStatsContent query={statsQuery} />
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
                    name={user?.nickName || user?.username || i18n.t("common:player")}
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
