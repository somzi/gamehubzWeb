import { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Loader2, Trophy, Users } from 'lucide-react';
import { authenticatedFetch, ENDPOINTS } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { setSourceNotifications, sourceNotificationState } from '../../lib/notificationSettings';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { SearchInput } from '../ui/SearchInput';
import { Toggle } from '../ui/Toggle';
import { cn } from '../../lib/utils';
import type { NotificationSettings, NotificationSourceKind, NotificationSourcePage } from '../../types/social';

/**
 * Settings → Notifications: the caller's own hubs and tournaments, each with a switch. Live
 * tournaments come first (the server orders them). Muting a hub covers its tournaments, which then
 * show as muted with their switch locked. Web port of the source list in
 * gamehubz-mobile/src/screens/NotificationSettingsScreen.tsx.
 */
export function NotificationSourcesList({ settings, onSave, disabled }: {
    settings: NotificationSettings;
    onSave: (update: (current: NotificationSettings) => NotificationSettings) => void;
    disabled: boolean;
}) {
    const { t } = useTranslation('settings');
    const { user } = useAuth();
    const [kind, setKind] = useState<NotificationSourceKind>('hubs');
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
        return () => clearTimeout(timer);
    }, [search]);

    const sourcesQuery = useInfiniteQuery({
        queryKey: ['notification-sources', user?.id, kind, debouncedSearch],
        initialPageParam: 0,
        queryFn: async ({ pageParam, signal }): Promise<NotificationSourcePage> => {
            const response = await authenticatedFetch(ENDPOINTS.NOTIFICATION_SOURCES(kind, pageParam, debouncedSearch), { signal });
            if (!response.ok) throw new Error(`NOTIFICATION_SOURCES failed: ${response.status}`);
            return response.json();
        },
        getNextPageParam: lastPage => lastPage.nextPage ?? undefined,
        enabled: !!user?.id,
        staleTime: 30_000,
    });
    const sources = useMemo(() => {
        const unique = new Map(sourcesQuery.data?.pages.flatMap(page => page.items).map(item => [item.id, item]));
        return [...unique.values()];
    }, [sourcesQuery.data]);

    const retryRow = (retry: () => void) => (
        <div className="flex flex-col items-center px-4 py-6">
            <p className="mb-3 text-center text-sm text-ink-3">{t('notifications.loadFailed')}</p>
            <button type="button" onClick={retry} className="desktop-secondary-button">{t('notifications.retry')}</button>
        </div>
    );

    return (
        <div className="mt-10">
            <h3 className="text-lg font-medium text-ink">{t('notifications.sourcesTitle')}</h3>
            <p className="mt-2 max-w-xl text-sm leading-6 text-ink-3">{t('notifications.sourcesHint')}</p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
                <div role="tablist" className="inline-flex rounded-lg border border-ink/10 bg-card p-1">
                    {(['hubs', 'tournaments'] as const).map(tab => (
                        <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-selected={kind === tab}
                            onClick={() => setKind(tab)}
                            className={cn(
                                'inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors',
                                kind === tab ? 'bg-primary/10 text-primary' : 'text-ink-3 hover:text-ink',
                            )}
                        >
                            {tab === 'hubs' ? <Users size={15} /> : <Trophy size={15} />}
                            {t(`notifications.${tab}`)}
                        </button>
                    ))}
                </div>
                <SearchInput value={search} onChange={setSearch} placeholder={t(`notifications.search.${kind}`)} className="min-w-[220px] flex-1" />
            </div>

            <div className="mt-4 divide-y divide-ink/10 border-y border-ink/10">
                {sources.map(item => {
                    const { enabled, inheritedMute } = sourceNotificationState(settings, kind, item);
                    return (
                        <div key={item.id} className="flex items-center gap-4 py-4">
                            {/* Hubs show their avatar; a tournament shows its hub's (the hub's initials when it has none). */}
                            <PlayerAvatar src={item.avatarUrl ?? undefined} name={kind === 'tournaments' ? (item.hubName || item.name) : item.name} size="md" className="rounded-xl" />
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-medium text-ink">{item.name}</p>
                                {kind === 'tournaments' && (item.isLive || item.hubName) && (
                                    <div className="mt-1 flex items-center gap-1.5">
                                        {/* Why it sits at the top: it's being played, so it's the one sending alerts now. */}
                                        {item.isLive && (
                                            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-live/10 px-1.5 py-0.5 text-[10px] font-semibold text-live">
                                                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-live" />
                                                {t('bracket:card.live')}
                                            </span>
                                        )}
                                        {!!item.hubName && <span className="truncate text-xs text-ink-4">{item.hubName}</span>}
                                    </div>
                                )}
                                <p className="mt-1 text-xs text-ink-3">
                                    {t(inheritedMute ? 'notifications.mutedByHub' : enabled ? 'notifications.receiving' : 'notifications.muted')}
                                </p>
                            </div>
                            <Toggle
                                size="sm"
                                value={enabled}
                                label={t('notifications.sourceLabel', { name: item.name })}
                                disabled={disabled || inheritedMute}
                                onValueChange={value => onSave(current => setSourceNotifications(current, kind, item.id, value))}
                            />
                        </div>
                    );
                })}

                {sources.length === 0 && (
                    sourcesQuery.isPending ? <div className="flex justify-center py-8"><Loader2 size={20} className="animate-spin text-primary" /></div>
                        : sourcesQuery.isError ? retryRow(() => { void sourcesQuery.refetch(); })
                            : <p className="py-8 text-center text-sm text-ink-3">{debouncedSearch ? t('notifications.noResults') : t(`notifications.empty.${kind}`)}</p>
                )}
            </div>

            {sources.length > 0 && (
                sourcesQuery.isError ? retryRow(() => {
                    if (sourcesQuery.isFetchNextPageError) void sourcesQuery.fetchNextPage();
                    else void sourcesQuery.refetch();
                }) : sourcesQuery.hasNextPage ? (
                    <div className="flex justify-center py-4">
                        <button type="button" disabled={sourcesQuery.isFetching} onClick={() => { void sourcesQuery.fetchNextPage(); }} className="desktop-secondary-button">
                            {sourcesQuery.isFetchingNextPage ? <Loader2 size={16} className="animate-spin" /> : t('notifications.loadMore')}
                        </button>
                    </div>
                ) : null
            )}
        </div>
    );
}
