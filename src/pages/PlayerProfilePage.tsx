import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, BarChart3, Gamepad2, Loader2, Share2, Trophy, WifiOff } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { ProfileIdentityCard } from '../components/profile/ProfileIdentityCard';
import { ProfileStatsContent } from '../components/profile/ProfileStatsContent';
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
    { get label() { return i18n.t("profile:tabStats"); }, value: 'stats', icon: <BarChart3 size={12} /> },
    { get label() { return i18n.t("profile:tournaments"); }, value: 'tournaments', icon: <Trophy size={12} /> },
    { get label() { return i18n.t("profile:tabMatches"); }, value: 'matches', icon: <Gamepad2 size={12} /> },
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
    useTranslation();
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
    useDocumentTitle(userInfo?.nickName || userInfo?.username || i18n.t("profile:playerProfile"));

    // ─── Full-page states ───────────────────────────────────────────────────────────────
    // react-query parks a query in fetchStatus 'paused' — not 'error' — when it can't reach the
    // network at all. Checked before isPending, or this renders a spinner that never resolves.
    if (infoQuery.fetchStatus === 'paused' && !userInfo) {
        return (
            <div>
                <PageHeader title={i18n.t("profile:playerProfile")} showBack backTo="/social" />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mb-4">
                        <WifiOff size={28} className="text-warning" />
                    </div>
                    <p className="text-sm text-amber-400 text-center font-semibold mb-1">{i18n.t("web:offline.title")}</p>
                    <p className="text-xs text-slate-600 text-center">{i18n.t("web:copy.offlineHint")}</p>
                </div>
            </div>
        );
    }

    if (infoQuery.isPending) {
        return (
            <div>
                <PageHeader title={i18n.t("profile:playerProfile")} showBack backTo="/social" />
                <div className="flex flex-col items-center justify-center py-24">
                    <Loader2 size={32} className="animate-spin text-primary" />
                    <p className="text-muted-foreground mt-4">{i18n.t("profile:loadingStats")}</p>
                </div>
            </div>
        );
    }

    if (infoQuery.isError || !userInfo) {
        return (
            <div>
                <PageHeader title={i18n.t("profile:playerProfile")} showBack backTo="/social" />
                <div className="flex flex-col items-center justify-center py-24 px-6">
                    <AlertCircle size={48} className="text-destructive" />
                    <p className="text-destructive mt-4 text-center font-medium">
                        {infoQuery.error ? getErrorMessage(infoQuery.error) : i18n.t("profile:playerNotFound")}
                    </p>
                    <Button onClick={() => infoQuery.refetch()} className="mt-6">{i18n.t("common:retry")}</Button>
                </div>
            </div>
        );
    }

    const username = userInfo.username || i18n.t("common:unknown");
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
            <div className="desktop-content">
                <Link to="/social" className="mt-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={15} />{i18n.t("common:back")}</Link>
                <ProfileIdentityCard
                    username={username}
                    nickName={userInfo.nickName || username || i18n.t("web:copy.noNickname")}
                    avatarUrl={userInfo.avatarUrl}
                    region={userInfo.region}
                    countryName={userInfo.countryName}
                    countryCode={userInfo.country}
                    countryFlag={userInfo.countryFlag}
                    socialLinks={socialLinks}
                    actions={<div className="flex flex-wrap items-center gap-3">
                        <button type="button" onClick={() => setShareCardVisible(true)} className="desktop-secondary-button"><Share2 size={15} />{i18n.t("profile:shareProfile")}</button>
                        {!isSelf && <FriendActionBar otherUserId={id} otherUsername={username} otherAvatarUrl={userInfo.avatarUrl} />}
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
                            fallbackUserAvatarUrl={userInfo.avatarUrl}
                        />
                    )}
                </div>
            </div>

            <SharePlayerCardModal
                visible={shareCardVisible}
                onClose={() => setShareCardVisible(false)}
                playerId={id}
                name={userInfo.nickName || username || i18n.t("common:player")}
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
