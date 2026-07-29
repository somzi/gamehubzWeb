import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Gate for authenticated-only routes — the web equivalent of RootNavigator's auth branch. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
    const { isAuthenticated, isBootstrapping } = useAuth();
    const location = useLocation();

    // Don't bounce to /login before the stored session has been read back, or a
    // hard refresh on a deep link would always land on the login screen.
    if (isBootstrapping) return null;

    if (!isAuthenticated) {
        return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    }

    return <>{children}</>;
}

/** Inverse gate: keeps a signed-in user off /login, /register and the reset flow. */
export function PublicOnlyRoute({ children }: { children: ReactNode }) {
    const { isAuthenticated, isBootstrapping } = useAuth();

    if (isBootstrapping) return null;
    if (isAuthenticated) return <Navigate to="/home" replace />;

    return <>{children}</>;
}
