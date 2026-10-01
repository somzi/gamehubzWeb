import { JoinByCodeModal } from '../components/modals/JoinByCodeModal';
import { useCallback, useMemo, useState } from 'react';
import { keepPreviousData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Clock, Loader2, PlusCircle, Radio, RefreshCw, Trophy, WifiOff } from 'lucide-react';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { SearchInput } from '../components/ui/SearchInput';
import { EmptyState } from '../components/ui/EmptyState';
import { TournamentTable } from '../components/tournament/TournamentTable';
import { useAuth } from '../context/AuthContext';
import { useBadges } from '../context/BadgesContext';
import { ENDPOINTS, authenticatedFetch } from '../lib/api';
import { COLORS } from '../lib/theme';
import { cn, formatDateSafe, formatLocalDateTime, getCurrencySymbol } from '../lib/utils';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { getTournamentRegionName, getTournamentStatus } from '../types/tournament';
import type { TournamentListItem } from '../types/tournament';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const PAGE_SIZE = 10;
const EMPTY_TOURNAMENTS: TournamentListItem[] = [];

interface TournamentsPageData {
    items: TournamentListItem[];
    nextPage: number | undefined;
}

const TAB_TO_STATUS: Record<string, number> = {
    'open': 0,
    'upcoming': 1,
    'live': 2,
    'completed': 3,
};

/** Every field the backend has ever sent this in, camelCase and PascalCase both. */
const tournamentId = (t: TournamentListItem) => t.Id || t.id || t.tournamentId || '';

