import { useTranslation } from 'react-i18next';
import i18n from './i18n';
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
const PlayerProfilePage = lazy(() => import('./pages/PlayerProfilePage'));
const MyMatchesPage = lazy(() => import('./pages/MyMatchesPage'));
const TeamDashboardPage = lazy(() => import('./pages/TeamDashboardPage'));
const TeamRedirectPage = lazy(() => import('./pages/TeamRedirectPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const UpdateProfilePage = lazy(() => import('./pages/UpdateProfilePage'));
const ManageUserSocialsPage = lazy(() => import('./pages/ManageUserSocialsPage'));
// The three support screens share one mobile file and one chunk here; each route picks its
// named export rather than each getting its own module.
const HelpCenterPage = lazy(() => import('./pages/SupportPages').then(m => ({ default: m.HelpCenterPage })));
const ContactUsPage = lazy(() => import('./pages/SupportPages').then(m => ({ default: m.ContactUsPage })));
const AboutUsPage = lazy(() => import('./pages/SupportPages').then(m => ({ default: m.AboutUsPage })));
const SocialPage = lazy(() => import('./pages/SocialPage'));
const DirectChatPage = lazy(() => import('./pages/DirectChatPage'));
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage'));

export default function App() {
    useTranslation();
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
        <Route path="/player/:id" element={<PlayerProfilePage />} />
        {/* /chat/with/:otherUserId resolves-or-creates the chat first — it must be declared before
            /chat/:chatId so "with" isn't swallowed as a chat id. */}
        <Route path="/chat/with/:otherUserId" element={<DirectChatPage />} />
        <Route path="/chat/:chatId" element={<DirectChatPage />} />
        {/* A shared /team/:teamId link resolves to its tournament; the dashboard itself lives
            under the tournament, which is where mobile passes the tournamentId from. */}
        <Route path="/team/:teamId" element={<TeamRedirectPage />} />
        <Route path="/tournament/:id/team" element={<TeamDashboardPage />} />
        <Route path="/my-matches" element={<MyMatchesPage />} />

        {/* Account */}
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        {/* Mobile reaches these only through Settings; here they are real paths, so each is linkable. */}
        <Route path="/settings/profile" element={<UpdateProfilePage />} />
        <Route path="/settings/socials" element={<ManageUserSocialsPage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />

        {/* Support */}
        <Route path="/help" element={<HelpCenterPage />} />
        <Route path="/contact" element={<ContactUsPage />} />
        <Route path="/about" element={<AboutUsPage />} />
      </Route>

      {/* Share links use /user/:id for player profiles; the in-app route is /player/:id. */}
      <Route path="/user/:id" element={<UserRedirect />} />

      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route path="*" element={<PlaceholderPage title={i18n.t("common:app.notFoundTitle")} />} />
    </Routes>
    </Suspense>
  );
}

function UserRedirect() {
    useTranslation();
  const { id } = useParams();
  return <Navigate to={`/player/${id}`} replace />;
}
