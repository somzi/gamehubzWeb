// Types for theme.js. The palette itself lives in plain JS so the tailwind config
// (loaded by Node, not by the TS compiler) can import the same object. Every value is a CSS
// colour string backed by a theme variable, e.g. `rgb(var(--primary))`.
export declare const TOKENS: Record<string, string>;
export declare const COLORS: {
  background: string;
  backgroundDeep: string;
  card: string;
  cardElevated: string;
  foreground: string;
  ink2: string;
  ink3: string;
  ink4: string;
  ink5: string;
  slate200: string;
  slate300: string;
  slate400: string;
  slate500: string;
  slate600: string;
  slate700: string;
  primary: string;
  primaryBright: string;
  primaryForeground: string;
  mint: string;
  pine: string;
  warning: string;
  highlight: string;
  info: string;
  team: string;
  teamForeground: string;
  destructive: string;
  live: string;
  border: string;
  borderSubtle: string;
  input: string;
};
