import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    AlertCircle,
    ChevronDown,
    ChevronRight,
    ChevronUp,
    Gamepad2,
    Globe2,
    RefreshCw,
    Sparkles,
} from 'lucide-react';
import { FeedCard } from '../components/cards/FeedCard';
import { MatchScheduleCard } from '../components/match/MatchScheduleCard';
import { HighlightsModal } from '../components/modals/HighlightsModal';
import { MatchDetailsModal } from '../components/modals/MatchDetailsModal';
import type { MatchStatus } from '../components/modals/MatchDetailsModal';
import { PlayerAvatar } from '../components/ui/PlayerAvatar';
import { EmptyState } from '../components/ui/EmptyState';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetch, ENDPOINTS } from '../lib/api';
import { COLORS } from '../lib/theme';
import type { DashboardActivityDto, MatchOverviewDto } from '../types/dashboard';
import { cn, formatLocalDateTime, parseUtcDate } from '../lib/utils';

// Stable fallbacks used while a query is loading. Reusing the same array reference keeps
// the useMemo below from re-computing on every render before the first response arrives.
const EMPTY_MATCHES: MatchOverviewDto[] = [];
const EMPTY_ACTIVITIES: DashboardActivityDto[] = [];

type SectionKey = 'attention' | 'active' | 'highlights';

