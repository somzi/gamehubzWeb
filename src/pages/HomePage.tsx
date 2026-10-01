import { dateLocale } from '../i18n';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CheckCircle2, ChevronRight, Gamepad2, Loader2, MessageCircle, RefreshCw } from 'lucide-react';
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
import { normalizeBestOf } from '../lib/series';
import type { DashboardActivityDto, MatchOverviewDto } from '../types/dashboard';
import { cn, parseUtcDate } from '../lib/utils';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

// Stable fallbacks used while a query is loading. Reusing the same array reference keeps
// the useMemo below from re-computing on every render before the first response arrives.
const EMPTY_MATCHES: MatchOverviewDto[] = [];
const EMPTY_ACTIVITIES: DashboardActivityDto[] = [];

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
    const playerName = user?.username || user?.nickName || tCommon('player');
    const attentionWaiting = !!homeMatchesQuery.data && actionRequiredMatches.length > 0;
    const metrics = [
        { label: t('needsAttention'), value: homeMatchesQuery.data ? actionRequiredMatches.length : '—', alert: attentionWaiting, action: () => navigate('/my-matches') },
        { label: tw('homeWorkspace.scheduled'), value: homeMatchesQuery.data ? sortedActiveMatches.length : '—', alert: false, action: () => navigate('/my-matches') },
        { label: tw('homeWorkspace.hubUpdates'), value: hubActivitiesQuery.data ? hubActivities.length : '—', alert: false, action: () => setShowHighlightsModal(true) },
    ];

    return (
        <div className="desktop-content pb-16">
            <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pb-8 pt-9">
                <div className="min-w-0">
                    <p className="text-sm text-ink-4 first-letter:uppercase">{dateLabel}</p>
                    <h1 className="web-page-title mt-2 break-words">{greeting}, {playerName}</h1>
                    <p className="web-page-description">{subtitle}</p>
                </div>
                <div className="flex items-center gap-2">
                    <button type="button" onClick={onRefresh} aria-label={tw('refresh')} title={tw('refresh')} className="web-icon-button"><RefreshCw size={16} className={cn((homeMatchesQuery.isFetching || hubActivitiesQuery.isFetching) && 'animate-spin')} /></button>
                    <Link to="/my-matches" className="desktop-primary-button"><Gamepad2 size={16} />{tCommon('match:myMatches.title')}</Link>
                </div>
            </header>

            <div className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
                {nextMatch
                    ? <NextMatchBoard match={nextMatch} playerName={playerName} playerAvatar={user?.avatarUrl} onOpen={() => openHomeMatch(nextMatch)} />
                    : <section className="web-panel flex flex-col justify-center px-8 py-9">
                        <h2 className="font-display text-[32px] font-bold leading-none text-ink">{attentionWaiting ? t('needsAttention') : t('noActiveMatches')}</h2>
                        <p className="mt-3 max-w-[52ch] text-[15px] leading-6 text-ink-3">{attentionWaiting ? t('needsAttentionSub') : t('noActiveMatchesHint')}</p>
                        <Link to={attentionWaiting ? '/my-matches' : '/tournaments'} className="mt-6 inline-flex w-fit items-center gap-2 text-sm font-semibold text-primary hover:text-primary-bright">{attentionWaiting ? tCommon('match:myMatches.title') : tw('redesign.tournamentHint')}<ArrowUpRight size={15} /></Link>
                    </section>}

                <dl className="web-panel grid grid-cols-3 divide-x divide-ink/[0.08] overflow-hidden xl:grid-cols-1 xl:divide-x-0 xl:divide-y">
                    {metrics.map(metric => <div key={metric.label} className="min-w-0">
                        <button type="button" onClick={metric.action} className="group flex h-full w-full flex-col justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-card-elevated xl:flex-row xl:items-center">
                            <dt className="text-sm leading-5 text-ink-3 group-hover:text-ink">{metric.label}</dt>
                            <dd className={cn('stat-figure text-[40px]', metric.alert ? 'text-warning' : 'text-ink')}>{metric.value}</dd>
                        </button>
                    </div>)}
                </dl>
            </div>

            <div className="mt-12 grid items-start gap-x-10 gap-y-12 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="min-w-0 space-y-12">
                    {matchesUnavailable ? <QueryMessage pending={homeMatchesQuery.isPending && homeMatchesQuery.fetchStatus !== 'paused'} offline={homeMatchesQuery.fetchStatus === 'paused'} message={tw('copy.loadMatchesFailed')} onRetry={() => homeMatchesQuery.refetch()} /> : <>
                        {homeMatchesQuery.isError && <QueryMessage message={tw('homeWorkspace.refreshFailed')} onRetry={() => homeMatchesQuery.refetch()} />}
                        <section>
                            <SectionHeader title={t('needsAttention')} subtitle={t('needsAttentionSub')} count={actionRequiredMatches.length} seeAllTo="/my-matches" />
                            {actionRequiredMatches.length
                                ? <HomeMatchTable matches={actionRequiredMatches.slice(0, 5)} pending onOpen={openHomeMatch} />
                                : <div className="web-panel flex items-center gap-3 px-5 py-5 text-sm text-ink-3"><CheckCircle2 size={17} className="shrink-0 text-primary" />{tw('homeWorkspace.noSchedulingTasks')}</div>}
                        </section>
                        <section>
                            <SectionHeader title={tw('homeWorkspace.schedule')} subtitle={t('activeMatchesSub')} count={sortedActiveMatches.length} seeAllTo="/my-matches" />
                            {sortedActiveMatches.length
                                ? <HomeMatchTable matches={sortedActiveMatches.slice(0, 5)} onOpen={openHomeMatch} />
                                : <div className="web-panel px-6 py-8"><h3 className="text-base font-semibold text-ink">{t('noActiveMatches')}</h3><p className="mt-2 text-sm leading-6 text-ink-3">{t('noActiveMatchesHint')}</p><Link to="/tournaments" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary-bright">{tw('redesign.tournamentHint')}<ArrowUpRight size={15} /></Link></div>}
                        </section>
                    </>}
                </div>

                <aside className="min-w-0 xl:sticky xl:top-24">
                    <SectionHeader title={tw('homeWorkspace.communityActivity')} subtitle={t('highlightsSub')} onSeeAll={() => setShowHighlightsModal(true)} />
                    <div className="web-panel px-5 py-5">
                        {activitiesUnavailable
                            ? <QueryMessage bare pending={hubActivitiesQuery.isPending && hubActivitiesQuery.fetchStatus !== 'paused'} offline={hubActivitiesQuery.fetchStatus === 'paused'} message={tw('copy.loadHighlightsFailed')} onRetry={() => hubActivitiesQuery.refetch()} />
                            : hubActivities.length
                                ? <><HomeActivityFeed activities={hubActivities.slice(0, 5)} />{hubActivitiesQuery.isError && <QueryMessage bare message={tw('homeWorkspace.refreshFailed')} onRetry={() => hubActivitiesQuery.refetch()} />}</>
                                : <p className="text-sm leading-6 text-ink-4">{t('noHighlightsHint')}</p>}
                    </div>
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

function SectionHeader({ title, subtitle, count, seeAllTo, onSeeAll }: { title: string; subtitle: string; count?: number; seeAllTo?: string; onSeeAll?: () => void }) {
    const { t } = useTranslation('home');
    const linkClass = 'inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-ink-3 transition-colors hover:bg-card hover:text-primary';
    return <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
            <h2 className="desktop-section-title flex items-center gap-2.5">{title}{!!count && <span className="rounded-md bg-ink/[0.06] px-1.5 py-0.5 text-xs font-semibold tabular-nums text-ink-3">{count}</span>}</h2>
            <p className="mt-1 text-sm text-ink-4">{subtitle}</p>
        </div>
        {seeAllTo
            ? <Link to={seeAllTo} className={linkClass}>{t('seeAll')}<ChevronRight size={14} /></Link>
            : onSeeAll && <button type="button" onClick={onSeeAll} className={linkClass}>{t('seeAll')}<ChevronRight size={14} /></button>}
    </div>;
}

/**
 * The one loud element on the page: the next match as a broadcast score bug. Pine surface, mint
 * figures, the two players set in the scoreboard face either side of the kick-off time.
 */
function NextMatchBoard({ match, playerName, playerAvatar, onOpen }: { match: MatchOverviewDto; playerName: string; playerAvatar?: string | null; onOpen: () => void }) {
    const { t } = useTranslation();
    const when = match.scheduledTime ? parseUtcDate(match.scheduledTime) : null;
    const dayDiff = when ? Math.round((new Date(when).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000) : null;
    const day = !when ? '' : dayDiff === 0 ? t('match:timing.today') : dayDiff === 1 ? t('match:timing.tomorrow')
        : when.toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric', month: 'short' });
    const time = when ? when.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' }) : '—';
    const bestOf = normalizeBestOf(match.bestOf);
    const hasId = !!(match.id || match.matchId);

    return <section aria-label={t('web:homeWorkspace.nextMatch')} className="relative isolate overflow-hidden rounded-xl bg-pine text-white shadow-float">
        {/* Halfway line and centre circle, barely there: a pitch rather than a card. */}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-px bg-white/[0.07]" />
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.07]" />

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 sm:px-8">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-mint"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-mint" />{t('web:homeWorkspace.nextMatch')}</h2>
            <p className="min-w-0 truncate text-sm text-white/55">
                {match.tournamentId
                    ? <Link to={`/tournament/${match.tournamentId}`} className="text-white/80 hover:text-white hover:underline">{match.tournamentName}</Link>
                    : <span className="text-white/80">{match.tournamentName}</span>}
                {match.hubName && <>, {match.hubName}</>}
            </p>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 px-6 py-8 sm:gap-8 sm:px-8">
            <div className="flex min-w-0 items-center gap-4">
                <PlayerAvatar src={playerAvatar} name={playerName} size="lg" className="hidden border-white/15 bg-white/10 sm:flex [&_span]:text-white" />
                <div className="min-w-0">
                    <p className="text-xs text-white/50">{t('match:card.you')}</p>
                    <p className="truncate font-display text-[28px] font-bold leading-tight sm:text-[36px]">{playerName}</p>
                </div>
            </div>
            <div className="text-center">
                <p className="stat-figure text-[44px] text-mint sm:text-[64px]">{time}</p>
                <p className="mt-2 flex items-center justify-center gap-2 text-xs font-medium text-white/60">{day}{bestOf > 1 && <span className="rounded bg-white/10 px-1.5 py-0.5 text-white/80">BO{bestOf}</span>}</p>
            </div>
            <div className="flex min-w-0 items-center justify-end gap-4 text-right">
                <div className="min-w-0">
                    <p className="text-xs text-white/50">vs</p>
                    <p className="truncate font-display text-[28px] font-bold leading-tight sm:text-[36px]">{match.opponentName}</p>
                </div>
                <PlayerAvatar src={match.opponentAvatarUrl} name={match.opponentName} size="lg" className="hidden border-white/15 bg-white/10 sm:flex [&_span]:text-white" />
            </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] bg-black/[0.12] px-6 py-3.5 sm:px-8">
            <div className="min-w-0 flex-1">
                {match.checkIn
                    ? <MatchCheckInSummary state={match.checkIn} tone="scoreboard" />
                    : !!match.unreadMessages && <span className="inline-flex items-center gap-2 text-[13px] text-white/70"><MessageCircle size={14} />{t('web:homeWorkspace.unreadMessages', { count: match.unreadMessages })}</span>}
            </div>
            <button type="button" disabled={!hasId} onClick={onOpen} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-mint px-4 text-sm font-semibold text-pine transition-colors hover:bg-[#82EEC3] focus-visible:outline-white disabled:opacity-50">{t('web:homeWorkspace.openMatch')}<ArrowUpRight size={15} /></button>
        </div>
    </section>;
}

function QueryMessage({ pending, offline, message, onRetry, bare }: { pending?: boolean; offline?: boolean; message: string; onRetry: () => unknown; bare?: boolean }) {
    const { t } = useTranslation();
    return <div className={cn('text-sm leading-6 text-ink-3', !bare && 'web-panel px-6 py-7')} role={pending ? 'status' : 'alert'}>
        {pending
            ? <span className="flex items-center gap-3"><Loader2 size={17} className="animate-spin" />{t('common:loading')}</span>
            : <><p>{offline ? t('web:offline.title') : message}</p>{offline ? <p className="mt-2 text-xs text-ink-4">{t('web:copy.offlineHint')}</p> : <button type="button" onClick={onRetry} className="mt-3 text-sm font-semibold text-primary hover:text-primary-bright">{t('common:retry')}</button>}</>}
    </div>;
}
