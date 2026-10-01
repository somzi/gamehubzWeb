# GameHubz Web

Web version of GameHubz. Shared backend and features, with a dedicated desktop design.

Feature coverage and intentionally deferred mobile differences are recorded in [the mobile comparison](docs/mobile-parity.md). Browser push and biometric verification are deferred by user decision.

See [web design](docs/web-design.md) for layout, interaction and accessibility decisions.

## Sibling projects

| What | Where |
| --- | --- |
| Mobile app (design + API source of truth) | `../../mobile/gamehubz-mobile` |
| Backend (.NET) | `../../b/gamehubzBackend` — dev on `http://localhost:5057` |
| Old Lovable prototype | `../../lovable/gamehubz` |

## Stack

Vite · React 19 · TypeScript · Tailwind CSS 3 · react-router · TanStack Query · axios · lucide-react

## Running it

```bash
npm install
npm run dev
```

The dev server listens on <http://localhost:5173> and talks to `http://localhost:5057` by
default. To point it elsewhere (e.g. the live backend, or a LAN IP so a phone on the same
network can reach it), copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`.

Production builds default to `https://codespheresolutions.dev`.

## Porting rules

The mobile app is the source of truth for both design and the API contract:

- `src/lib/api.ts` — the `ENDPOINTS` map is a **verbatim copy** of the mobile one. When the
  mobile file changes, re-sync this one; never invent a route.
- `src/lib/theme.js` — the palette, copied from the mobile `theme.js`. `tailwind.config.js`
  builds the same token names (`bg-card`, `text-primary`, `border-border`, …) so a ported
  screen keeps its className strings.
- Before writing a page, read the matching screen in
  `../../mobile/gamehubz-mobile/src/screens/` and port it rather than designing from scratch.

Mobile-only pieces get web equivalents rather than direct ports:

| Mobile | Web |
| --- | --- |
| `expo-secure-store` | `localStorage` (`src/lib/storage.ts`) |
| React Navigation stack/tabs | react-router routes (`src/App.tsx`) |
| `expo-notifications` push | dropped for now (Web Push is a later decision) |
| Ionicons | lucide-react |
| `FlatList` `onEndReached` | `useInfiniteScroll` sentinel (`src/hooks/useInfiniteScroll.ts`) |
| `Alert.alert` confirmations | `ConfirmationModal` |
| `RefreshControl` pull-to-refresh | an explicit refresh button |
| `expo-image-picker` | hidden `<input type="file">` |
| RN `WebView` stream player | `<iframe>` (Twitch/YouTube/Kick) or `<video>` + hls.js (HLS) |
| `expo-file-system` + `Sharing` download | authenticated blob + `<a download>` (`src/lib/download.ts`) |

## Two things that bite

**A query that can't reach the network reports `fetchStatus: 'paused'`, not `'error'`.**
react-query parks it and resumes when the connection returns. Any full-screen loading state
must check `paused` *before* `isPending`, or it spins forever with no explanation. See
`src/pages/HubsPage.tsx` and the `TabList` component in `src/pages/ProfilePage.tsx`.

**Every route except the login page is `lazy()`-loaded** (`src/App.tsx`). Adding a static
import for a page there puts it back in the initial bundle — the tournament details page and
the match modal alone are ~245 kB, and a signed-out visitor should not download them. The
Suspense boundary lives in `AppShell` so the sidebar survives a chunk load.

**Never trust `video.canPlayType` for HLS.** Chromium returns the truthy `"maybe"` for
`application/vnd.apple.mpegurl` and then fails to play it. `src/components/match/HlsVideo.tsx`
therefore prefers hls.js whenever MSE exists and only falls back to the native element when it
doesn't (iOS Safari). hls.js is a lazy `import()`, so it lands in its own chunk — that chunk trips
the 500 kB build warning on purpose; it is third-party, unshrinkable and only fetched when someone
presses play on a replay.

