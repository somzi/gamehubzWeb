import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
    BarChart3,
    FileText,
    Gamepad2,
    Globe,
    Loader2,
    Settings,
    TrendingUp,
    Trophy,
    WifiOff,
} from 'lucide-react';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { CircularProgress } from '../components/ui/CircularProgress';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { SocialLinks } from '../components/profile/SocialLinks';
import { MatchHistoryCard } from '../components/cards/MatchHistoryCard';
import { TournamentCard } from '../components/cards/TournamentCard';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetch, ENDPOINTS } from '../lib/api';
import { SocialType } from '../types/auth';
import type { PlayerMatchesDto } from '../types/user';
import { cn, formatDateSafe, getCurrencySymbol } from '../lib/utils';
import { getSocialUrl, withDiscordProfileLink } from '../lib/social';
import type { MappedSocialLink, SocialPlatform } from '../lib/social';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';

const tabs: PremiumTabItem[] = [
    { label: 'Stats', value: 'stats', icon: <BarChart3 size={12} /> },
    { label: 'Tournaments', value: 'tournaments', icon: <Trophy size={12} /> },
    { label: 'Matches', value: 'matches', icon: <Gamepad2 size={12} /> },
];

const PAGE_SIZE = 10;

interface ListPage<T> {
    items: T[];
    nextPage: number | undefined;
}

