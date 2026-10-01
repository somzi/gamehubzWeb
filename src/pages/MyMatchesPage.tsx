import { dateLocale } from '../i18n';
import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CalendarDays, Clock, Gamepad2, LayoutGrid, Loader2, RefreshCw, WifiOff } from 'lucide-react';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { HomeMatchTable } from '../components/home/HomeMatchTable';
import { MatchDetailsModal } from '../components/modals/MatchDetailsModal';
import type { MatchStatus } from '../components/modals/MatchDetailsModal';
import { useAuth } from '../context/AuthContext';
import { useHomeMatches } from '../hooks/useHomeMatches';
import { getErrorMessage } from '../lib/api';
import { cn, parseUtcDate } from '../lib/utils';
import type { MatchOverviewDto } from '../types/dashboard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type MatchesTab = 'all' | 'pending' | 'scheduled';

const EMPTY_MATCHES: MatchOverviewDto[] = [];

/** Card/modal state for a row, from the same two fields the mobile screen reads. */
function matchStatus(match: MatchOverviewDto): MatchStatus {
    if (!match.scheduledTime) return 'pending_availability';
    return match.status === 3 ? 'completed' : 'scheduled';
}

/**
 * Web port of gamehubz-mobile/src/screens/MyMatchesScreen.tsx — the full list behind the Home
 * page's "See all", tabbed All / Pending / Scheduled.
 *
 * Deviations from mobile, all deliberate:
 *  - Rows are the same desktop table Home uses, split into waiting-for-a-time and scheduled.
 *  - The list comes from `useHomeMatches`, the same query HomePage uses, so arriving here from
 *    Home paints instantly off the shared cache instead of refetching.
 *  - `RefreshControl` becomes an explicit refresh button in the header, per the porting rules.
 *  - A card opens `MatchDetailsModal` (the one implementation the whole web app shares) rather
 *    than mobile's inline copy inside MatchScheduleCard.
 *  - The mobile filter has a dead `activeTab === 'completed'` branch — that tab does not exist in
 *    its own `tabs` array — so it is not ported.
 */