/** Web port of gamehubz-mobile/src/screens/TournamentsScreen.tsx. */
export default function TournamentsPage() {
    const { t } = useTranslation('tournament');
    const { t: tCommon } = useTranslation('common');
    const { t: tw } = useTranslation('web');
    useDocumentTitle(tCommon('nav.tournaments'));
    const { user } = useAuth();
    const { tournamentApprovals } = useBadges();
    const queryClient = useQueryClient();

    const [showJoinCode, setShowJoinCode] = useState(false);
    const [activeTab, setActiveTab] = useState('live');
    // Not on mobile: GET_USER_TOURNAMENTS_V2 takes no search parameter, so this narrows the
    // pages already loaded rather than re-querying. Kept debounce-free for that reason.
    const [searchQuery, setSearchQuery] = useState('');

    // useInfiniteQuery: pages are keyed by (activeTab, userId) so switching tabs
    // isolates a separate cache entry — the previous tab's page cursor never
    // leaks into the new one.
    const tournamentsQuery = useInfiniteQuery<TournamentsPageData>({
        queryKey: ['tournaments', activeTab, user?.id],
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const status = TAB_TO_STATUS[activeTab] ?? 2;
            // v2: same payload as v1 plus tournaments waiting for a scheduled registration opening
            // in the "open" tab (status 0 + registrationOpensAt), rendered as "Opens …".
            const url = ENDPOINTS.GET_USER_TOURNAMENTS_V2(user!.id, status, page, PAGE_SIZE);
            const response = await authenticatedFetch(url);
            if (!response.ok) {
                const text = await response.text().catch(() => 'No body');
                throw new Error(t('list.fetchFailed', { status: response.status, text }));
            }
            const data = await response.json();
            // Backend response has been through several revisions — this accepts each
            // shape rather than requiring the client to be updated in lockstep.
            const resultData = data.result || data;
            const items: TournamentListItem[] = resultData.Tournaments ||
                resultData.tournaments ||
                resultData.items ||
                (Array.isArray(resultData) ? resultData : []);
            return {
                items,
                nextPage: items.length === PAGE_SIZE ? page + 1 : undefined,
            };
        },
        getNextPageParam: lastPage => lastPage.nextPage,
        enabled: !!user?.id,
        staleTime: 30_000,
        refetchOnMount: true,
        // Keep showing the previous list while a new key (tab flip) is fetching,
        // instead of blanking to the full-screen "Loading tournaments..." view.
        placeholderData: keepPreviousData,
        // The mobile screen leans on useRefetchOnFocusIfStale because the bottom tabs keep it
        // mounted; on the web react-query's default refetchOnWindowFocus combined with the
        // 30s staleTime above gives the same "refetch on return only if stale" behaviour.
    });

    const tournaments = useMemo(
        () => tournamentsQuery.data?.pages.flatMap(p => p.items) ?? EMPTY_TOURNAMENTS,
        [tournamentsQuery.data],
    );

    const visibleTournaments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return tournaments;
        return tournaments.filter(t => {
            const name = (t.Name || t.name || '').toLowerCase();
            const hub = (t.HubName || t.hubName || '').toLowerCase();
            return name.includes(q) || hub.includes(q);
        });
    }, [tournaments, searchQuery]);

    const onRefresh = useCallback(() => {
        queryClient.invalidateQueries({ queryKey: ['tournaments'] });
    }, [queryClient]);

    const loadMore = useCallback(() => {
        tournamentsQuery.fetchNextPage();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tournamentsQuery.fetchNextPage]);

    const sentinelRef = useInfiniteScroll(
        loadMore,
        !!tournamentsQuery.hasNextPage && !tournamentsQuery.isFetchingNextPage,
    );

    // 'paused' means react-query wants to fetch but has no network; it resumes on its own.
    const isOffline = tournamentsQuery.fetchStatus === 'paused' && tournaments.length === 0;

    const tabs: PremiumTabItem[] = [
        { label: t('list.tabLive'), value: 'live', icon: <Radio size={12} /> },
        { label: t('list.tabUpcoming'), value: 'upcoming', icon: <Clock size={12} /> },
        { label: t('list.tabOpen'), value: 'open', icon: <PlusCircle size={12} /> },
        { label: t('list.tabCompleted'), value: 'completed', icon: <CheckCircle2 size={12} /> },
    ];

    return (
        <div className="web-page">
            <JoinByCodeModal visible={showJoinCode} onClose={() => setShowJoinCode(false)} />
            {/* Premium header */}
            <div className="web-page-heading">
                <div className="flex w-full flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="web-page-title">{tCommon('nav.tournaments')}</h1>
                        <p className="web-page-description">{t('list.competeConquer')}</p>
                    </div>
                    <div className="flex flex-row items-center gap-2 shrink-0">
                        <button type="button" onClick={() => setShowJoinCode(true)} className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-bright">{t('joinCode.button')}</button>
                        {/* Pull-to-refresh has no web equivalent — an explicit button takes its place. */}
                        <button
                            type="button"
                            onClick={onRefresh}
                            aria-label={tw('refresh')}
                            className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.04] border border-white/[0.06] text-slate-400 hover:text-foreground transition-colors"
                        >
                            <RefreshCw size={14} className={cn(tournamentsQuery.isRefetching && 'animate-spin')} />
                        </button>
                        <span className="hidden">
                            <Trophy size={18} className="text-indigo-400" />
                        </span>
                    </div>
                </div>
            </div>

            <div className="mx-5 mb-7 flex flex-col justify-between gap-4 border-b border-white/10 sm:mx-8 xl:flex-row xl:items-end">
                <PremiumTabs variant="underline" tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
                <SearchInput value={searchQuery} onChange={setSearchQuery} placeholder={tw('searchTournaments')} className="mb-3 w-full xl:w-72" />
            </div>

            <div className="px-5 sm:px-8">
                {/* react-query's default networkMode parks a query in fetchStatus 'paused' — not
                    'error' — when it can't reach the network at all, and resumes it once the
                    connection is back. Without this branch that state renders as a spinner that
                    never resolves, so say what's actually happening instead. */}
                {isOffline ? (
                    <div className="flex flex-col items-center justify-center py-24 px-6">
                        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mb-4">
                            <WifiOff size={28} className="text-warning" />
                        </div>
                        <p className="text-sm text-amber-400 text-center font-semibold mb-1">{tw('offline.title')}</p>
                        <p className="text-xs text-slate-600 text-center">{tw('offline.tournamentsHint')}</p>
                    </div>
                ) : tournamentsQuery.isPending && tournaments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24">
                        <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center mb-4">
                            <Loader2 size={20} className="animate-spin text-indigo-400" />
                        </div>
                        <p className="text-sm font-semibold text-slate-500 tracking-wide">{t('list.loading')}</p>
                    </div>
                ) : tournamentsQuery.isError && tournaments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 px-6">
                        <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center mb-4">
                            <AlertCircle size={28} className="text-destructive" />
                        </div>
                        <p className="text-sm text-red-400 text-center font-semibold mb-1">{t('list.somethingWentWrong')}</p>
                        <p className="text-xs text-slate-600 text-center mb-5">
                            {(tournamentsQuery.error as Error)?.message ?? tCommon('unexpectedError')}
                        </p>
                        <button
                            type="button"
                            onClick={() => tournamentsQuery.refetch()}
                            className="px-5 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                        >
                            <span className="text-xs font-bold text-indigo-400 tracking-wide">{t('list.tryAgain')}</span>
                        </button>
                    </div>
                ) : (
                    <>
                        {visibleTournaments.length === 0 ? (
                            <EmptyState
                                variant="plain"
                                icon={<Trophy size={26} />}
                                color={COLORS.info}
                                title={t('list.noneFound')}
                                description={searchQuery.trim() ? tw('tryDifferentSearch') : t('list.noneFoundHint')}
                            />
                        ) : (
                            <TournamentTable rows={visibleTournaments.map(tournament => {
                                const id = tournamentId(tournament);
                                const opensAt = tournament.RegistrationOpensAt || tournament.registrationOpensAt || null;
                                const status = getTournamentStatus(tournament.Status ?? tournament.status, opensAt);
                                return {
                                    id,
                                    name: tournament.Name || tournament.name || '',
                                    description: tournament.Description || tournament.description,
                                    status,
                                    date: status === 'scheduled' ? formatLocalDateTime(opensAt) : formatDateSafe(tournament.StartDate || tournament.startDate),
                                    region: getTournamentRegionName(tournament.Region ?? tournament.region),
                                    prizePool: `${getCurrencySymbol(tournament.PrizeCurrency ?? tournament.prizeCurrency)}${tournament.Prize ?? tournament.prize}`,
                                    hubName: tournament.HubName || tournament.hubName,
                                    hubAvatarUrl: tournament.HubAvatarUrl || tournament.hubAvatarUrl,
                                    isPrivate: !!(tournament.isPrivate ?? tournament.IsPrivate),
                                    badgeCount: tournamentApprovals(id)?.total ?? 0,
                                };
                            })} />
                        )}

                        {/* Stays mounted even when the client-side filter empties the grid, so the
                            next page keeps loading and can bring in a row that does match. */}
                        <div ref={sentinelRef} aria-hidden />

                        {tournamentsQuery.isFetchingNextPage && (
                            <div className="py-6 flex items-center justify-center">
                                <Loader2 size={20} className="animate-spin text-indigo-400" />
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
