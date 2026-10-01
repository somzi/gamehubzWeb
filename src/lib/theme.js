// Web palette. Every colour is a CSS custom property holding RGB channels, defined twice in
// src/index.css: the light theme (cool chalk surfaces, pine ink, emerald) on :root and the dark
// theme (deep navy surfaces, mint emerald) under [data-theme="dark"]. Switching the attribute on
// <html> re-colours the whole app — Tailwind classes and the inline styles below alike.
//
// tailwind.config.js builds its colour tokens from TOKENS; TS/TSX code imports COLORS for the
// places a class can't reach (inline styles, SVG fills). Plain JS so Node can load it for Tailwind.

/** Token name → CSS variable name. */
export const TOKENS = {
  background: '--bg',
  backgroundDeep: '--bg-deep',
  card: '--card',
  cardElevated: '--card-elevated',
  foreground: '--ink',
  ink2: '--ink-2',
  ink3: '--ink-3',
  ink4: '--ink-4',
  ink5: '--ink-5',
  primary: '--primary',
  primaryBright: '--primary-bright',
  primaryForeground: '--primary-fg',
  mint: '--mint',
  pine: '--pine',
  warning: '--warning',
  highlight: '--highlight',
  info: '--info',
  team: '--team',
  teamForeground: '--team-fg',
  destructive: '--destructive',
  live: '--live',
};

const v = name => `rgb(var(${TOKENS[name]}))`;

export const COLORS = {
  background: v('background'),
  backgroundDeep: v('backgroundDeep'),
  card: v('card'),
  cardElevated: v('cardElevated'),

  foreground: v('foreground'),
  ink2: v('ink2'),
  ink3: v('ink3'),
  ink4: v('ink4'),
  ink5: v('ink5'),

  // Legacy names kept for inline-style callers; they map onto the ink steps above.
  slate200: v('ink2'),
  slate300: v('ink2'),
  slate400: v('ink3'),
  slate500: v('ink4'),
  slate600: v('ink5'),
  slate700: v('ink5'),

  primary: v('primary'),
  primaryBright: v('primaryBright'),
  primaryForeground: v('primaryForeground'),
  mint: v('mint'),
  pine: v('pine'),
  warning: v('warning'),
  highlight: v('highlight'),
  info: v('info'),
  team: v('team'),
  teamForeground: v('teamForeground'),

  destructive: v('destructive'),
  live: v('live'),

  border: 'rgb(var(--ink) / 0.12)',
  borderSubtle: 'rgb(var(--ink) / 0.07)',
  input: 'rgb(var(--ink) / 0.03)',
};