export default function MyMatchesPage() {
    const { t } = useTranslation('match');
    const { t: tCommon } = useTranslation('common');
    const { t: tw } = useTranslation('web');
    useDocumentTitle(t('myMatches.title'));
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState<MatchesTab>('all');
    const [selectedMatch, setSelectedMatch] = useState<{ match: MatchOverviewDto; status: MatchStatus } | null>(null);

    const matchesQuery = useHomeMatches(user?.id);
    const matches = matchesQuery.data ?? EMPTY_MATCHES;

    const filteredMatches = useMemo(() => matches.filter(m => {
        if (activeTab === 'pending') return !m.scheduledTime;
        if (activeTab === 'scheduled') return !!m.scheduledTime && m.status !== 3;
        return true;
    }), [matches, activeTab]);

    const pendingCount = useMemo(() => matches.filter(m => !m.scheduledTime).length, [matches]);

    const onRefresh = useCallback(() => {
        queryClient.invalidateQueries({ queryKey: ['home-matches'] });
    }, [queryClient]);

    const openMatch = useCallback((match: MatchOverviewDto, status: MatchStatus) => {
        if (!(match.id || match.matchId)) return;
        setSelectedMatch({ match, status });
    }, []);

    const tabs: PremiumTabItem[] = [
        { value: 'all', label: t('myMatches.tabAll'), icon: <LayoutGrid size={12} /> },
        { value: 'pending', label: t('myMatches.tabPending'), icon: <Clock size={12} />, badge: pendingCount || undefined },
        { value: 'scheduled', label: t('myMatches.tabScheduled'), icon: <CalendarDays size={12} /> },
    ];

    // react-query parks a query in fetchStatus 'paused' — not 'error' — when it can't reach the
    // network at all. Checked before isPending, or this renders a spinner that never resolves.
    const isOffline = matchesQuery.fetchStatus === 'paused' && matches.length === 0;

    const pendingRows = filteredMatches.filter(m => !m.scheduledTime);
    const scheduledRows = filteredMatches.filter(m => !!m.scheduledTime);
    const openRow = (match: MatchOverviewDto) => openMatch(match, matchStatus(match));

    return (
        <div className="web-page">
            <div className="web-page-heading">
                <div className="min-w-0">
                    <h1 className="web-page-title">{t('myMatches.title')}</h1>
                    <p className="web-page-description">{tw('redesign.matchesHint')}</p>
                </div>
                <button type="button" onClick={onRefresh} aria-label={tw('refresh')} title={tw('refresh')} className="web-icon-button">
                    <RefreshCw size={16} className={cn(matchesQuery.isFetching && 'animate-spin')} />
                </button>
            </div>

            <div className="mx-5 mb-8 border-b border-ink/10 sm:mx-8 xl:mx-10">
                <PremiumTabs
                    variant="underline"
                    tabs={tabs}
                    activeTab={activeTab}
                    onTabChange={value => setActiveTab(value as MatchesTab)}
                />
            </div>

            <div className="px-5 sm:px-8 xl:px-10">
                {isOffline ? (
                    <div className="web-panel flex flex-col items-center justify-center px-6 py-16">
                        <WifiOff size={28} className="mb-3 text-warning" />
                        <p className="mb-1 text-center text-sm font-semibold text-ink">{tw('offline.title')}</p>
                        <p className="text-center text-sm text-ink-4">{tw('offline.matchesHint')}</p>
                    </div>
                ) : matchesQuery.isPending ? (
                    <div className="flex items-center justify-center gap-3 py-24 text-sm text-ink-3">
                        <Loader2 size={20} className="animate-spin text-primary" />{tw('loadingMatches')}
                    </div>
                ) : matchesQuery.isError && matches.length === 0 ? (
                    <div className="web-panel flex flex-col items-center justify-center px-6 py-16">
                        <AlertCircle size={28} className="text-destructive" />
                        <p className="mt-3 text-center text-sm font-medium text-ink">{getErrorMessage(matchesQuery.error)}</p>
                        <Button onClick={() => matchesQuery.refetch()} className="mt-5">{tCommon('retry')}</Button>
                    </div>
                ) : filteredMatches.length === 0 ? (
                    <EmptyState
                        icon={<Gamepad2 size={26} />}
                        title={t('myMatches.noneFound')}
                        description={t('myMatches.noneFoundHint')}
                    />
                ) : (
                    <div className="space-y-10">
                        {pendingRows.length > 0 && (
                            <section>
                                {activeTab === 'all' && <h2 className="desktop-section-title mb-4 flex items-center gap-2.5">{t('myMatches.tabPending')}<span className="rounded-md bg-ink/[0.06] px-1.5 py-0.5 text-xs font-semibold tabular-nums text-ink-3">{pendingRows.length}</span></h2>}
                                <HomeMatchTable matches={pendingRows} pending onOpen={openRow} />
                            </section>
                        )}
                        {scheduledRows.length > 0 && (
                            <section>
                                {activeTab === 'all' && <h2 className="desktop-section-title mb-4 flex items-center gap-2.5">{t('myMatches.tabScheduled')}<span className="rounded-md bg-ink/[0.06] px-1.5 py-0.5 text-xs font-semibold tabular-nums text-ink-3">{scheduledRows.length}</span></h2>}
                                <HomeMatchTable matches={scheduledRows} onOpen={openRow} />
                            </section>
                        )}
                    </div>
                )}
            </div>

            {selectedMatch && (
                <MatchDetailsModal
                    visible
                    onClose={() => setSelectedMatch(null)}
                    matchId={selectedMatch.match.id || selectedMatch.match.matchId || ''}
                    tournamentId={selectedMatch.match.tournamentId || ''}
                    tournamentName={selectedMatch.match.tournamentName}
                    roundName={selectedMatch.match.hubName}
                    opponentName={selectedMatch.match.opponentName}
                    status={selectedMatch.status}
                    deadline={selectedMatch.match.roundDeadline ?? undefined}
                    scheduledTime={
                        selectedMatch.match.scheduledTime
                            ? parseUtcDate(selectedMatch.match.scheduledTime).toLocaleString(dateLocale(), {
                                day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                            })
                            : undefined
                    }
                    isRoundLocked={selectedMatch.match.isRoundLocked}
                    onMatchUpdate={onRefresh}
                />
            )}
        </div>
    );
}
