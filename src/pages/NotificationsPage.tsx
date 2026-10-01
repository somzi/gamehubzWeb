import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck, ExternalLink, Loader2, RefreshCw, Zap } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import { Button } from '../components/ui/Button';
import { ConfirmationModal } from '../components/modals/ConfirmationModal';
import { StatusModal } from '../components/modals/StatusModal';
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
    return <div className="pb-10">
        <PageHeader title={t('title')} showBack backTo="/home" rightElement={<div className="flex gap-2">
            <button type="button" aria-label={tw('refresh')} onClick={refresh} className="p-2 rounded-xl hover:bg-white/5 text-slate-400"><RefreshCw size={19} className={query.isRefetching ? 'animate-spin' : ''} /></button>
            {unread > 0 && <button type="button" aria-label={t('markAllRead')} onClick={() => setConfirm(true)} className="p-2 rounded-xl hover:bg-white/5 text-primary"><CheckCheck size={20} /></button>}
        </div>} />
        <div className="px-4 max-w-3xl mx-auto">
            <PremiumTabs activeTab={filter} onTabChange={value => setFilter(value as NotificationFilter)} tabs={[
                { value: 'all', label: t('tabs.all') },
                { value: 'action', label: t('tabs.action'), icon: <Zap size={14} />, badge: summary.unreadActions || undefined, badgeTone: 'alert' },
                { value: 'update', label: t('tabs.update'), badge: summary.unreadUpdates || undefined },
            ]} />
            {query.fetchStatus === 'paused' || query.isError ? <div className="text-center py-16"><p className="text-white font-bold">{t('error.title')}</p><p className="text-slate-500 mt-2">{t('error.hint')}</p><Button className="mt-4" onClick={() => query.refetch()}>{tc('retry')}</Button></div>
                : query.isPending ? <div role="status" aria-label={tc('loading')} className="py-12 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>
                : sections.length === 0 ? <div className="py-16 text-center"><Bell className="mx-auto mb-4 text-slate-500" /><p className="text-white font-bold">{t(`empty.${filter}Title`)}</p><p className="text-slate-500 mt-2">{t(`empty.${filter}Hint`)}</p></div>
                : sections.map(section => <section key={section.title} className="mt-5">
                    <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-2">{section.title}</h2>
                    <div className="space-y-2">{section.items.map(item => <button type="button" key={item.id} onClick={() => open(item)} className={`w-full text-left rounded-2xl border p-4 flex gap-3 hover:bg-white/5 ${item.readOn ? 'border-white/5 bg-white/[0.02]' : 'border-primary/20 bg-primary/5'}`}>
                        <span className="text-primary mt-1">{item.category === NotificationCategory.Action ? <Zap size={18} /> : <Bell size={18} />}</span>
                        <span className="min-w-0 flex-1"><span className="flex justify-between gap-3"><span className="font-bold text-white break-words">{item.title}</span><time dateTime={item.createdOn} className="text-xs text-slate-500 shrink-0">{parseUtcDate(item.createdOn).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })}</time></span><span className="block text-sm text-slate-400 mt-1 whitespace-pre-wrap break-words">{item.body}</span></span>
                        {externalLinkFromNotification(item.data) && <ExternalLink size={14} className="text-slate-500 shrink-0" />}
                        {!item.readOn && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-2" aria-label={t('a11y.unread')} />}
                    </button>)}</div>
                </section>)}
            {query.hasNextPage && <Button className="mt-5 w-full" variant="ghost" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchNextPageError ? tc('retry') : tw('loadMore')}</Button>}
            {sections.length > 0 && !query.hasNextPage && <p className="text-xs text-slate-600 text-center mt-6">{t('footer', { days: query.data?.pages[0]?.retentionDays ?? 60 })}</p>}
        </div>
        <ConfirmationModal visible={confirm} onClose={() => setConfirm(false)} onConfirm={() => { setConfirm(false); markAllRead(filter); }} title={t('confirmMarkAll.title')} message={filter === 'all' ? t('confirmMarkAll.all', { count: unread }) : t('confirmMarkAll.tab', { count: unread, tab: t(`tabs.${filter}`) })} confirmText={t('confirmMarkAll.confirm')} stacked />
        <StatusModal visible={nothingToOpen} onClose={() => setNothingToOpen(false)} title={t('title')} message={t('nothingToOpen')} type="info" />
    </div>;
}