/** Web port of gamehubz-mobile/src/screens/ProfileScreen.tsx. */
export default function ProfilePage() {
    const { user, refreshUser } = useAuth();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('stats');

    const openTournament = useCallback((id: string) => navigate(`/tournament/${id}`), [navigate]);

    // Mobile re-runs refreshUser on every tab focus (its screens stay mounted). On the web the
    // route remounts, so a single pass on mount is the equivalent.
    useEffect(() => {
        if (user?.id) refreshUser();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const statsQuery = useQuery<PlayerMatchesDto>({
        queryKey: ['player-stats', user?.id],
        queryFn: async () => {
            const res = await authenticatedFetch(ENDPOINTS.GET_PLAYER_STATS(user!.id));
            if (!res.ok) throw new Error('Failed to load stats');
            const statsData = await res.json();
            const s = statsData.result || statsData;
            return {
                stats: s.stats || s.Stats ? {
                    totalMatches: s.stats?.TotalMatches || s.stats?.totalMatches || s.Stats?.TotalMatches || s.Stats?.totalMatches || 0,
                    wins: s.stats?.Wins || s.stats?.wins || s.Stats?.Wins || s.Stats?.wins || 0,
                    losses: s.stats?.Losses || s.stats?.losses || s.Stats?.Losses || s.Stats?.losses || 0,
                    draws: s.stats?.Draws || s.stats?.draws || s.Stats?.Draws || s.Stats?.draws || 0,
                    tournamentsWon: s.stats?.tournamentsWon || s.Stats?.tournamentsWon || 0,
                    winRate: s.stats?.WinRate || s.stats?.winRate || s.Stats?.WinRate || s.Stats?.winRate || 0,
                } : null,
                performance: (s.performance || s.Performance || []).map((m: any) => ({
                    outcome: (m.outcome || m.Outcome || 'L') as 'W' | 'L' | 'D',
                })),
            };
        },
        enabled: !!user?.id,
        staleTime: 30_000,
    });

    const tournamentsQuery = useInfiniteQuery<ListPage<any>>({
        queryKey: ['profile-tournaments', user?.id],
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const response = await authenticatedFetch(ENDPOINTS.GET_PROFILE_TOURNAMENTS(user!.id, page));
            if (!response.ok) throw new Error('Failed to load tournaments');
            const data = await response.json();
            const items = data.items || data.Items || data.result || data;
            const itemsArray = Array.isArray(items) ? items : [];
            return { items: itemsArray, nextPage: itemsArray.length === PAGE_SIZE ? page + 1 : undefined };
        },
        getNextPageParam: last => last.nextPage,
        // Only fetch once the user opens the tab — same lazy behaviour as the mobile screen.
        enabled: !!user?.id && activeTab === 'tournaments',
        staleTime: 30_000,
    });

    const matchesQuery = useInfiniteQuery<ListPage<any>>({
        queryKey: ['profile-matches', user?.id],
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const response = await authenticatedFetch(ENDPOINTS.GET_PROFILE_MATCHES(user!.id, page));
            if (!response.ok) throw new Error('Failed to load matches');
            const data = await response.json();
            const items = data.items || data.Items || data.result || data;
            const itemsArray = Array.isArray(items) ? items : [];
            return { items: itemsArray, nextPage: itemsArray.length === PAGE_SIZE ? page + 1 : undefined };
        },
        getNextPageParam: last => last.nextPage,
        enabled: !!user?.id && activeTab === 'matches',
        staleTime: 30_000,
    });

    // De-dupe tournaments by id — the mobile screen does the same when appending pages.
    const userTournaments = useMemo(() => {
        const seen = new Set<string>();
        const out: any[] = [];
        for (const t of tournamentsQuery.data?.pages.flatMap(p => p.items) ?? []) {
            const id = t.id || t.Id;
            if (seen.has(id)) continue;
            seen.add(id);
            out.push(t);
        }
        return out;
    }, [tournamentsQuery.data]);

    const userMatches = useMemo(
        () => matchesQuery.data?.pages.flatMap(p => p.items) ?? [],
        [matchesQuery.data],
    );

    const getRegionName = (region?: number) => {
        switch (region) {
            case 1: return 'North America';
            case 2: return 'Europe';
            case 3: return 'Asia';
            case 4: return 'South America';
            case 5: return 'Africa';
            case 6: return 'Oceania';
            default: return 'Global';
        }
    };

    const playerMatches = statsQuery.data ?? null;

    const displayData = {
        username: user?.username || 'Guest',
        nickName: user?.nickName || 'No Nickname',
        region: getRegionName(user?.region),
        countryName: user?.countryName || null,
        countryFlag: user?.countryFlag || null,
        totalMatches: playerMatches?.stats?.totalMatches || 0,
        winPercentage: playerMatches?.stats?.winRate || 0,
        wins: playerMatches?.stats?.wins || 0,
        losses: playerMatches?.stats?.losses || 0,
        draws: playerMatches?.stats?.draws || 0,
        tournamentsWon: playerMatches?.stats?.tournamentsWon || 0,
        socials: user?.userSocials || [],
    };

    const performanceList = playerMatches?.performance || [];

    const mapSocialsToLinks = (socials: any[]): MappedSocialLink[] => {
        return socials.flatMap(s => {
            const type = s.socialType !== undefined ? s.socialType : s.type;
            let platform: SocialPlatform | null = null;

            switch (type) {
                case SocialType.Instagram: platform = 'instagram'; break;
                case SocialType.X: platform = 'twitter'; break;
                case SocialType.Facebook: platform = 'facebook'; break;
                case SocialType.TikTok: platform = 'tiktok'; break;
                case SocialType.YouTube: platform = 'youtube'; break;
                case SocialType.Discord: platform = 'discord'; break;
                case SocialType.Telegram: platform = 'telegram'; break;
                case SocialType.Twitch: platform = 'twitch'; break;
                case SocialType.Kick: platform = 'kick'; break;
            }

            if (!platform) return [];
            const url = s.url && s.url !== '#' ? s.url : getSocialUrl(platform, s.username);
            return [{ platform, username: s.username, url }];
        });
    };

    const getTournamentStatus = (status: number): 'live' | 'upcoming' | 'completed' => {
        switch (status) {
            case 3: return 'live';
            case 4: return 'completed';
            default: return 'upcoming';
        }
    };

    const socialLinks = withDiscordProfileLink(
        mapSocialsToLinks(displayData.socials),
        user?.discordUserId,
        user?.discordUsername,
    );

    return (
        <div className="pb-8">
            {/* Top Bar */}
            <div className="flex flex-row justify-between items-center px-6 py-2">
                <h1 className="text-lg font-black text-white tracking-tight">Profile</h1>
                <div className="flex flex-row items-center gap-2">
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

            {/* On desktop the identity card parks in a sticky left column and the tabs get the rest. */}
            <div className="px-5 mt-3 flex flex-col lg:flex-row lg:items-start gap-5">
                {/* ─── Profile Card ─── */}
                <div className="lg:w-80 xl:w-96 shrink-0 lg:sticky lg:top-5">
                    <div className="bg-card rounded-3xl p-5">
                        <div className="flex flex-row items-center gap-3.5">
                            {/* Avatar with glow border */}
                            <div
                                className="rounded-full p-[3px] shrink-0"
                                style={{
                                    border: '2.5px solid rgba(16,185,129,0.5)',
                                    boxShadow: '0 0 10px rgba(16, 185, 129, 0.35)',
                                }}
                            >
                                <PlayerAvatar src={user?.avatarUrl} name={displayData.username} size="xl" className="border-0" />
                            </div>

                            <div className="flex-1 min-w-0">
                                <h2 className="text-xl font-black text-white tracking-tight truncate">{displayData.username}</h2>
                                <div className="mt-1.5">
                                    <span className="inline-flex flex-row items-center bg-emerald-500/10 px-2.5 py-1 rounded-lg max-w-full">
                                        <Gamepad2 size={12} className="text-primary shrink-0" />
                                        <span className="text-primary font-bold text-xs ml-1.5 truncate">{displayData.nickName}</span>
                                    </span>
                                </div>
                                {displayData.countryName ? (
                                    <div className="mt-2">
                                        <div className="flex flex-row items-center mb-1">
                                            <span className="w-[18px] text-center text-[13px]">{displayData.countryFlag ?? '🌐'}</span>
                                            <span className="text-slate-200 font-black text-[11px] ml-1.5 uppercase tracking-[2px] truncate">
                                                {displayData.countryName}
                                            </span>
                                        </div>
                                        <div className="flex flex-row items-center">
                                            <span className="w-[18px] flex justify-center text-muted-foreground">
                                                <Globe size={11} />
                                            </span>
                                            <span className="text-slate-400 font-bold text-[10px] ml-1.5 uppercase tracking-[2px]">
                                                {displayData.region}
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-row items-center mt-1.5 text-slate-500">
                                        <Globe size={11} />
                                        <span className="font-bold text-[10px] ml-1.5 uppercase tracking-widest">{displayData.region}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {socialLinks.length > 0 && (
                            <div className="mt-4 pt-3 border-t border-white/[0.04]">
                                <SocialLinks links={socialLinks} className="justify-center" />
                            </div>
                        )}
                    </div>
                </div>

                {/* ─── Tabs ─── */}
                <div className="flex-1 min-w-0">
                    <div className="mb-3">
                        <PremiumTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
                    </div>

                    {activeTab === 'stats' && (
                        <div className="flex flex-col gap-2.5">
                            {/* ─── Quick Stats ─── */}
                            <div className="flex flex-row bg-card rounded-2xl p-1 gap-0.5">
                                <div className="flex-1 py-2 flex flex-col items-center">
                                    <span className="text-white text-base font-black">{displayData.totalMatches}</span>
                                    <span className="text-slate-600 text-[7px] uppercase font-black tracking-[2px]">Played</span>
                                </div>
                                <div className="w-px bg-white/[0.04] my-2" />
                                <div className="flex-1 py-2 flex flex-col items-center">
                                    <span className="text-primary text-base font-black">{displayData.wins}</span>
                                    <span className="text-slate-600 text-[7px] uppercase font-black tracking-[2px]">Wins</span>
                                </div>
                                <div className="w-px bg-white/[0.04] my-2" />
                                <div className="flex-1 py-2 flex flex-col items-center">
                                    <span className="text-amber-400 text-base font-black">{displayData.tournamentsWon || 0}</span>
                                    <span className="text-slate-600 text-[7px] uppercase font-black tracking-[2px]">Trophies</span>
                                </div>
                                <div className="w-px bg-white/[0.04] my-2" />
                                <div className="flex-1 py-2 flex flex-col items-center">
                                    <span className="text-indigo-400 text-base font-black">{Math.round(displayData.winPercentage)}%</span>
                                    <span className="text-slate-600 text-[7px] uppercase font-black tracking-[2px]">Win %</span>
                                </div>
                            </div>

                            {/* ─── Recent Form ─── */}
                            <div className="bg-card rounded-3xl p-4">
                                <div className="flex flex-row items-center justify-between mb-3 gap-2">
                                    <div className="flex flex-row items-center gap-2">
                                        <span className="w-7 h-7 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                                            <TrendingUp size={14} />
                                        </span>
                                        <span className="text-[11px] font-black text-white uppercase tracking-widest">Recent Form</span>
                                    </div>
                                    {performanceList.length > 0 && (
                                        <div className="flex flex-row items-center gap-2">
                                            <span className="flex flex-row items-center gap-[3px]">
                                                <span className="w-2 h-2 rounded-full bg-primary" />
                                                <span className="text-[8px] text-slate-500 font-bold uppercase">Win</span>
                                            </span>
                                            <span className="flex flex-row items-center gap-[3px]">
                                                <span className="w-2 h-2 rounded-full bg-yellow-500" />
                                                <span className="text-[8px] text-slate-500 font-bold uppercase">Draw</span>
                                            </span>
                                            <span className="flex flex-row items-center gap-[3px]">
                                                <span className="w-2 h-2 rounded-full bg-destructive" />
                                                <span className="text-[8px] text-slate-500 font-bold uppercase">Loss</span>
                                            </span>
                                        </div>
                                    )}
                                </div>
                                {performanceList.length > 0 ? (
                                    <>
                                        <div className="flex flex-row items-center justify-center gap-1.5">
                                            {[...performanceList].reverse().slice(-10).map((match, i) => (
                                                <div key={i} className="flex-1 flex justify-center">
                                                    <span
                                                        className={cn(
                                                            'w-7 h-7 rounded-lg flex items-center justify-center border-[1.5px]',
                                                            match.outcome === 'W'
                                                                ? 'bg-primary/15 border-primary/30'
                                                                : match.outcome === 'D'
                                                                    ? 'bg-yellow-500/15 border-yellow-500/30'
                                                                    : 'bg-destructive/15 border-destructive/30',
                                                        )}
                                                    >
                                                        <span
                                                            className={cn(
                                                                'text-[10px] font-black',
                                                                match.outcome === 'W'
                                                                    ? 'text-primary'
                                                                    : match.outcome === 'D'
                                                                        ? 'text-yellow-500'
                                                                        : 'text-destructive',
                                                            )}
                                                        >
                                                            {match.outcome}
                                                        </span>
                                                    </span>
                                                </div>
                                            ))}
                                            {Array.from({ length: Math.max(0, 10 - performanceList.length) }).map((_, i) => (
                                                <div key={`empty-${i}`} className="flex-1 flex justify-center">
                                                    <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/[0.03] border-[1.5px] border-white/[0.04]">
                                                        <span className="text-[10px] font-black text-white/10">-</span>
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="flex flex-row items-center justify-between mt-2 px-1">
                                            <span className="text-[7px] text-slate-600 font-bold uppercase tracking-wider">Oldest</span>
                                            <span className="flex-1 mx-3 h-px bg-white/[0.04]" />
                                            <span className="text-[7px] text-slate-600 font-bold uppercase tracking-wider">Latest</span>
                                        </div>
                                    </>
                                ) : (
                                    <div className="flex flex-col items-center py-4 text-[#1E293B]">
                                        <BarChart3 size={28} />
                                        <span className="text-slate-600 text-[10px] mt-2">No performance data yet</span>
                                    </div>
                                )}
                            </div>

                            {/* ─── Win Rate Hero ─── */}
                            <div className="bg-card rounded-3xl p-5 flex flex-col items-center">
                                <div
                                    className="relative w-[100px] h-[100px] flex items-center justify-center mb-3.5"
                                    style={{ filter: 'drop-shadow(0 0 14px rgba(16, 185, 129, 0.3))' }}
                                >
                                    <CircularProgress
                                        percentage={Math.round(displayData.winPercentage)}
                                        size={100}
                                        strokeWidth={9}
                                        color="#10B981"
                                        backgroundColor="#1E293B"
                                        showText={false}
                                    />
                                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                                        <span className="text-white text-2xl font-black">{Math.round(displayData.winPercentage)}%</span>
                                        <span className="text-slate-500 text-[7px] uppercase font-black tracking-[2px]">Win Rate</span>
                                    </div>
                                </div>

                                {/* ─── W / D / L Horizontal Bars ─── */}
                                <div className="w-full flex flex-col gap-2">
                                    <StatBar label="Wins" value={displayData.wins} total={displayData.totalMatches} dotClass="bg-primary" textClass="text-primary" barClass="bg-primary" />
                                    <StatBar label="Draws" value={displayData.draws} total={displayData.totalMatches} dotClass="bg-yellow-500" textClass="text-yellow-500" barClass="bg-yellow-500" />
                                    <StatBar label="Losses" value={displayData.losses} total={displayData.totalMatches} dotClass="bg-destructive" textClass="text-destructive" barClass="bg-destructive" />
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'tournaments' && (
                        <TabList
                            isPending={tournamentsQuery.isPending}
                            isPaused={tournamentsQuery.fetchStatus === 'paused'}
                            isEmpty={userTournaments.length === 0}
                            emptyIcon={<Trophy size={48} />}
                            emptyText="No tournaments found."
                            isFetchingNextPage={tournamentsQuery.isFetchingNextPage}
                            hasNextPage={!!tournamentsQuery.hasNextPage}
                            onLoadMore={() => tournamentsQuery.fetchNextPage()}
                        >
                            {userTournaments.map((t, i) => (
                                <TournamentCard
                                    key={t.id}
                                    name={t.name || t.title}
                                    status={getTournamentStatus(t.status)}
                                    date={formatDateSafe(t.startDate, 'N/A')}
                                    region="Global"
                                    prizePool={`${getCurrencySymbol(t.prizeCurrency)}${t.prize}`}
                                    index={i}
                                    onClick={() => openTournament(t.id)}
                                    hubName={t.hubName || t.HubName}
                                    hubAvatarUrl={t.hubAvatarUrl || t.HubAvatarUrl}
                                />
                            ))}
                        </TabList>
                    )}

                    {activeTab === 'matches' && (
                        <TabList
                            isPending={matchesQuery.isPending}
                            isPaused={matchesQuery.fetchStatus === 'paused'}
                            isEmpty={userMatches.length === 0}
                            emptyIcon={<FileText size={48} />}
                            emptyText="No match history available yet."
                            isFetchingNextPage={matchesQuery.isFetchingNextPage}
                            hasNextPage={!!matchesQuery.hasNextPage}
                            onLoadMore={() => matchesQuery.fetchNextPage()}
                        >
                            {userMatches.map((match, idx) => (
                                <MatchHistoryCard
                                    key={idx}
                                    tournamentName={match.tournamentName || match.TournamentName || 'Match'}
                                    hubName={match.hubName || match.HubName || match.hub || match.Hub}
                                    userName={match.username || match.userName || match.Username || match.UserName || displayData.username}
                                    userAvatarUrl={match.userAvatarUrl || match.userAvatar || match.UserAvatarUrl || match.UserAvatar || user?.avatarUrl}
                                    opponentName={match.opponentName || match.OpponentName || 'Opponent'}
                                    opponentAvatarUrl={match.opponentAvatarUrl || match.opponentAvatar || match.OpponentAvatarUrl || match.OpponentAvatar}
                                    result={
                                        (match.userScore ?? match.UserScore) !== null &&
                                        (match.userScore ?? match.UserScore) !== undefined &&
                                        (match.opponentScore ?? match.OpponentScore) !== null &&
                                        (match.opponentScore ?? match.OpponentScore) !== undefined &&
                                        (match.userScore ?? match.UserScore) === (match.opponentScore ?? match.OpponentScore)
                                            ? 'draw'
                                            : match.isWin === true || match.IsWin === true
                                                ? 'win'
                                                : match.isWin === false || match.IsWin === false
                                                    ? 'loss'
                                                    : 'draw'
                                    }
                                    userScore={match.userScore ?? match.UserScore ?? undefined}
                                    opponentScore={match.opponentScore ?? match.OpponentScore ?? undefined}
                                    date={formatDateSafe(match.scheduledTime || match.ScheduledTime, 'N/A')}
                                />
                            ))}
                        </TabList>
                    )}
                </div>
            </div>
        </div>
    );
}

function StatBar({
    label,
    value,
    total,
    dotClass,
    textClass,
    barClass,
}: {
    label: string;
    value: number;
    total: number;
    dotClass: string;
    textClass: string;
    barClass: string;
}) {
    return (
        <div>
            <div className="flex flex-row items-center justify-between mb-1">
                <span className="flex flex-row items-center gap-1.5">
                    <span className={cn('w-2 h-2 rounded-full', dotClass)} />
                    <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">{label}</span>
                </span>
                <span className={cn('text-sm font-black', textClass)}>{value}</span>
            </div>
            <div className="bg-white/[0.04] rounded-full overflow-hidden h-1.5">
                <div
                    className={cn('h-full rounded-full transition-[width] duration-300', barClass)}
                    style={{ width: total > 0 ? `${(value / total) * 100}%` : '0%' }}
                />
            </div>
        </div>
    );
}

/** Shared list frame for the Tournaments / Matches tabs: loading, empty, grid, paging sentinel. */
function TabList({
    isPending,
    isPaused,
    isEmpty,
    emptyIcon,
    emptyText,
    isFetchingNextPage,
    hasNextPage,
    onLoadMore,
    children,
}: {
    isPending: boolean;
    /** react-query wants to fetch but has no network; it resumes on its own once online. */
    isPaused: boolean;
    isEmpty: boolean;
    emptyIcon: ReactNode;
    emptyText: string;
    isFetchingNextPage: boolean;
    hasNextPage: boolean;
    onLoadMore: () => void;
    children: ReactNode;
}) {
    const sentinelRef = useInfiniteScroll(onLoadMore, hasNextPage && !isFetchingNextPage);

    // Checked before isPending: a paused query is also "pending", and rendering a spinner
    // for it means spinning until the connection returns.
    if (isPaused && isEmpty) {
        return (
            <div className="bg-card rounded-[24px] p-10 border border-white/5 flex flex-col items-center">
                <WifiOff size={40} className="text-warning" />
                <p className="text-amber-400 mt-4 text-center text-sm font-semibold">You appear to be offline</p>
                <p className="text-slate-600 mt-1 text-center text-xs">This will load as soon as the connection is back.</p>
            </div>
        );
    }

    if (isPending) {
        return (
            <div className="py-16 flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-primary" />
            </div>
        );
    }

    if (isEmpty) {
        return (
            <div className="bg-card rounded-[24px] p-10 border border-white/5 flex flex-col items-center">
                <span className="text-[#1E293B]">{emptyIcon}</span>
                <p className="text-slate-600 mt-4 text-center text-sm">{emptyText}</p>
            </div>
        );
    }

    return (
        <>
            <div className="grid gap-3 xl:grid-cols-2">{children}</div>
            <div ref={sentinelRef} aria-hidden />
            {isFetchingNextPage && (
                <div className="mt-4 py-4 flex items-center justify-center">
                    <Loader2 size={20} className="animate-spin text-primary" />
                </div>
            )}
        </>
    );
}
