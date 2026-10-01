/** @type {import('tailwindcss').Config} */
// Semantic tokens shared by the web components.
import { COLORS, TOKENS } from './src/lib/theme.js';

// `bg-card/50`, `border-ink/10`… need the alpha slot, so tokens are rgb(var(--x) / <alpha-value>).
const t = name => `rgb(var(${TOKENS[name]}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  // Dark theme is driven by <html data-theme="dark">, set by lib/themeMode.ts.
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        // Onest carries the interface; Big Shoulders sets page titles and names on the scoreboard.
        sans: ['Onest', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Big Shoulders Display"', 'Onest', 'system-ui', 'sans-serif'],
        // Figures (scores, counts, clocks): squarer and easier to read at a glance than the
        // condensed display face — a "1" never reads as an "I".
        figure: ['"Saira Semi Condensed"', 'Onest', 'system-ui', 'sans-serif'],
      },
      colors: {
        background: t('background'),
        'background-deep': t('backgroundDeep'),
        foreground: t('foreground'),

        // Ink: `text-ink` is the strongest text, ink-2…ink-5 step down to icon/disabled grey.
        // Use `bg-ink/5`, `border-ink/10` for tints and hairlines on any surface.
        ink: {
          DEFAULT: t('foreground'),
          2: t('ink2'),
          3: t('ink3'),
          4: t('ink4'),
          5: t('ink5'),
        },

        card: t('card'),
        'card-foreground': t('foreground'),
        'card-elevated': t('cardElevated'),

        popover: t('card'),
        'popover-foreground': t('foreground'),

        primary: t('primary'),
        'primary-bright': t('primaryBright'),
        'primary-foreground': t('primaryForeground'),
        mint: t('mint'),
        pine: t('pine'),

        secondary: t('backgroundDeep'),
        'secondary-foreground': t('ink2'),

        muted: t('backgroundDeep'),
        'muted-foreground': t('ink3'),

        accent: t('primary'),
        'accent-foreground': t('primaryForeground'),

        destructive: t('destructive'),
        'destructive-foreground': '#FFFFFF',
        success: t('primary'),
        'success-foreground': '#FFFFFF',
        live: t('live'),
        'live-foreground': '#FFFFFF',
        warning: t('warning'),
        highlight: t('highlight'),
        info: t('info'),
        team: t('team'),
        'team-foreground': t('teamForeground'),

        border: COLORS.border,
        'border-subtle': COLORS.borderSubtle,
        input: COLORS.input,
        ring: t('primary'),
      },
      borderRadius: {
        // Radius follows hierarchy: panels 12px (xl), controls 8px (lg), chips 6px (md).
        xl: '0.75rem',
        lg: '0.5rem',
        md: '0.375rem',
        sm: '0.25rem',
      },
      boxShadow: {
        panel: 'var(--shadow-panel)',
        float: 'var(--shadow-float)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.97)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'scale-in': 'scale-in 160ms ease-out',
        'slide-up': 'slide-up 200ms ease-out',
      },
    },
  },
  plugins: [],
};
