import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Where this app is served from in the environment being built. Only the OpenGraph tags in
// index.html use it: og:image and og:url have to be absolute, and a crawler resolving a relative
// one is not something to rely on. Falls back to the domain the API already lives on.
//
// This is NOT the API origin — that is VITE_API_BASE_URL, read at runtime in src/lib/api.ts.
const DEFAULT_PUBLIC_ORIGIN = 'https://codespheresolutions.dev';

export default defineConfig(({ mode }) => {
  // '' prefix: read every var, not just VITE_-prefixed ones, so CI can export PUBLIC_ORIGIN too.
  const env = loadEnv(mode, process.cwd(), '');
  const publicOrigin = (env.VITE_PUBLIC_ORIGIN || DEFAULT_PUBLIC_ORIGIN).replace(/\/+$/, '');

  return {
    plugins: [
      react(),
      {
        // Vite's own `%VITE_FOO%` substitution leaves the literal `%VITE_FOO%` in the output when
        // the var is unset, which would ship a broken og:image URL. Doing it here keeps the
        // fallback above in one place.
        name: 'gamehubz-public-origin',
        transformIndexHtml: (html: string) => html.split('%PUBLIC_ORIGIN%').join(publicOrigin),
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      host: true,
    },
  };
});
