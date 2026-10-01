import { dateLocale } from '../i18n';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CheckCircle2, ChevronDown, ChevronRight, Gamepad2, Globe2, Loader2, RefreshCw, Trophy } from 'lucide-react';
import { HomeActivityFeed } from '../components/home/HomeActivityFeed';
import { HomeMatchTable } from '../components/home/HomeMatchTable';
import { MatchCheckInSummary } from '../components/match/MatchCheckInSummary';
import { HighlightsModal } from '../components/modals/HighlightsModal';
import { MatchDetailsModal } from '../components/modals/MatchDetailsModal';
import type { MatchStatus } from '../components/modals/MatchDetailsModal';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetch, ENDPOINTS } from '../lib/api';
import { useHomeMatches } from '../hooks/useHomeMatches';
import { useServerClockOffset } from '../hooks/useServerClockOffset';
import { homeOverview } from '../lib/homeOverview';
import type { DashboardActivityDto, MatchOverviewDto } from '../types/dashboard';
import { cn, formatLocalDateTime, parseUtcDate } from '../lib/utils';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

// Stable fallbacks used while a query is loading. Reusing the same array reference keeps
// the useMemo below from re-computing on every render before the first response arrives.
const EMPTY_MATCHES: MatchOverviewDto[] = [];
const EMPTY_ACTIVITIES: DashboardActivityDto[] = [];

type SectionKey = 'attention' | 'active' | 'highlights';

