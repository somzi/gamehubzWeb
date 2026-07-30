import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import { AppShell } from './components/layout/AppShell';
import { RouteFallback } from './components/layout/RouteFallback';
import { ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute';

/**
 * Route table. Paths mirror the mobile deep-link config in gamehubz-mobile/App.tsx
 * (home, tournaments, hubs, social, profile, tournament/:id, hub/:id, player/:id,
 * chat/:chatId, team/:teamId) so share links resolve the same on both platforms.
 *
 * Everything under the <AppShell> element renders inside the sidebar / tab-bar chrome.
 *
 * Only LoginPage is eager: it is the first thing a signed-out visitor paints, and everything
 * else is behind either a click or an auth check. The rest is lazy so that first paint stops
 * carrying the tournament bracket, the match modal and the draw picker — together the bulk of
 * the bundle — before the user has even signed in. AppShell renders the Suspense boundary, so
 * the sidebar stays put while a route chunk arrives.
 */
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const ChangePasswordPage = lazy(() => import('./pages/ChangePasswordPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const HubsPage = lazy(() => import('./pages/HubsPage'));
const TournamentsPage = lazy(() => import('./pages/TournamentsPage'));
const TournamentDetailsPage = lazy(() => import('./pages/TournamentDetailsPage'));
const ManageTournamentPage = lazy(() => import('./pages/ManageTournamentPage'));
const HubProfilePage = lazy(() => import('./pages/HubProfilePage'));
const ManageHubPage = lazy(() => import('./pages/ManageHubPage'));
const HubMembersPage = lazy(() => import('./pages/HubMembersPage'));
const ManageHubSocialsPage = lazy(() => import('./pages/ManageHubSocialsPage'));
const ManageHubDiscordPage = lazy(() => import('./pages/ManageHubDiscordPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SocialPage = lazy(() => import('./pages/SocialPage'));
const DirectChatPage = lazy(() => import('./pages/DirectChatPage'));
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage'));

export default function App() {
  return (
    // Outer boundary covers the signed-out routes and the 404, which render outside AppShell
    // (the signed-in ones hit AppShell's nearer boundary first and keep the sidebar).
    <Suspense fallback={<RouteFallback />}>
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
        <Route path="/home" element={<HomePage />} />
        <Route path="/tournaments" element={<TournamentsPage />} />
        <Route path="/hubs" element={<HubsPage />} />
        <Route path="/social" element={<SocialPage />} />
        <Route path="/profile" element={<ProfilePage />} />

        {/* Detail screens — same paths as the mobile share/deep links */}
        <Route path="/tournament/:id" element={<TournamentDetailsPage />} />
        {/* Organizer console — the gear in the tournament header points here. */}
        <Route path="/tournament/:id/manage" element={<ManageTournamentPage />} />
        <Route path="/hub/:id" element={<HubProfilePage />} />
        {/* Hub administration. Mobile passes hubId as a route param and reaches these screens
            only through ManageHub; here they are real paths, so each one is linkable. */}
        <Route path="/hub/:id/manage" element={<ManageHubPage />} />
        <Route path="/hub/:id/members" element={<HubMembersPage />} />
        <Route path="/hub/:id/socials" element={<ManageHubSocialsPage />} />
        <Route path="/hub/:id/discord" element={<ManageHubDiscordPage />} />
        <Route path="/player/:id" element={<PlaceholderPage title="Player" mobileScreen="src/screens/PlayerProfileScreen.tsx" />} />
        {/* /chat/with/:otherUserId resolves-or-creates the chat first — it must be declared before
            /chat/:chatId so "with" isn't swallowed as a chat id. */}
        <Route path="/chat/with/:otherUserId" element={<DirectChatPage />} />
        <Route path="/chat/:chatId" element={<DirectChatPage />} />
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
    </Suspense>
  );
}

function UserRedirect() {
  const { id } = useParams();
  return <Navigate to={`/player/${id}`} replace />;
}