/** Web port of gamehubz-mobile/src/screens/HomeScreen.tsx. */
export default function HomePage() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [showHighlightsModal, setShowHighlightsModal] = useState(false);
    // The match whose modal is open, plus the state its card was rendered in.
    const [selectedMatch, setSelectedMatch] = useState<{ match: MatchOverviewDto; status: MatchStatus } | null>(null);
    const [collapsed, setCollapsed] = useState<Record<SectionKey, boolean>>({
        attention: false,
        active: false,
        highlights: false,
    });

    const toggleSection = (key: SectionKey) => {
        setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const homeMatchesQuery = useQuery<MatchOverviewDto[]>({
        queryKey: ['home-matches', user?.id],
        queryFn: async () => {
            const response = await authenticatedFetch(ENDPOINTS.GET_USER_HOME_MATCHES(user!.id));
            if (!response.ok) throw new Error(`GET_USER_HOME_MATCHES failed: ${response.status}`);
            const data: any[] = await response.json();
            return data.map(m => ({
                id: m.id || m.Id,
                matchId: m.matchId || m.MatchId,
                tournamentId: m.tournamentId || m.TournamentId,
                tournamentName: m.tournamentName || m.TournamentName,
                hubName: m.hubName || m.HubName,
                scheduledTime: m.scheduledTime || m.ScheduledTime || null,
                opponentName: m.opponentName || m.OpponentName,
                opponentAvatarUrl: m.opponentAvatarUrl || m.OpponentAvatarUrl,
                opponentNickname: m.opponentNickname || m.OpponentNickname,
                userNickname: m.userNickname || m.UserNickname,
                status: m.status !== undefined ? m.status : m.Status,
                isRoundLocked: m.isRoundLocked !== undefined ? m.isRoundLocked : m.IsRoundLocked,
                unreadMessages: m.unreadMessages !== undefined ? m.unreadMessages : m.UnreadMessages,
            }));
        },
        enabled: !!user?.id,
        staleTime: 30_000,
    });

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

    const { actionRequiredMatches, myMatches } = useMemo(() => {
        const openMatches = allMatches.filter(m => !m.isRoundLocked);
        return {
            actionRequiredMatches: openMatches.filter(m => !m.scheduledTime),
            myMatches: openMatches.filter(m => m.scheduledTime),
        };
    }, [allMatches]);

    const onRefresh = useCallback(() => {
        queryClient.invalidateQueries({ queryKey: ['home-matches'] });
        queryClient.invalidateQueries({ queryKey: ['hub-activities'] });
    }, [queryClient]);

    const openTournament = useCallback((id: string) => navigate(`/tournament/${id}`), [navigate]);

    /**
     * A home match card opens the full match modal — the same one the bracket uses. On mobile the
     * card owns its own near-duplicate copy of that modal; here there is one implementation and the
     * card is purely the face of it (see MatchScheduleCard's note).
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
        const h = new Date().getHours();
        if (h < 5) return 'Still up';
        if (h < 12) return 'Good morning';
        if (h < 17) return 'Good afternoon';
        return 'Good evening';
    }, []);

    const dateLabel = useMemo(() => {
        const d = new Date();
        const day = d.toLocaleDateString([], { weekday: 'short' });
        const monthDay = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
        return `${day.toUpperCase()} · ${monthDay.toUpperCase()}`;
    }, []);

    const sortedActiveMatches = useMemo(() => {
        return [...myMatches].sort((a, b) => {
            const da = a.scheduledTime ? parseUtcDate(a.scheduledTime).getTime() : 0;
            const db = b.scheduledTime ? parseUtcDate(b.scheduledTime).getTime() : 0;
            return da - db;
        });
    }, [myMatches]);

    const subtitle = useMemo(() => {
        if (actionRequiredMatches.length && myMatches.length) {
            return `${myMatches.length} scheduled · ${actionRequiredMatches.length} need${actionRequiredMatches.length === 1 ? 's' : ''} action`;
        }
        if (actionRequiredMatches.length) {
            return `${actionRequiredMatches.length} match${actionRequiredMatches.length === 1 ? '' : 'es'} need your attention`;
        }
        if (myMatches.length) {
            return `${myMatches.length} match${myMatches.length === 1 ? '' : 'es'} scheduled today`;
        }
        return 'Ready when you are';
    }, [actionRequiredMatches.length, myMatches.length]);

    return (
        <div className="pb-8">
            {/* ── Top date strip ── */}
            <div className="flex flex-row items-center justify-between px-5 pt-3 pb-1">
                <div className="flex flex-row items-center gap-2">
                    <span aria-hidden className="w-1 h-1 rounded-full bg-emerald-400/60" />
                    <span className="text-slate-500 text-[10px] font-black uppercase tracking-[3px]">{dateLabel}</span>
                </div>
                {/* Pull-to-refresh has no web equivalent — an explicit button takes its place. */}
                <button
                    type="button"
                    onClick={onRefresh}
                    aria-label="Refresh"
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.04] border border-white/[0.06] text-slate-400 hover:text-foreground transition-colors"
                >
                    <RefreshCw size={14} className={cn(homeMatchesQuery.isFetching && 'animate-spin')} />
                </button>
            </div>

            {/* ── Greeting hero ── */}
            <div className="px-5 pt-4 pb-7 flex flex-row items-start">
                <div className="flex-1 mr-4 min-w-0">
                    <p className="text-slate-500 text-sm font-medium mb-1">{greeting},</p>
                    <h1 className="text-white font-black tracking-tighter text-4xl leading-10 truncate">
                        {user?.username || user?.nickName || 'Player'}
                    </h1>
                    <p className="text-slate-400 text-[13px] font-medium mt-3 leading-5">{subtitle}</p>
                </div>
                <PlayerAvatar
                    src={user?.avatarUrl}
                    name={user?.username || 'P'}
                    size="lg"
                    className="border-2 border-white/10"
                />
            </div>

            <div className="px-5 flex flex-col gap-7">
                {/* ── Section: Needs Attention ── */}
                {actionRequiredMatches.length > 0 && (
                    <section>
                        <SectionHeader
                            icon={<AlertCircle size={18} />}
                            iconColor="#F59E0B"
                            iconBg="rgba(245, 158, 11, 0.01)"
                            iconBorder="rgba(245, 158, 11, 0.1)"
                            title="Needs Attention"
                            subtitle="Requires your action"
                            onSeeAll={() => navigate('/my-matches')}
                            collapsed={collapsed.attention}
                            onToggle={() => toggleSection('attention')}
                        />
                        {!collapsed.attention && (
                            <div className="grid gap-3 xl:grid-cols-2 animate-fade-in">
                                {actionRequiredMatches.slice(0, 3).map(match => (
                                    <MatchScheduleCard
                                        key={match.id || match.matchId}
                                        matchId={match.id || match.matchId || ''}
                                        tournamentId={match.tournamentId || ''}
                                        tournamentName={match.tournamentName}
                                        roundName={match.hubName}
                                        opponentName={match.opponentName}
                                        opponentAvatarUrl={match.opponentAvatarUrl}
                                        status="pending_availability"
                                        unreadMessages={match.unreadMessages}
                                        onClick={() => openMatch(match, 'pending_availability')}
                                    />
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* ── Section: Active Matches ── */}
                <section>
                    <SectionHeader
                        icon={<Gamepad2 size={18} />}
                        iconColor="#10B981"
                        iconBg="rgba(16, 185, 129, 0.01)"
                        iconBorder="rgba(16, 185, 129, 0.1)"
                        title="Active Matches"
                        subtitle="In progress & scheduled"
                        onSeeAll={() => navigate('/my-matches')}
                        collapsed={collapsed.active}
                        onToggle={() => toggleSection('active')}
                    />

                    {!collapsed.active && (
                        <div className="animate-fade-in">
                            {sortedActiveMatches.length > 0 ? (
                                <div className="grid gap-3 xl:grid-cols-2">
                                    {sortedActiveMatches.slice(0, 3).map(match => (
                                        <MatchScheduleCard
                                            key={match.id || match.matchId}
                                            matchId={match.id || match.matchId || ''}
                                            tournamentId={match.tournamentId || ''}
                                            tournamentName={match.tournamentName}
                                            roundName={match.hubName}
                                            opponentName={match.opponentName}
                                            opponentAvatarUrl={match.opponentAvatarUrl}
                                            status="scheduled"
                                            scheduledTime={
                                                match.scheduledTime
                                                    ? parseUtcDate(match.scheduledTime).toLocaleString([], {
                                                        month: 'short',
                                                        day: 'numeric',
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })
                                                    : 'TBD'
                                            }
                                            unreadMessages={match.unreadMessages}
                                            onClick={() => openMatch(match, 'scheduled')}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <EmptyState
                                    icon={<Gamepad2 size={26} />}
                                    color={COLORS.primary}
                                    title="No active matches"
                                    description="Your competitive matches will appear here once they start"
                                />
                            )}
                        </div>
                    )}
                </section>

                {/* ── Section: Highlights ── */}
                <section>
                    <SectionHeader
                        icon={<Sparkles size={18} />}
                        iconColor="#A78BFA"
                        iconBg="rgba(167, 139, 250, 0.01)"
                        iconBorder="rgba(167, 139, 250, 0.1)"
                        title="Highlights"
                        subtitle="Latest from your hubs"
                        onSeeAll={() => setShowHighlightsModal(true)}
                        collapsed={collapsed.highlights}
                        onToggle={() => toggleSection('highlights')}
                    />

                    {!collapsed.highlights && (
                        <div className="animate-fade-in">
                            {hubActivities.length > 0 ? (
                                <div className="grid gap-2.5 xl:grid-cols-2">
                                    {hubActivities.slice(0, 3).map((item, index) => (
                                        <FeedCard
                                            // Composite key so a fresh highlight arriving at the top doesn't cause
                                            // React to remap cards by position.
                                            key={`${item.tournamentId ?? item.hubName ?? 'feed'}-${item.createdOn ?? index}`}
                                            hubName={item.hubName}
                                            hubAvatar={item.hubAvatarUrl || item.hubAvatar}
                                            message={item.message}
                                            tournamentName={item.tournamentName}
                                            timestamp={formatLocalDateTime(item.createdOn)}
                                            onClick={item.tournamentId ? () => openTournament(item.tournamentId!) : undefined}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <EmptyState
                                    icon={<Globe2 size={26} />}
                                    color={COLORS.highlight}
                                    title="No highlights yet"
                                    description="Activity from your hubs will appear here"
                                />
                            )}
                        </div>
                    )}
                </section>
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

interface SectionHeaderProps {
    icon: ReactNode;
    iconColor: string;
    iconBg: string;
    iconBorder: string;
    title: string;
    subtitle: string;
    onSeeAll?: () => void;
    collapsed?: boolean;
    onToggle?: () => void;
}

function SectionHeader({
    icon,
    iconColor,
    iconBg,
    iconBorder,
    title,
    subtitle,
    onSeeAll,
    collapsed,
    onToggle,
}: SectionHeaderProps) {
    return (
        <div className="flex flex-row items-center justify-between mb-4 gap-3">
            {/* Clicking the title cluster collapses/expands the section. */}
            <button
                type="button"
                onClick={onToggle}
                disabled={!onToggle}
                aria-expanded={onToggle ? !collapsed : undefined}
                className="flex flex-row items-center gap-3 flex-1 min-w-0 text-left hover:opacity-80 transition-opacity disabled:hover:opacity-100"
            >
                <span
                    className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center border"
                    style={{ backgroundColor: iconBg, borderColor: iconBorder, color: iconColor }}
                >
                    {icon}
                </span>
                <span className="flex-1 min-w-0">
                    <span className="block text-white font-black text-base tracking-tight truncate">{title}</span>
                    <span className="block text-slate-500 text-[10px] font-bold uppercase tracking-[1.5px] mt-0.5 truncate">
                        {subtitle}
                    </span>
                </span>
                {onToggle && (
                    <span className="w-7 h-7 shrink-0 rounded-full bg-white/[0.04] flex items-center justify-center border border-white/[0.06] mr-1.5 text-muted-foreground">
                        {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </span>
                )}
            </button>
            {onSeeAll && (
                <button
                    type="button"
                    onClick={onSeeAll}
                    className="shrink-0 bg-white/[0.04] py-2 px-3.5 rounded-xl border border-white/[0.06] hover:bg-white/[0.07] transition-colors flex flex-row items-center gap-1"
                >
                    <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">See All</span>
                    <ChevronRight size={12} className="text-slate-300" />
                </button>
            )}
        </div>
    );
}
