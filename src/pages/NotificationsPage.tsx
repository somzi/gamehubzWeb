import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck, ExternalLink, Inbox, Loader2, RefreshCw, Zap } from 'lucide-react';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import { Button } from '../components/ui/Button';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { StatusModal } from '../components/modals/StatusModal';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { useNotifications } from '../context/NotificationsContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { fetchNotificationPage, NOTIFICATIONS_KEY } from '../lib/notificationsApi';
import { externalLinkFromNotification, notificationDestination } from '../lib/notificationRouting';
import { dateLocale } from '../i18n';
import { parseUtcDate } from '../lib/utils';
import { NotificationCategory, type NotificationFilter, type NotificationItem, type NotificationPage } from '../types/notifications';

export default function NotificationsPage() {
    const { t } = useTranslation('notifications');
    const { t: tc } = useTranslation('common');
    const { t: tw } = useTranslation('web');
    useDocumentTitle(t('title'));
    const navigate = useNavigate();
    const client = useQueryClient();
    const { summary, markSeen, markRead, markAllRead } = useNotifications();
    const [filter, setFilter] = useState<NotificationFilter>('all');
    const [confirm, setConfirm] = useState(false);
    const [nothingToOpen, setNothingToOpen] = useState(false);
    const query = useInfiniteQuery({
        queryKey: [...NOTIFICATIONS_KEY, filter],
        queryFn: ({ pageParam }) => fetchNotificationPage(filter, pageParam),
        initialPageParam: null as string | null,
        getNextPageParam: (page: NotificationPage) => page.nextCursor ?? undefined,
        staleTime: 15_000,
    });
    useEffect(() => { if (summary.unseen > 0) markSeen(); }, [summary.unseen, markSeen]);
    const sections = useMemo(() => {
        const seen = new Set<string>();
        const groups = new Map<string, { title: string; items: NotificationItem[] }>();
        const now = new Date();
        const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        for (const item of query.data?.pages.flatMap(page => page.items) ?? []) {
            if (seen.has(item.id)) continue;
            seen.add(item.id);
            const date = parseUtcDate(item.createdOn);
            const key = date.toDateString();
            const title = key === now.toDateString() ? t('sections.today') : key === yesterday.toDateString() ? t('sections.yesterday') : date.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
            if (!groups.has(key)) groups.set(key, { title, items: [] });
            groups.get(key)!.items.push(item);
        }
        return [...groups.values()];
    }, [query.data, t]);
    const unread = filter === 'all' ? summary.unread : filter === 'action' ? summary.unreadActions : summary.unreadUpdates;
    const open = (item: NotificationItem) => {
        if (!item.readOn) markRead(item.id);
        const external = externalLinkFromNotification(item.data);
        if (external) { window.open(external, '_blank', 'noopener,noreferrer'); return; }
        const destination = notificationDestination(item.data);
        if (destination) navigate(destination);
        else setNothingToOpen(true);
    };
    const refresh = () => {
        client.setQueryData<InfiniteData<NotificationPage, string | null>>([...NOTIFICATIONS_KEY, filter], current => current ? { pages: current.pages.slice(0, 1), pageParams: current.pageParams.slice(0, 1) } : current);
        void query.refetch();
    };
    const filters: { value: NotificationFilter; label: string; count: number; Icon: typeof Bell; alert?: boolean }[] = [
        { value: 'all', label: t('tabs.all'), count: summary.unread, Icon: Inbox },
        { value: 'action', label: t('tabs.action'), count: summary.unreadActions, Icon: Zap, alert: true },
        { value: 'update', label: t('tabs.update'), count: summary.unreadUpdates, Icon: Bell },
    ];

    // Desktop inbox: filters in a rail on the left, one dense line per notification on the right
    // (title, message, time), grouped under sticky day headers. Below lg the rail folds into tabs
    // and each row wraps its message under the title.
    return <div className="web-page">
        <div className="web-page-heading">
            <div className="min-w-0">
                <h1 className="web-page-title">{t('title')}</h1>
            </div>
            <div className="flex items-center gap-2">
                <button type="button" aria-label={tw('refresh')} title={tw('refresh')} onClick={refresh} className="web-icon-button"><RefreshCw size={16} className={query.isRefetching ? 'animate-spin' : ''} /></button>
                {unread > 0 && <button type="button" onClick={() => setConfirm(true)} className="desktop-secondary-button"><CheckCheck size={16} className="text-primary" />{t('markAllRead')}</button>}
            </div>
        </div>

        <div className="mx-5 mb-6 border-b border-ink/10 sm:mx-8 lg:hidden">
            <PremiumTabs variant="underline" activeTab={filter} onTabChange={value => setFilter(value as NotificationFilter)} tabs={filters.map(f => ({ value: f.value, label: f.label, badge: f.count || undefined, badgeTone: f.alert ? 'alert' as const : 'default' as const }))} />
        </div>

        <div className="grid items-start gap-8 px-5 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)] xl:px-10">
            <nav aria-label={t('title')} className="hidden lg:sticky lg:top-24 lg:block">
                <ul className="space-y-0.5">{filters.map(({ value, label, count, Icon, alert }) => {
                    const active = filter === value;
                    return <li key={value}><button type="button" aria-pressed={active} onClick={() => setFilter(value)} className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors ${active ? 'bg-primary/[0.08] text-ink' : 'text-ink-3 hover:bg-card hover:text-ink'}`}>
                        <Icon size={16} className={active ? 'text-primary' : 'text-ink-4'} />
                        <span className="flex-1">{label}</span>
                        {count > 0 && <span className={`min-w-5 rounded-md px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums ${alert ? 'bg-red-600 text-white' : 'bg-ink/[0.07] text-ink-2'}`}>{count}</span>}
                    </button></li>;
                })}</ul>
                {sections.length > 0 && !query.hasNextPage && <p className="mt-6 px-3 text-xs leading-5 text-ink-5">{t('footer', { days: query.data?.pages[0]?.retentionDays ?? 60 })}</p>}
            </nav>

            <div className="min-w-0">
                {query.fetchStatus === 'paused' || query.isError ? <div className="web-panel px-6 py-14 text-center"><p className="font-semibold text-ink">{t('error.title')}</p><p className="mt-2 text-sm text-ink-4">{t('error.hint')}</p><Button className="mt-5" onClick={() => query.refetch()}>{tc('retry')}</Button></div>
                    : query.isPending ? <div role="status" aria-label={tc('loading')} className="py-12 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>
                    : sections.length === 0 ? <div className="web-panel px-6 py-16 text-center"><Bell size={26} className="mx-auto mb-3 text-ink-5" /><p className="font-semibold text-ink">{t(`empty.${filter}Title`)}</p><p className="mt-2 text-sm text-ink-4">{t(`empty.${filter}Hint`)}</p></div>
                    : <div className="web-panel overflow-clip">{sections.map(section => <section key={section.title}>
                        <h2 className="sticky top-16 z-[1] border-b border-ink/[0.07] bg-background-deep/90 px-5 py-2 text-xs font-semibold text-ink-3 backdrop-blur first-letter:uppercase">{section.title}</h2>
                        <ul className="divide-y divide-ink/[0.07]">{section.items.map(item => {
                            const isAction = item.category === NotificationCategory.Action;
                            const external = externalLinkFromNotification(item.data);
                            return <li key={item.id}><button type="button" onClick={() => open(item)} className={`group flex w-full items-start gap-3 px-5 py-3 text-left transition-colors hover:bg-card-elevated xl:items-center ${item.readOn ? '' : 'bg-primary/[0.03]'}`}>
                                <span className="mt-1.5 flex w-2 shrink-0 justify-center xl:mt-0">{!item.readOn && <span className="h-2 w-2 rounded-full bg-primary" aria-label={t('a11y.unread')} />}</span>
                                {/* The server attaches the hub's avatar to every row that names a hub or a
                                    tournament — match rows included — so the kind moves to a dot on its corner. */}
                                {item.hubAvatarUrl ? (
                                    <span className="relative -my-1 shrink-0">
                                        <PlayerAvatar src={item.hubAvatarUrl} name="" size="sm" className="rounded-lg" />
                                        <span className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-card ${item.readOn ? 'bg-ink-5 text-card' : isAction ? 'bg-warning text-white' : 'bg-primary text-primary-foreground'}`}>
                                            {isAction ? <Zap size={8} /> : <Bell size={8} />}
                                        </span>
                                    </span>
                                ) : (
                                    <span className={`flex w-8 shrink-0 justify-center pt-0.5 xl:pt-0 ${isAction ? 'text-warning' : 'text-ink-4'}`}>{isAction ? <Zap size={16} /> : <Bell size={16} />}</span>
                                )}
                                <span className="min-w-0 flex-1 xl:grid xl:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] xl:items-center xl:gap-5">
                                    <span className={`block truncate text-sm ${item.readOn ? 'font-medium text-ink-2' : 'font-semibold text-ink'}`}>{item.title}</span>
                                    {item.body && <span className="mt-0.5 block text-sm leading-6 text-ink-3 xl:mt-0 xl:truncate" title={item.body}>{item.body}</span>}
                                </span>
                                {external && <ExternalLink size={14} className="mt-1 shrink-0 text-ink-4 xl:mt-0" />}
                                <time dateTime={item.createdOn} className="mt-0.5 w-16 shrink-0 text-right text-xs tabular-nums text-ink-4 xl:mt-0">{parseUtcDate(item.createdOn).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })}</time>
                            </button></li>;
                        })}</ul>
                    </section>)}</div>}
                {query.hasNextPage && <Button className="mt-6 w-full" variant="outline" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchNextPageError ? tc('retry') : tw('loadMore')}</Button>}
                {sections.length > 0 && !query.hasNextPage && <p className="mt-6 text-xs text-ink-5 lg:hidden">{t('footer', { days: query.data?.pages[0]?.retentionDays ?? 60 })}</p>}
            </div>
        </div>
        <ConfirmationModal visible={confirm} onClose={() => setConfirm(false)} onConfirm={() => { setConfirm(false); markAllRead(filter); }} title={t('confirmMarkAll.title')} message={filter === 'all' ? t('confirmMarkAll.all', { count: unread }) : t('confirmMarkAll.tab', { count: unread, tab: t(`tabs.${filter}`) })} confirmText={t('confirmMarkAll.confirm')} stacked />
        <StatusModal visible={nothingToOpen} onClose={() => setNothingToOpen(false)} title={t('title')} message={t('nothingToOpen')} type="info" />
    </div>;
}
