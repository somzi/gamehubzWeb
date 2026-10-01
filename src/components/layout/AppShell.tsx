import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../navigation/Sidebar';
import { MobileTabBar } from '../navigation/MobileTabBar';
import { RouteFallback } from './RouteFallback';
import { ErrorBoundary } from '../ErrorBoundary';
import { NotificationsProvider } from '../../context/NotificationsContext';
import { BadgesProvider } from '../../context/BadgesContext';
import { WorkspaceHeader } from './WorkspaceHeader';
import { useTranslation } from 'react-i18next';
import { DialogAccessibility } from './DialogAccessibility';

/**
 * Chrome for every signed-in route: sidebar from `md` up, the mobile app's bottom tab bar
 * below it. Content sits in a max-width column that grows on wide screens — the sections
 * themselves decide how many columns to lay out inside it.
 *
 * BadgesProvider lives here (not at the app root) so its queries and SignalR connection
 * only exist while the user is signed in and looking at the app.
 */
export function AppShell() {
    const { t } = useTranslation('web');
    const location = useLocation();

    return (
        <BadgesProvider>
        <NotificationsProvider>
            <div className="min-h-screen bg-background">
                <DialogAccessibility />
                <a href="#main-content" className="fixed left-4 top-4 z-[100] -translate-y-24 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground focus:translate-y-0">{t('redesign.skip')}</a>
                <Sidebar />
                <MobileTabBar />

                {/* Offsets: sidebar width from md, tab-bar height below it. */}
                <main id="main-content" tabIndex={-1} className="md:pl-[72px] lg:pl-[248px] pb-[76px] md:pb-0 min-h-screen outline-none">
                    <WorkspaceHeader />
                    {/* 7xl (1280px) is a comfortable reading width, but on a 1080p-and-wider
                        monitor it leaves ~400px of the viewport empty either side. Above 2xl the
                        column grows so the card grids get an extra column rather than fatter
                        cards — see the `2xl:grid-cols-*` steps on the list pages. */}
                    <div className="mx-auto w-full max-w-[1480px]">
                        {/* Inside the shell on purpose: a route chunk loading swaps only the
                            content, leaving the sidebar and tab bar on screen.

                            The error boundary sits here for the same reason — one page throwing
                            should cost the user that page, not the navigation they need to get
                            away from it. The root boundary in main.tsx still backstops anything
                            thrown by the chrome itself.

                            `resetKey` is load-bearing: a boundary never clears on its own, so
                            without it a crashed page would keep its fallback mounted while the
                            user clicked around the sidebar and nothing else ever rendered.
                            Navigating away is the second way out, alongside "Try again". */}
                        <ErrorBoundary variant="route" resetKey={location.pathname}>
                            <Suspense fallback={<RouteFallback />}>
                                <Outlet />
                            </Suspense>
                        </ErrorBoundary>
                    </div>
                </main>
            </div>
        </NotificationsProvider>
        </BadgesProvider>
    );
}