export default function HomePage() {
    const { t } = useTranslation('home');
    const { t: tCommon } = useTranslation('common');
    const { t: tw } = useTranslation('web');
    useDocumentTitle(tCommon('nav.home'));
    const navigate = useNavigate();
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [showHighlightsModal, setShowHighlightsModal] = useState(false);
    // The selected match and its scheduling state share the existing full match dialog.
    const [selectedMatch, setSelectedMatch] = useState<{ match: MatchOverviewDto; status: MatchStatus } | null>(null);
    const [collapsed, setCollapsed] = useState<Record<SectionKey, boolean>>({
        attention: false,
        active: false,
        highlights: false,
    });

    const toggleSection = (key: SectionKey) => {
        setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));
    };

    // Shared with MyMatchesPage — same query key, so opening either page reuses one cache entry.
    const homeMatchesQuery = useHomeMatches(user?.id);

    const hubActivitiesQuery = useQuery<DashboardActivityDto[]>({
        queryKey: ['hub-activities'],
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_HUB_ACTIVITY_HOME);
            if (!response.ok) throw new Error(`GET_HUB_ACTIVITY_HOME failed: ${response.status}`);
            const data: any[] = await response.json();
            return data.map(a => ({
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
        },
        staleTime: 30_000,
    });

    const allMatches = homeMatchesQuery.data ?? EMPTY_MATCHES;
    const hubActivities = hubActivitiesQuery.data ?? EMPTY_ACTIVITIES;

    const offset = useServerClockOffset();
    const [clock, setClock] = useState(() => Date.now());
    useEffect(() => {
        if (!allMatches.length) return;
        const timer = window.setInterval(() => setClock(Date.now()), 15_000);
        return () => window.clearInterval(timer);
    }, [allMatches.length]);
    const { attention: actionRequiredMatches, scheduled: sortedActiveMatches, next: nextMatch } = useMemo(
        () => homeOverview(allMatches, clock + offset), [allMatches, clock, offset],
    );

    const onRefresh = useCallback(() => {
        queryClient.invalidateQueries({ queryKey: ['home-matches'] });
        queryClient.invalidateQueries({ queryKey: ['hub-activities'] });
    }, [queryClient]);

    /**
     * Home rows and the next-match preview open the full dialog used by the bracket.
     *
     * The home feed carries no bracket context (hubOwnerId, stage, next-match links), so the modal
     * falls back to what /details/full reports — enough for a participant to set availability,
     * report a result, chat and stream, which is all this entry point is for.
     */
    const openMatch = useCallback((match: MatchOverviewDto, status: MatchStatus) => {
        const matchId = match.id || match.matchId;
        if (!matchId) return;
        setSelectedMatch({ match, status });
    }, []);

    const greeting = useMemo(() => {
        const h = new Date(clock).getHours();
        if (h < 5) return t('greetStillUp');
        if (h < 12) return t('greetMorning');
        if (h < 17) return t('greetAfternoon');
        return t('greetEvening');
    }, [t, clock]);

    const dateLabel = useMemo(() => {
        return new Date(clock).toLocaleDateString(dateLocale(), { weekday: 'long', month: 'long', day: 'numeric' });
        // i18n.language is read, not subscribed; `t` changes identity on a language switch.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [t, clock]);

    const subtitle = !homeMatchesQuery.data ? tw('homeWorkspace.intro')
        : actionRequiredMatches.length && sortedActiveMatches.length ? t('subtitleBoth', { count: actionRequiredMatches.length, scheduled: sortedActiveMatches.length })
        : actionRequiredMatches.length ? t('subtitleAttention', { count: actionRequiredMatches.length })
        : sortedActiveMatches.length ? tw('homeWorkspace.scheduledSummary', { count: sortedActiveMatches.length })
        : t('readyWhenYouAre');
    const openHomeMatch = (match: MatchOverviewDto) => openMatch(match, match.scheduledTime ? 'scheduled' : 'pending_availability');
    const matchesUnavailable = !homeMatchesQuery.data && (homeMatchesQuery.fetchStatus === 'paused' || homeMatchesQuery.isError || homeMatchesQuery.isPending);
    const activitiesUnavailable = !hubActivitiesQuery.data && (hubActivitiesQuery.fetchStatus === 'paused' || hubActivitiesQuery.isError || hubActivitiesQuery.isPending);

    return (
        <div className="desktop-content pb-12">
            <header className="flex flex-wrap items-center justify-between gap-6 border-b border-white/10 py-6">
                <div className="min-w-0"><p className="mb-2 text-xs text-slate-500">{dateLabel}</p><h1 className="break-words text-3xl font-semibold tracking-tight text-white sm:text-[34px]">{greeting}, {user?.username || user?.nickName || tCommon('player')}</h1><p className="web-page-description">{subtitle}</p></div>
                <div className="flex flex-wrap items-center gap-3"><Link to="/my-matches" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-bright"><Gamepad2 size={16} />{tCommon('match:myMatches.title')}</Link><button type="button" onClick={onRefresh} aria-label={tw('refresh')} className="web-icon-button"><RefreshCw size={16} className={cn((homeMatchesQuery.isFetching || hubActivitiesQuery.isFetching) && 'animate-spin')} /></button></div>
            </header>

            <div className="grid grid-cols-3 border-b border-white/10 py-5">
                {[
                    { label: t('needsAttention'), value: homeMatchesQuery.data ? actionRequiredMatches.length : '—', tone: actionRequiredMatches.length ? 'text-amber-300' : 'text-white', action: () => navigate('/my-matches') },
                    { label: tw('homeWorkspace.scheduled'), value: homeMatchesQuery.data ? sortedActiveMatches.length : '—', tone: 'text-white', action: () => navigate('/my-matches') },
                    { label: tw('homeWorkspace.hubUpdates'), value: hubActivitiesQuery.data ? hubActivities.length : '—', tone: 'text-white', action: () => setShowHighlightsModal(true) },
                ].map(metric => <button key={metric.label} type="button" onClick={metric.action} className="group min-w-0 border-l border-white/10 px-4 text-left first:border-0 first:pl-0 sm:px-8"><span className="block text-xs leading-5 text-slate-400 group-hover:text-slate-200 sm:text-sm">{metric.label}</span><span className={cn('mt-2 block text-3xl font-medium tracking-tight tabular-nums sm:text-4xl', metric.tone)}>{metric.value}</span></button>)}
            </div>

            <div className="grid items-start gap-10 pt-7 xl:grid-cols-[minmax(0,1fr)_280px] 2xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="min-w-0 space-y-8">
                    {matchesUnavailable ? <QueryMessage pending={homeMatchesQuery.isPending && homeMatchesQuery.fetchStatus !== 'paused'} offline={homeMatchesQuery.fetchStatus === 'paused'} message={tw('copy.loadMatchesFailed')} onRetry={() => homeMatchesQuery.refetch()} /> : <>
                        {homeMatchesQuery.isError && <QueryMessage message={tw('homeWorkspace.refreshFailed')} onRetry={() => homeMatchesQuery.refetch()} />}
                        {nextMatch && <section aria-label={tw('homeWorkspace.nextMatch')} className="border-l-2 border-primary bg-primary/[0.025] py-4 pl-5 pr-4 sm:pl-6">
                            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-medium text-primary">{tw('homeWorkspace.nextMatch')}</h2><span className="text-xs text-slate-400">{formatLocalDateTime(nextMatch.scheduledTime)}</span></div>
                            <div className="mt-4 flex flex-wrap items-center gap-4"><PlayerAvatar name={nextMatch.opponentName} src={nextMatch.opponentAvatarUrl} size="md" /><div className="min-w-0 flex-1"><p className="break-words text-lg font-medium text-white"><span className="mr-2 text-sm font-normal text-slate-500">vs</span>{nextMatch.opponentName}</p><p className="mt-1 text-xs leading-5 text-slate-500">{nextMatch.tournamentName} · {nextMatch.hubName}</p></div><button type="button" disabled={!(nextMatch.id || nextMatch.matchId)} onClick={() => openHomeMatch(nextMatch)} className="desktop-secondary-button">{tw('homeWorkspace.openMatch')}<ArrowUpRight size={15} /></button></div>
                            {nextMatch.checkIn && <MatchCheckInSummary state={nextMatch.checkIn} />}
                        </section>}

                        <section>
                            <SectionHeader title={t('needsAttention')} subtitle={t('needsAttentionSub')} count={actionRequiredMatches.length} collapsed={collapsed.attention} onToggle={() => toggleSection('attention')} seeAllTo="/my-matches" />
                            {!collapsed.attention && (actionRequiredMatches.length ? <HomeMatchTable matches={actionRequiredMatches.slice(0, 5)} pending onOpen={openHomeMatch} /> : <div className="flex items-center gap-3 border-y border-white/[0.07] py-5 text-sm text-slate-400"><CheckCircle2 size={17} className="shrink-0 text-primary" />{tw('homeWorkspace.noSchedulingTasks')}</div>)}
                        </section>
                        <section>
                            <SectionHeader title={tw('homeWorkspace.schedule')} subtitle={t('activeMatchesSub')} count={sortedActiveMatches.length} collapsed={collapsed.active} onToggle={() => toggleSection('active')} seeAllTo="/my-matches" />
                            {!collapsed.active && (sortedActiveMatches.length ? <HomeMatchTable matches={sortedActiveMatches.slice(0, 5)} onOpen={openHomeMatch} /> : <div className="border-y border-white/[0.07] py-9"><h3 className="text-base font-medium text-slate-200">{t('noActiveMatches')}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{t('noActiveMatchesHint')}</p><Link to="/tournaments" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">{tw('redesign.tournamentHint')}<ArrowUpRight size={15} /></Link></div>)}
                        </section>
                    </>}
                </div>

                <aside className="min-w-0 border-t border-white/10 pt-8 xl:border-l xl:border-t-0 xl:pl-7 xl:pt-0">
                    <section>
                        <SectionHeader title={tw('homeWorkspace.communityActivity')} subtitle={t('highlightsSub')} collapsed={collapsed.highlights} onToggle={() => toggleSection('highlights')} onSeeAll={() => setShowHighlightsModal(true)} />
                        {!collapsed.highlights && (activitiesUnavailable ? <QueryMessage pending={hubActivitiesQuery.isPending && hubActivitiesQuery.fetchStatus !== 'paused'} offline={hubActivitiesQuery.fetchStatus === 'paused'} message={tw('copy.loadHighlightsFailed')} onRetry={() => hubActivitiesQuery.refetch()} /> : hubActivities.length ? <><HomeActivityFeed activities={hubActivities.slice(0, 5)} />{hubActivitiesQuery.isError && <QueryMessage message={tw('homeWorkspace.refreshFailed')} onRetry={() => hubActivitiesQuery.refetch()} />}</> : <p className="py-5 text-sm leading-6 text-slate-500">{t('noHighlightsHint')}</p>)}
                    </section>
                    <section className="mt-7 border-t border-white/10 pt-6"><h2 className="mb-3 text-sm font-medium text-slate-200">{tw('redesign.quickLinks')}</h2><div className="divide-y divide-white/[0.07]">{[
                        { to: '/tournaments', label: tCommon('nav.tournaments'), Icon: Trophy },
                        { to: '/hubs', label: tCommon('nav.hubs'), Icon: Globe2 },
                        { to: '/my-matches', label: tCommon('match:myMatches.title'), Icon: Gamepad2 },
                    ].map(({ to, label, Icon }) => <Link key={to} to={to} className="group flex items-center gap-3 py-4 text-sm text-slate-400 hover:text-primary"><Icon size={15} className="shrink-0" /><span className="flex-1">{label}</span><ArrowUpRight size={14} className="text-slate-600 group-hover:text-primary" /></Link>)}</div></section>
                </aside>
            </div>

            <HighlightsModal visible={showHighlightsModal} onClose={() => setShowHighlightsModal(false)} />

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

function SectionHeader({ title, subtitle, count, collapsed, onToggle, seeAllTo, onSeeAll }: { title: string; subtitle: string; count?: number; collapsed: boolean; onToggle: () => void; seeAllTo?: string; onSeeAll?: () => void }) {
    const { t } = useTranslation('home');
    const linkClass = 'inline-flex shrink-0 items-center gap-1 text-xs text-slate-400 hover:text-primary';
    return <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><h2><button type="button" aria-expanded={!collapsed} onClick={onToggle} className="flex items-center gap-2 text-left text-base font-medium text-white"><ChevronDown size={14} className={cn('shrink-0 text-slate-500 transition-transform', collapsed && '-rotate-90')} />{title}{count !== undefined && <span className="ml-1 text-xs font-normal tabular-nums text-slate-500">{count}</span>}</button></h2><p className="mt-1.5 pl-6 text-xs leading-5 text-slate-500">{subtitle}</p></div>{seeAllTo ? <Link to={seeAllTo} className={linkClass}>{t('seeAll')}<ChevronRight size={12} /></Link> : onSeeAll && <button type="button" onClick={onSeeAll} className={linkClass}>{t('seeAll')}<ChevronRight size={12} /></button>}</div>;
}

function QueryMessage({ pending, offline, message, onRetry }: { pending?: boolean; offline?: boolean; message: string; onRetry: () => unknown }) {
    const { t } = useTranslation();
    return <div className="border-y border-white/10 py-8 text-sm leading-6 text-slate-400" role={pending ? 'status' : 'alert'}>{pending ? <span className="flex items-center gap-3"><Loader2 size={17} className="animate-spin" />{t('common:loading')}</span> : <><p>{offline ? t('web:offline.title') : message}</p>{offline ? <p className="mt-2 text-xs text-slate-500">{t('web:copy.offlineHint')}</p> : <button type="button" onClick={onRetry} className="mt-4 text-sm font-medium text-primary hover:underline">{t('common:retry')}</button>}</>}</div>;
}
