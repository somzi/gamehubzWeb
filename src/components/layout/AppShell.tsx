import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../navigation/Sidebar';
import { MobileTabBar } from '../navigation/MobileTabBar';
import { RouteFallback } from './RouteFallback';
import { ErrorBoundary } from '../ErrorBoundary';
import { BadgesProvider } from '../../context/BadgesContext';

/**
 * Chrome for every signed-in route: sidebar from `md` up, the mobile app's bottom tab bar
 * below it. Content sits in a max-width column that grows on wide screens — the sections
 * themselves decide how many columns to lay out inside it.
 *
 * BadgesProvider lives here (not at the app root) so its queries and SignalR connection
 * only exist while the user is signed in and looking at the app.
 */
export function AppShell() {
    const location = useLocation();

    return (
        <BadgesProvider>
            <div className="min-h-screen bg-background">
                <Sidebar />
                <MobileTabBar />

                {/* Offsets: sidebar width from md, tab-bar height below it. */}
                <main className="md:pl-20 lg:pl-64 pb-[76px] md:pb-0 min-h-screen">
                    <div className="mx-auto w-full max-w-7xl">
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
        </BadgesProvider>
    );
}
