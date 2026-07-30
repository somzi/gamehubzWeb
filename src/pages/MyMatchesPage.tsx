import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CalendarDays, Clock, Gamepad2, LayoutGrid, Loader2, RefreshCw, WifiOff } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { MatchScheduleCard } from '../components/match/MatchScheduleCard';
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
 *  - The list comes from `useHomeMatches`, the same query HomePage uses, so arriving here from
 *    Home paints instantly off the shared cache instead of refetching.
 *  - `RefreshControl` becomes an explicit refresh button in the header, per the porting rules.
 *  - A card opens `MatchDetailsModal` (the one implementation the whole web app shares) rather
 *    than mobile's inline copy inside MatchScheduleCard.
 *  - The mobile filter has a dead `activeTab === 'completed'` branch — that tab does not exist in
 *    its own `tabs` array — so it is not ported.
 */
export default function MyMatchesPage() {
    useDocumentTitle('My Matches');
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
        { value: 'all', label: 'All', icon: <LayoutGrid size={12} /> },
        { value: 'pending', label: 'Pending', icon: <Clock size={12} />, badge: pendingCount || undefined },
        { value: 'scheduled', label: 'Scheduled', icon: <CalendarDays size={12} /> },
    ];

    // react-query parks a query in fetchStatus 'paused' — not 'error' — when it can't reach the
    // network at all. Checked before isPending, or this renders a spinner that never resolves.
    const isOffline = matchesQuery.fetchStatus === 'paused' && matches.length === 0;

    return (
        <div className="pb-8">
            <PageHeader
                title="My Matches"
                showBack
                backTo="/home"
                rightElement={
                    <button
                        type="button"
                        onClick={onRefresh}
                        aria-label="Refresh"
                        className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white/5 border border-white/10 text-slate-300 hover:text-foreground transition-colors"
                    >
                        <RefreshCw size={18} className={cn(matchesQuery.isFetching && 'animate-spin')} />
                    </button>
                }
            />

            <div className="px-4 pb-3">
                <PremiumTabs
                    tabs={tabs}
                    activeTab={activeTab}
                    onTabChange={value => setActiveTab(value as MatchesTab)}
                    className="lg:max-w-xl"
                />
            </div>

            <div className="px-4">
                {isOffline ? (
                    <div className="flex flex-col items-center justify-center py-24 px-6">
                        <div className="w-16 h-16 rounded-3xl bg-amber-500/10 flex items-center justify-center mb-4">
                            <WifiOff size={28} className="text-warning" />
                        </div>
                        <p className="text-sm text-amber-400 text-center font-semibold mb-1">You appear to be offline</p>
                        <p className="text-xs text-slate-600 text-center">Your matches will load as soon as the connection is back.</p>
                    </div>
                ) : matchesQuery.isPending ? (
                    <div className="flex flex-col items-center justify-center py-24">
                        <Loader2 size={32} className="animate-spin text-primary" />
                        <p className="text-muted-foreground mt-4">Loading matches...</p>
                    </div>
                ) : matchesQuery.isError && matches.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 px-6">
                        <AlertCircle size={48} className="text-destructive" />
                        <p className="text-destructive mt-4 text-center font-medium">{getErrorMessage(matchesQuery.error)}</p>
                        <Button onClick={() => matchesQuery.refetch()} className="mt-6">Retry</Button>
                    </div>
                ) : filteredMatches.length === 0 ? (
                    <EmptyState
                        icon={<Gamepad2 size={26} />}
                        title="No matches found"
                        description="Check back later or join a tournament"
                    />
                ) : (
                    <div className="grid gap-3 xl:grid-cols-2 2xl:grid-cols-3">
                        {filteredMatches.map(match => {
                            const status = matchStatus(match);
                            return (
                                <MatchScheduleCard
                                    key={match.id || match.matchId}
                                    matchId={match.id || match.matchId || ''}
                                    tournamentId={match.tournamentId || ''}
                                    tournamentName={match.tournamentName}
                                    roundName={match.hubName}
                                    opponentName={match.opponentName}
                                    opponentAvatarUrl={match.opponentAvatarUrl}
                                    status={status}
                                    scheduledTime={
                                        match.scheduledTime
                                            ? parseUtcDate(match.scheduledTime).toLocaleString(undefined, {
                                                day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                                            })
                                            : undefined
                                    }
                                    unreadMessages={match.unreadMessages}
                                    onClick={() => openMatch(match, status)}
                                />
                            );
                        })}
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
                            ? parseUtcDate(selectedMatch.match.scheduledTime).toLocaleString(undefined, {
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
