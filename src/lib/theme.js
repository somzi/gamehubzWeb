// Web palette: quiet graphite surfaces, high-contrast type and an emerald brand accent.
// tailwind.config.js imports this file for the className tokens; TS/TSX code imports
// COLORS for the places a class can't reach (inline SVG fills, gradient stops, canvas).
// Plain JS (no TS) so the tailwind config — which Node loads directly — can require it.
export const COLORS = {
  // Surfaces
  background: '#101214',
  backgroundDeep: '#0B0D0F',
  card: '#181B1F',
  cardElevated: '#22262C',

  // Text
  foreground: '#F8FAFC',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8', // muted-foreground
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',

  // Brand / accents
  primary: '#5DE4AD',
  primaryBright: '#34D399', // active-state emerald (PremiumTabs)
  primaryForeground: '#09241B',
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
