import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Globe2, Loader2, X } from 'lucide-react';
import { FeedCard } from '../cards/FeedCard';
import type { DashboardActivityDto } from '../../types/dashboard';
import { authenticatedFetch, ENDPOINTS } from '../../lib/api';
import { formatLocalDateTime } from '../../lib/utils';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';

interface HighlightsModalProps {
    visible: boolean;
    onClose: () => void;
}

const PAGE_SIZE = 10;

interface ActivityPage {
    items: DashboardActivityDto[];
    nextPage: number | undefined;
}

/**
 * Web port of gamehubz-mobile/src/components/modals/HighlightsModal.tsx. Same endpoint and
 * same page-of-10 cursor; the manual page state becomes useInfiniteQuery and FlatList's
 * onEndReached becomes an IntersectionObserver sentinel.
 */
export function HighlightsModal({ visible, onClose }: HighlightsModalProps) {
    const navigate = useNavigate();

    const query = useInfiniteQuery<ActivityPage>({
        queryKey: ['all-hub-activity'],
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const response = await authenticatedFetch(ENDPOINTS.GET_ALL_HUB_ACTIVITY(page));
            if (!response.ok) throw new Error('Failed to load highlights');
            const data = await response.json();
            const itemsList: any[] = data.items || data.Items || [];

            const items: DashboardActivityDto[] = itemsList.map(a => ({
                hubName: a.hubName || a.HubName,
                message: a.message || a.Message,
                tournamentId: a.tournamentId || a.TournamentId,
                tournamentName: a.tournamentName || a.TournamentName,
                timeAgo: a.timeAgo || a.TimeAgo,
                createdOn: a.createdOn || a.CreatedOn,
                type: a.type || a.Type,
                hubAvatar: a.hubAvatar || a.HubAvatar,
                hubAvatarUrl: a.hubAvatarUrl || a.HubAvatarUrl,
            }));

            return { items, nextPage: items.length === PAGE_SIZE ? page + 1 : undefined };
        },
        getNextPageParam: last => last.nextPage,
        enabled: visible,
    });

    const activities = query.data?.pages.flatMap(p => p.items) ?? [];

    const sentinelRef = useInfiniteScroll(
        () => query.fetchNextPage(),
        visible && !!query.hasNextPage && !query.isFetchingNextPage,
    );

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    if (!visible) return null;

    const openTournament = (tournamentId?: string) => {
        if (!tournamentId) return;
        onClose();
        navigate(`/tournament/${tournamentId}`);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 animate-fade-in" role="dialog" aria-modal="true" aria-label="All Highlights">
            <button type="button" aria-label="Close" className="absolute inset-0 cursor-default" onClick={onClose} />

            <div className="relative w-full sm:max-w-2xl h-[calc(100vh-5rem)] sm:h-[80vh] bg-background rounded-t-3xl sm:rounded-3xl border-t sm:border border-border/50 flex flex-col overflow-hidden animate-scale-in">
                {/* Header */}
                <div className="flex flex-row items-center justify-between p-6 border-b border-border/30">
                    <div className="flex flex-row items-center gap-3 min-w-0">
                        <span className="p-2 bg-primary/10 rounded-xl border border-primary/20 text-primary shrink-0">
                            <Globe2 size={24} />
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-xl font-bold text-foreground">All Highlights</h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                {activities.length} {activities.length === 1 ? 'activity' : 'activities'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="w-10 h-10 shrink-0 rounded-full bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto px-6 pt-4 pb-8">
                    {query.isPending ? (
                        <div className="flex-1 flex items-center justify-center py-20">
                            <Loader2 size={32} className="animate-spin text-primary" />
                        </div>
                    ) : activities.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <span className="bg-muted/10 p-6 rounded-full mb-4 text-[#71717A]">
                                <Globe2 size={48} />
                            </span>
                            <p className="text-foreground font-bold text-lg">No Highlights Yet</p>
                            <p className="text-muted-foreground text-sm mt-2 px-8">
                                Hub activities and tournament updates will appear here
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {activities.map((item, index) => (
                                <FeedCard
                                    key={`${item.createdOn || ''}-${item.hubName || ''}-${index}`}
                                    hubName={item.hubName}
                                    hubAvatar={item.hubAvatarUrl || item.hubAvatar}
                                    message={item.message}
                                    tournamentName={item.tournamentName}
                                    timestamp={formatLocalDateTime(item.createdOn)}
                                    onClick={item.tournamentId ? () => openTournament(item.tournamentId) : undefined}
                                />
                            ))}

                            <div ref={sentinelRef} aria-hidden />

                            {query.isFetchingNextPage && (
                                <div className="py-4 flex items-center justify-center">
                                    <Loader2 size={20} className="animate-spin text-primary" />
                                </div>
                            )}
                            {!query.hasNextPage && (
                                <p className="text-center text-muted-foreground py-4 text-xs font-medium">
                                    No more activities to load
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
