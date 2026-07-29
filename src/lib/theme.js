// Single source of truth for the app palette — ported verbatim from the mobile app
// (gamehubz-mobile/src/lib/theme.js) so web and mobile can never drift apart.
// tailwind.config.js imports this file for the className tokens; TS/TSX code imports
// COLORS for the places a class can't reach (inline SVG fills, gradient stops, canvas).
// Plain JS (no TS) so the tailwind config — which Node loads directly — can require it.
export const COLORS = {
  // Surfaces
  background: '#0F172A',
  backgroundDeep: '#0B1120', // tab bar, chat composer, darkest chrome
  card: '#131B2E',
  cardElevated: '#1E293B',

  // Text
  foreground: '#F8FAFC',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8', // muted-foreground
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',

  // Brand / accents
  primary: '#10B981',
  primaryBright: '#34D399', // active-state emerald (PremiumTabs)
  primaryForeground: '#0F172A',
  warning: '#F59E0B', // "needs attention", admin-help
  highlight: '#A78BFA', // highlights / feed accents
  info: '#818CF8', // tournaments accent
  team: '#00E5A0', // team-tournament accent (dashboard, registration)
  teamForeground: '#06251D',

  // Status
  destructive: '#EF4444',
  live: '#F43F5E',

  // Lines & inputs
  border: 'rgba(255, 255, 255, 0.1)',
  borderSubtle: 'rgba(255, 255, 255, 0.05)',
  input: 'rgba(255, 255, 255, 0.05)',
};
