import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import PlaceholderPage from './pages/PlaceholderPage';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute';

/**
 * Route table. Paths mirror the mobile deep-link config in gamehubz-mobile/App.tsx
 * (home, tournaments, hubs, social, profile, tournament/:id, hub/:id, player/:id,
 * chat/:chatId, team/:teamId) so share links resolve the same on both platforms.
 *
 * Everything under the <AppShell> element renders inside the sidebar / tab-bar chrome.
 */
export default function App() {
  return (
    <Routes>
      {/* ── Auth ── */}
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <PublicOnlyRoute>
            <ResetPasswordPage />
          </PublicOnlyRoute>
        }
      />

      {/* ── Signed-in app ── */}
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        {/* Main sections */}
        <Route path="/home" element={<PlaceholderPage title="Home" mobileScreen="src/screens/HomeScreen.tsx" />} />
        <Route path="/tournaments" element={<PlaceholderPage title="Tournaments" mobileScreen="src/screens/TournamentsScreen.tsx" />} />
        <Route path="/hubs" element={<PlaceholderPage title="Hubs" mobileScreen="src/screens/HubsScreen.tsx" />} />
        <Route path="/social" element={<PlaceholderPage title="Social" mobileScreen="src/screens/SocialScreen.tsx" />} />
        <Route path="/profile" element={<PlaceholderPage title="Profile" mobileScreen="src/screens/ProfileScreen.tsx" />} />

        {/* Detail screens — same paths as the mobile share/deep links */}
        <Route path="/tournament/:id" element={<PlaceholderPage title="Tournament" mobileScreen="src/screens/TournamentDetailsScreen.tsx" />} />
        <Route path="/hub/:id" element={<PlaceholderPage title="Hub" mobileScreen="src/screens/HubProfileScreen.tsx" />} />
        <Route path="/player/:id" element={<PlaceholderPage title="Player" mobileScreen="src/screens/PlayerProfileScreen.tsx" />} />
        <Route path="/chat/:chatId" element={<PlaceholderPage title="Chat" mobileScreen="src/screens/DirectChatScreen.tsx" />} />
        <Route path="/team/:teamId" element={<PlaceholderPage title="Team" mobileScreen="src/screens/TeamRedirectScreen.tsx" />} />
        <Route path="/my-matches" element={<PlaceholderPage title="My Matches" mobileScreen="src/screens/MyMatchesScreen.tsx" />} />

        {/* Account */}
        <Route path="/settings" element={<PlaceholderPage title="Settings" mobileScreen="src/screens/SettingsScreen.tsx" />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />
      </Route>

      {/* Share links use /user/:id for player profiles; the in-app route is /player/:id. */}
      <Route path="/user/:id" element={<UserRedirect />} />

      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route path="*" element={<PlaceholderPage title="Page not found" />} />
    </Routes>
  );
}

function UserRedirect() {
  const { id } = useParams();
  return <Navigate to={`/player/${id}`} replace />;
}
