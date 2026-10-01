import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// i18n initialises synchronously with the stored language, so it must be imported before anything
// that renders text.
import './i18n';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { applyThemeMode } from './lib/themeMode';

// index.html already set the theme before paint; this keeps the meta theme-color in step too.
applyThemeMode();

// Mirrors the mobile query defaults (gamehubz-mobile/App.tsx) so a screen ported over
// behaves the same. refetchOnWindowFocus stays on here — unlike a phone app, tabbing
// back to a browser tab after minutes away should repaint with fresh data.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 24 * 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});

// ErrorBoundary sits ABOVE the providers, exactly where gamehubz-mobile/App.tsx puts it: a
// throw from QueryClientProvider, BrowserRouter or AuthProvider itself has to land somewhere,
// and a boundary nested inside them would go down with them. On the web the stakes are higher
// than on mobile — an uncaught render error unmounts the tree and leaves a blank white page
// with no restart affordance at all.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
