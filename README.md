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
