# GameHubz Web

Web version of the GameHubz mobile app. Same backend, same design language.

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

## Layout

```
src/
  assets/      images copied from the mobile app
  components/  ui/ (Button, Input…) and modals/
  context/     AuthContext
  lib/         api.ts, theme.js, storage.ts, utils.ts
  pages/       one file per screen
  routes/      auth guards
  types/       shared API types
```
