import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../navigation/Sidebar';
import { MobileTabBar } from '../navigation/MobileTabBar';
import { RouteFallback } from './RouteFallback';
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
    return (
        <BadgesProvider>
            <div className="min-h-screen bg-background">
                <Sidebar />
                <MobileTabBar />

                {/* Offsets: sidebar width from md, tab-bar height below it. */}
                <main className="md:pl-20 lg:pl-64 pb-[76px] md:pb-0 min-h-screen">
                    <div className="mx-auto w-full max-w-7xl">
                        {/* Inside the shell on purpose: a route chunk loading swaps only the
                            content, leaving the sidebar and tab bar on screen. */}
                        <Suspense fallback={<RouteFallback />}>
                            <Outlet />
                        </Suspense>
                    </div>
                </main>
            </div>
        </BadgesProvider>
    );
}