Backend timestamps always carry an explicit `Z` (`UtcDateTimeJsonConverter` is registered for
both controllers and SignalR), so `new Date(value)` is safe; `parseUtcDate` is a no-op belt
for values that somehow arrive without it.

## Crash handling, titles, deep links

**Two error boundaries** (`src/components/ErrorBoundary.tsx`, ported from the mobile one). The
root one is mounted in `main.tsx` *above* `QueryClientProvider`, `BrowserRouter` and
`AuthProvider` — a throw from any of those has to land somewhere, and a boundary nested inside
them would go down with them. The second is in `AppShell` around the route `<Outlet />`, so one
broken page costs the user that page and not the navigation they need to get away from it. It
carries `resetKey={location.pathname}`: a boundary never clears itself, so without it a crashed
page would keep its fallback mounted while the user clicked around the sidebar and nothing else
ever rendered. `resetKey` rather than `key` because a key would remount the healthy subtree on
every navigation too, discarding page state whenever a route param changed. Neither boundary
catches errors from event handlers, timers or rejected promises —
React boundaries can't; async failures are react-query's job and are surfaced per screen.

**`useDocumentTitle(title)`** (`src/hooks/useDocumentTitle.ts`) — one `useEffect`, no dependency.
Every page calls it; data-driven pages pass the entity name with a static fallback
(`tournament?.name ?? 'Tournament'`) so the tab doesn't flicker while the query resolves. It
resets to the bare app name on unmount, so a page that forgets to call it reads generic rather
than inheriting the previous page's title.

**Deep-link query params** on `/tournament/:id`, the web form of the route params a push
notification passes on mobile (`focusMatchId` / `focusTeamMatchId` / `focusMatchTab` /
`focusTeamId` / `openAdminHelp`):

| Link | Opens |
| --- | --- |
| `?match=<matchId>&tab=chat` | the match modal, on `chat` (default) or `match` |
| `?teamMatch=<teamMatchId>` | the Team-vs-Team tie overview |
| `?team=<teamId>` | Teams → Open, that team expanded (where `/team/:teamId` redirects) |
| `?adminHelp=1` | the organizer's help-request inbox |

They are read once on mount and then **stripped** with `replace`, exactly as mobile clears its
params: otherwise closing the modal and hitting refresh or Back re-opens it and the user is
trapped. Ids and tab names only — nothing user-identifying belongs in a query string, which is
why the reset-password flow carries the email in router state instead.

## Deploying

`npm run build` writes a static `dist/`. Three things the host has to get right:

**1. The SPA fallback — the one that breaks first.** `BrowserRouter` means `/tournament/<id>` is
a URL a user can paste, bookmark or be sent, but there is no such file in `dist/`. Unless the host
serves `index.html` for unknown paths, every deep link 404s. In-app navigation keeps working
regardless, which is exactly why this survives testing and fails on the first shared link.

| Host | Rule |
| --- | --- |
| nginx | `try_files $uri $uri/ /index.html;` — ready to use in [`deploy/nginx.conf`](deploy/nginx.conf) |
| Caddy | `try_files {path} /index.html` (or just `handle { file_server }` after `try_files`) |
| Apache | `FallbackResource /index.html` |
| IIS | URL Rewrite: match `.*`, condition "is not a file/directory" → rewrite to `/index.html` |
| Netlify | `public/_redirects`: `/*  /index.html  200` |
| Vercel | `vercel.json`: `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` |
| Cloudflare Pages | automatic (an SPA project serves `index.html` for unmatched routes) |
| GitHub Pages | no rewrite support — needs the `404.html` copy trick |

The repo ships the nginx variant because the backend already deploys as Docker
(`gamehubzBackend/docker-compose.yml` + `GameHubz.Api/Dockerfile`) and
`share.codespheresolutions.dev` implies a reverse proxy on the same host. The root
[`Dockerfile`](Dockerfile) builds the app and serves it from `nginx:alpine` with that config, so
it drops into the same compose stack:

