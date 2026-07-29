import { Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import PlaceholderPage from './pages/PlaceholderPage';
import { ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute';

/**
 * Route table. Paths mirror the mobile deep-link config in gamehubz-mobile/App.tsx
 * (home, tournaments, hubs, social, profile, tournament/:id, hub/:id, player/:id,
 * chat/:chatId, team/:teamId) so share links resolve the same on both platforms.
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
            <PlaceholderPage title="Register" mobileScreen="src/screens/RegisterScreen.tsx" />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <PlaceholderPage title="Forgot Password" mobileScreen="src/screens/ForgotPasswordScreen.tsx" />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <PublicOnlyRoute>
            <PlaceholderPage title="Reset Password" mobileScreen="src/screens/ResetPasswordScreen.tsx" />
          </PublicOnlyRoute>
        }
      />

      {/* ── Main tabs ── */}
      <Route
        path="/home"
        element={
          <ProtectedRoute>
            <PlaceholderPage title="Home" mobileScreen="src/screens/HomeScreen.tsx" />
          </ProtectedRoute>
        }
      />

      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route path="*" element={<PlaceholderPage title="Page not found" />} />
    </Routes>
  );
}
