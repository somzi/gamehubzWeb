/** @type {import('tailwindcss').Config} */
// Token names are a 1:1 copy of the mobile app's tailwind.config.js so screens can be
// ported across with their className strings untouched.
import { COLORS } from './src/lib/theme.js';

export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Background colors - matching premium profile design
        background: COLORS.background,
        'background-deep': COLORS.backgroundDeep,
        foreground: COLORS.foreground, // Slate-50

        // Card colors
        card: COLORS.card,
        'card-foreground': COLORS.foreground,
        'card-elevated': COLORS.cardElevated,

        // Popover
        popover: COLORS.card,
        'popover-foreground': COLORS.foreground,

        // Primary - Emerald (matching premium design)
        primary: COLORS.primary,
        'primary-bright': COLORS.primaryBright,
        'primary-foreground': COLORS.primaryForeground,

        // Secondary
        secondary: COLORS.cardElevated,
        'secondary-foreground': '#F1F5F9',

        // Muted
        muted: COLORS.cardElevated,
        'muted-foreground': COLORS.slate400, // Slate-400

        // Accent - Emerald/Teal
        accent: COLORS.primary,
        'accent-foreground': COLORS.primaryForeground,

        // Status colors
        destructive: COLORS.destructive,
        'destructive-foreground': COLORS.foreground,
        success: COLORS.primary,
        'success-foreground': COLORS.foreground,
        live: COLORS.live,
        'live-foreground': COLORS.foreground,
        warning: COLORS.warning,
        highlight: COLORS.highlight,
        info: COLORS.info,
        team: COLORS.team,
        'team-foreground': COLORS.teamForeground,

        // Border and input
        border: COLORS.border,
        'border-subtle': COLORS.borderSubtle,
        input: COLORS.input,
        ring: COLORS.primary,
      },
      borderRadius: {
        lg: '0.75rem',
        md: '0.5rem',
        sm: '0.25rem',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.95)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        // Web stand-in for the mobile screens' `animate-slide-up` entrance (bottom sheets and
        // the tournament-details content block).
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'scale-in': 'scale-in 150ms ease-out',
        'slide-up': 'slide-up 200ms ease-out',
      },
    },
  },
  plugins: [],
};