```yaml
  gamehubz.web:
    build:
      context: ../../web/gamehubzWeb
      args:
        VITE_API_BASE_URL: https://codespheresolutions.dev
        VITE_PUBLIC_ORIGIN: https://app.codespheresolutions.dev
    ports:
      - "8090:80"
```

Alongside the fallback, cache `assets/*` hard (Vite fingerprints every file there, including the
lazy route chunks and hls.js) and `index.html` not at all — a cached `index.html` pins users to
the previous deploy's bundle names. `deploy/nginx.conf` does both.

**2. `VITE_API_BASE_URL`.** Baked in at build time, not read at runtime — changing it means a
rebuild, not a restart. Defaults live in [`src/lib/api.ts`](src/lib/api.ts):
`http://localhost:5057` in dev, `https://codespheresolutions.dev` in a build. Set it explicitly if
the API moves. `VITE_PUBLIC_ORIGIN` (this app's own origin) only feeds the OpenGraph tags below.

**3. CORS is already handled.** `GameHubz.Api/Program.cs` registers an `AllowAll` policy
(`AllowAnyOrigin` / `AllowAnyMethod` / `AllowAnyHeader`) and applies it in the pipeline, so the web
app can be served from any origin without a backend change. Note this rules out cookie auth from a
third-party origin — `AllowAnyOrigin` and credentials are mutually exclusive — but this app sends
a bearer token from `localStorage`, so nothing here depends on that.

## Social previews

Share links point at `/tournament/:id`, and **a Discord or X unfurl of one shows a generic
GameHubz card, not the tournament.** That is a property of the architecture, not an oversight: a
crawler that fetches the URL is served `index.html`, an empty `<div id="root">` and a script it
will never run. `index.html` therefore carries honest generic OpenGraph/Twitter tags (title,
description, `/og-image.png`, absolute URLs built from `VITE_PUBLIC_ORIGIN` by the small
`transformIndexHtml` plugin in `vite.config.ts`). `public/og-image.png` is the 330×330 app logo, so
the card renders as a small square; dropping a 1200×630 artwork in its place and switching
`twitter:card` to `summary_large_image` is the whole upgrade to a wide card.

Per-item previews would need one of these, in ascending cost:

1. **Point share links at the backend's share site — already built, ~an hour's work.**
   `GameHubz.Api/Controllers/ShareController.cs` serves real server-rendered OG pages for
   `/tournament/{id}`, `/hub/{id}`, `/user/{id}` and `/team/{id}` at
   `share.codespheresolutions.dev`, with the entity's own name, stats and image, plus ShareLog
   analytics. `src/lib/share.ts` deliberately points at `window.location.origin` instead, because a
   web user who follows the link should land in the app, not on an app-install page. Fixing that
   properly means teaching the share page to send desktop browsers on to the web app — a backend
   change, not a web one, and the only option here that yields correct per-tournament unfurls
   without new infrastructure.
2. **Prerendering** (`vite-plugin-prerender`, `react-snap`) — only works for pages known at build
   time. Tournaments are created continuously, so this cannot cover them.
3. **Crawler-aware rewrite at the edge.** A rule that routes known bot user-agents to a
   meta-rendering endpoint and everyone else to `index.html`. Cheap in nginx, but adds a
   user-agent branch to production traffic and a second thing to keep in sync.
4. **Server-side rendering** (Next.js / Remix / a Vite SSR entry). Correct, and by far the largest
   change: a Node process in front of the static host, and every screen re-checked for
   `window`/`localStorage` access during render — `AuthContext` reads `localStorage` on mount today.

Nothing here is blocking; the generic card is accurate, just not specific.

## Layout

```
src/
  assets/      images copied from the mobile app
  components/  ui/ (Button, Input…), modals/ and ErrorBoundary.tsx
  context/     AuthContext
  hooks/       useDocumentTitle, useInfiniteScroll, per-screen query hooks
  lib/         api.ts, theme.js, storage.ts, utils.ts
  pages/       one file per screen
  routes/      auth guards
  types/       shared API types
deploy/        nginx.conf (SPA fallback) — see Deploying
Dockerfile     build + serve via nginx
```
