import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Compass, Globe, Loader2, Lock, Plus, Users, WifiOff, X } from 'lucide-react';
import { SearchInput } from '../components/ui/SearchInput';
import { Button } from '../components/ui/Button';
import { Toggle } from '../components/ui/Toggle';
import { PremiumTabs } from '../components/ui/PremiumTabs';
import type { PremiumTabItem } from '../components/ui/PremiumTabs';
import { EmptyState } from '../components/ui/EmptyState';
import { HubCard } from '../components/cards/HubCard';
import { StatusModal } from '../components/modals/StatusModal';
import { useAuth } from '../context/AuthContext';
import { useBadges } from '../context/BadgesContext';
import { ENDPOINTS, authenticatedFetch } from '../lib/api';
import { COLORS } from '../lib/theme';
import { cn } from '../lib/utils';
import { useDebouncedValue, useInfiniteScroll } from '../hooks/useInfiniteScroll';
import type { HubListItem } from '../types/hub';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const PAGE_SIZE = 10;
const EMPTY_HUBS: HubListItem[] = [];

interface HubsPage {
    items: HubListItem[];
    nextPage: number | undefined;
}

/** Web port of gamehubz-mobile/src/screens/HubsScreen.tsx. */
export default function HubsPage() {
    useTranslation();
    useDocumentTitle(i18n.t("common:nav.hubs"));
    const navigate = useNavigate();
    const { user } = useAuth();
    const { hubApprovals } = useBadges();
    const queryClient = useQueryClient();

    // Immediate value drives the input; debounced value drives the query key.
    const [searchQuery, setSearchQuery] = useState('');
    const debouncedSearch = useDebouncedValue(searchQuery, 300);

    const [activeTab, setActiveTab] = useState('joined');
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Create Hub state
    const [hubName, setHubName] = useState('');
    const [hubDescription, setHubDescription] = useState('');
    const [hubIsPublic, setHubIsPublic] = useState(true);
    const [isCreating, setIsCreating] = useState(false);
    // Only for the Create Hub modal — fetch errors surface via hubsQuery.error.
    const [createHubError, setCreateHubError] = useState<string | null>(null);

    // Error modal state (for backend business-rule errors like 'already owns a hub')
    const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);

    // Pages are keyed by (activeTab, debouncedSearch, userId) so changing any of those
    // isolates a separate cache entry — switching tabs, typing a new search, or logging in
    // as a different user gets its own paginated stream without polluting the previous one.
    const hubsQuery = useInfiniteQuery<HubsPage>({
        queryKey: ['hubs', activeTab, debouncedSearch, user?.id],
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const page = pageParam as number;
            const uid = user!.id;
            const url = activeTab === 'joined'
                ? ENDPOINTS.GET_USER_HUBS(uid, page, debouncedSearch)
                : ENDPOINTS.GET_DISCOVERY_HUBS(uid, page, debouncedSearch);
            const response = await authenticatedFetch(url);
            if (!response.ok) {
                throw new Error(`Failed to fetch hubs: ${response.status}`);
            }
            const data = await response.json();
            const resultData = data.result || data;
            const list: HubListItem[] = Array.isArray(resultData) ? resultData : (resultData.items || []);
            if (!Array.isArray(list)) throw new Error(i18n.t("hub:list.invalidFormat"));
            return {
                items: list,
                nextPage: list.length === PAGE_SIZE ? page + 1 : undefined,
            };
        },
        getNextPageParam: lastPage => lastPage.nextPage,
        enabled: !!user?.id,
        staleTime: 30_000,
        // Keep showing the previous list while a new key (search change / tab flip) is
        // fetching, instead of blanking to the full-screen "Loading hubs..." view between
        // every debounced keystroke.
        placeholderData: keepPreviousData,
    });

    const hubs = useMemo(
        () => hubsQuery.data?.pages.flatMap(p => p.items) ?? EMPTY_HUBS,
        [hubsQuery.data],
    );

    const loadMoreHubs = useCallback(() => {
        hubsQuery.fetchNextPage();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hubsQuery.fetchNextPage]);

    const sentinelRef = useInfiniteScroll(
        loadMoreHubs,
        !!hubsQuery.hasNextPage && !hubsQuery.isFetchingNextPage,
    );

    // 'paused' means react-query wants to fetch but has no network; it resumes on its own.
    const isOffline = hubsQuery.fetchStatus === 'paused' && hubs.length === 0;

    // Escape closes the create dialog, matching the modal's hardware-back behaviour on mobile.
    useEffect(() => {
        if (!isModalOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsModalOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isModalOpen]);

    const handleCreateHub = async (e: FormEvent) => {
        e.preventDefault();

        if (!hubName.trim()) {
            setCreateHubError(i18n.t("hub:list.nameRequired"));
            return;
        }

        setIsCreating(true);
        setCreateHubError(null);

        try {
            const response = await authenticatedFetch(ENDPOINTS.CREATE_HUB, {
                method: 'POST',
                body: JSON.stringify({
                    Name: hubName.trim(),
                    Description: hubDescription.trim() || undefined,
                    IsPublic: hubIsPublic,
                }),
            });

            if (!response.ok) {
                const text = await response.text();

                // Try to extract a meaningful message from the response
                let errorMessage = i18n.t("hub:list.createFailed");
                try {
                    const parsed = JSON.parse(text);
                    if (typeof parsed === 'string') {
                        errorMessage = parsed;
                    } else if (parsed?.message) {
                        errorMessage = parsed.message;
                    } else if (parsed?.Message) {
                        errorMessage = parsed.Message;
                    } else if (Array.isArray(parsed?.messages) && parsed.messages.length > 0) {
                        errorMessage = parsed.messages[0];
                    } else if (Array.isArray(parsed?.Messages) && parsed.Messages.length > 0) {
                        errorMessage = parsed.Messages[0];
                    } else if (typeof parsed?.title === 'string') {
                        errorMessage = parsed.title;
                    }
                } catch {
                    // Response wasn't JSON, use raw text
                    if (text) errorMessage = text;
                }

                // Check if this is the "already owns a hub" business rule
                const isAlreadyOwns = errorMessage.toLowerCase().includes('already own');

                if (isAlreadyOwns) {
                    setIsModalOpen(false);
                    setErrorModal({
                        title: i18n.t("hub:list.limitTitle"),
                        message: i18n.t("hub:list.limitMessage"),
                    });
                } else {
                    setCreateHubError(errorMessage);
                }
                return;
            }

            // Success
            setIsModalOpen(false);
            setHubName('');
            setHubDescription('');
            setHubIsPublic(true);
            queryClient.invalidateQueries({ queryKey: ['hubs'] });
        } catch (err: any) {
            console.error('Create hub error:', err);
            setCreateHubError(err.message || i18n.t("hub:list.createFailed"));
        } finally {
            setIsCreating(false);
        }
    };

    const tabs: PremiumTabItem[] = [
        { label: i18n.t("hub:list.tabJoined"), value: 'joined', icon: <CheckCircle2 size={12} /> },
        { label: i18n.t("hub:list.tabDiscovery"), value: 'discovery', icon: <Compass size={12} /> },
    ];

    return (
        <div className="web-page">
            {/* Header */}
            <div className="web-page-heading">
                <div className="flex w-full flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="web-page-title">{i18n.t("common:nav.hubs")}</h1>
                        <p className="web-page-description">{i18n.t("hub:list.yourCommunities")}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2.5 text-primary-foreground hover:bg-primary-bright transition-colors"
                    >
                        <Plus size={16} className="text-primary-foreground" />
                        <span className="text-xs font-bold text-primary-foreground ml-1.5">{i18n.t("hub:list.create")}</span>
                    </button>
                </div>
            </div>

            {/* Search + tabs. On wide screens they sit on one row instead of stacking. */}
            <div className="web-toolbar">
                <SearchInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder={i18n.t("hub:list.searchHubs")}
                    className="flex-1 min-w-0"
                />
                <PremiumTabs
                    tabs={tabs}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    className="lg:w-80 shrink-0"
                />
            </div>

            {/* Content */}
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
                        <p className="text-sm text-amber-400 text-center font-semibold mb-1">{i18n.t("web:offline.title")}</p>
                        <p className="text-xs text-slate-600 text-center">{i18n.t("web:copy.offlineHint")}</p>
                    </div>
                ) : hubsQuery.isPending && hubs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24">
                        <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center mb-4">
                            <Loader2 size={20} className="animate-spin text-primary-foreground" />
                        </div>
                        <p className="text-sm font-semibold text-slate-500 tracking-wide">{i18n.t("hub:list.loadingHubs")}</p>
                    </div>
                ) : hubsQuery.isError && hubs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 px-6">
                        <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center mb-4">
                            <AlertCircle size={28} className="text-destructive" />
                        </div>
                        <p className="text-sm text-red-400 text-center font-semibold mb-1">{i18n.t("hub:list.somethingWentWrong")}</p>
                        <p className="text-xs text-slate-600 text-center mb-5">
                            {i18n.t("hub:list.loadFailed")}{' '}</p>
                        <button
                            type="button"
                            onClick={() => hubsQuery.refetch()}
                            className="px-5 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                        >
                            <span className="text-xs font-bold text-primary-foreground tracking-wide">{i18n.t("hub:list.tryAgain")}</span>
                        </button>
                    </div>
                ) : hubs.length === 0 ? (
                    <EmptyState
                        variant="plain"
                        icon={<Users size={26} />}
                        color={COLORS.info}
                        title={activeTab === 'joined' ? i18n.t("hub:list.noneJoined") : i18n.t("hub:list.noHubsFound")}
                        description={activeTab === 'joined' ? i18n.t("hub:list.discoverHint") : i18n.t("hub:profile.tryDifferentSearch")}
                        action={
                            activeTab === 'joined' ? (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('discovery')}
                                    className="px-5 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                                >
                                    <span className="text-xs font-bold text-primary-foreground tracking-wide">{i18n.t("hub:list.browseHubs")}</span>
                                </button>
                            ) : undefined
                        }
                    />
                ) : (
                    <>
                        {/* Desktop gets a card grid; the mobile single column is the sm-and-below case. */}
                        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                            {hubs.map((item, index) => (
                                <HubCard
                                    key={`${item.id}-${index}`}
                                    name={item.name}
                                    description={item.description}
                                    numberOfUsers={item.numberOfUsers}
                                    numberOfTournaments={item.numberOfTournaments}
                                    avatarUrl={item.avatarUrl || item.logoUrl}
                                    index={index}
                                    isJoined={activeTab === 'joined'}
                                    isVerified={item.isVerified ?? (item as any).IsVerified}
                                    badgeCount={hubApprovals(item.id)}
                                    onClick={() => navigate(`/hub/${item.id}`)}
                                />
                            ))}
                        </div>

                        <div ref={sentinelRef} aria-hidden />

                        {hubsQuery.isFetchingNextPage && (
                            <div className="py-6 flex items-center justify-center">
                                <Loader2 size={20} className="animate-spin text-primary-foreground" />
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Create Hub dialog */}
            {isModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-5 animate-fade-in"
                    role="dialog"
                    aria-modal="true"
                    aria-label={i18n.t("hub:list.createNewHub")}
                >
                    <button type="button" aria-label={i18n.t("common:close")} className="absolute inset-0 cursor-default" onClick={() => setIsModalOpen(false)} />

                    <form
                        onSubmit={handleCreateHub}
                        className="relative bg-[#0D1525] rounded-2xl p-6 w-full max-w-md border border-white/[0.06] animate-scale-in max-h-[90vh] overflow-y-auto"
                    >
                        <div className="flex flex-row justify-between items-center mb-5">
                            <h2 className="text-xl font-semibold text-white">{i18n.t("hub:list.createNewHub")}</h2>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                aria-label={i18n.t("common:close")}
                                className="w-8 h-8 rounded-xl bg-white/[0.05] flex items-center justify-center text-slate-500 hover:text-foreground transition-colors"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {createHubError && <p className="text-red-400 text-sm font-medium mb-3">{createHubError}</p>}

                        <div className="mb-4">
                            <label htmlFor="hub-name" className="block text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2">
                                {i18n.t("hub:list.hubName")}{' '}</label>
                            <input
                                id="hub-name"
                                className="w-full bg-white/[0.03] p-3.5 rounded-2xl text-white border border-white/[0.06] text-sm outline-none placeholder:text-[#334155] focus:border-primary/40 transition-colors"
                                placeholder={i18n.t("hub:list.hubNamePlaceholder")}
                                value={hubName}
                                onChange={e => setHubName(e.target.value)}
                            />
                        </div>

                        <div className="mb-5">
                            <label htmlFor="hub-description" className="block text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2">
                                {i18n.t("hub:list.description")}{' '}</label>
                            <textarea
                                id="hub-description"
                                className="w-full bg-white/[0.03] p-3.5 rounded-2xl text-white border border-white/[0.06] text-sm h-24 resize-none outline-none placeholder:text-[#334155] focus:border-primary/40 transition-colors"
                                placeholder={i18n.t("hub:list.descriptionPlaceholder")}
                                value={hubDescription}
                                onChange={e => setHubDescription(e.target.value)}
                            />
                        </div>

                        <div className="h-px bg-white/5 mb-5" />

                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2">{i18n.t("hub:list.privacy")}</p>
                        <div className="bg-white/[0.03] p-4 rounded-2xl border border-white/[0.06]">
                            <div className="flex flex-row items-center justify-between gap-3">
                                <div className="flex flex-row items-center gap-3 flex-1 min-w-0">
                                    <span
                                        className={cn(
                                            'w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center',
                                            hubIsPublic ? 'bg-emerald-500/10 text-primary' : 'bg-amber-500/10 text-warning',
                                        )}
                                    >
                                        {hubIsPublic ? <Globe size={18} /> : <Lock size={18} />}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-white font-bold text-sm">{hubIsPublic ? i18n.t("hub:list.publicHub") : i18n.t("hub:list.privateHub")}</p>
                                        <p className="text-slate-500 text-xs mt-0.5">
                                            {hubIsPublic ? i18n.t("hub:list.publicHint") : i18n.t("hub:list.privateHint")}
                                        </p>
                                    </div>
                                </div>
                                <Toggle
                                    value={hubIsPublic}
                                    onValueChange={setHubIsPublic}
                                    activeColor="#10B981"
                                    inactiveColor="#F59E0B"
                                    label={i18n.t("hub:list.publicHub")}
                                />
                            </div>
                        </div>

                        <Button type="submit" className="mt-6 w-full" loading={isCreating} disabled={!hubName.trim()}>
                            <span className="text-white font-bold">{i18n.t("hub:list.createHub")}</span>
                        </Button>
                    </form>
                </div>
            )}

            {/* Business-rule error modal (e.g. already owns a hub) */}
            <StatusModal
                visible={!!errorModal}
                onClose={() => setErrorModal(null)}
                type="error"
                title={errorModal?.title ?? ''}
                message={errorModal?.message ?? ''}
                buttonText={i18n.t("hub:list.gotIt")}
            />
        </div>
    );
}
