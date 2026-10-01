# Mobile feature comparison

Source reviewed: `C:/projects/turnir/mobile/gamehubz-mobile/src`.
The web uses the same backend routes and DTOs; browser presentation replaces React Native components.

## Added and connected

| Feature | Web behavior |
| --- | --- |
| Notification inbox | Bell and sidebar entry; action/update filters, cursor pagination, seen/read/read-all, optimistic counters, SignalR updates, destination links, retry/offline handling. Old account writes are discarded after logout. |
| Private tournaments | Create/edit visibility, resolve a six-digit code and preview the tournament, solo and team registration with the code, manager code copy/share/regeneration. Invitation links survive a login redirect. |
| Match ready check | Create/edit requirement and grace period, participant check-in, both players' status, server-adjusted countdown, card summaries and polling. Server decides expiry/no-show outcomes. |
| Match insights | Head-to-head history and opponent's recent form over five or ten matches, including last meeting and profile links. |
| Result verification | Create/edit requirement, verification records/device warnings/evidence, and result submission blocked while the required server verification is unavailable or incomplete. |
| Round series format | Existing Best-of controls now send the round format update, including reset to tournament defaults. Schedule failures and format failures are reported separately. |
| Exports | PDF options and CSV results; standings CSV offered for group, league and Swiss stages. |
| Hub ownership | Owner can transfer ownership to another member after confirmation; roster and permissions refresh. |
| Languages | Seven mobile resource sets and complete web-specific resources; translated screens, dialogs, errors, accessibility labels, FAQ and share cards. Language changes refresh labels without reloading. ISO country names and Serbian Latin dates follow the selected language. |

Existing web implementations of tournament formats/draws, participant swaps, teams and substitutions, series scoring, result approvals/disputes, scheduling/availability, admin help, chat, social profiles, evidence images/videos and sharing were retained.

## Device-specific differences

**User decision, 2026-09-30:** Do not implement browser push or browser biometric verification. Keep these recorded as differences from mobile; do not add them as part of follow-up web work unless the user explicitly changes this decision.

- Missing on web: background browser push notifications.
- Missing on web: performing the native, device-bound biometric result verification. Viewing its server status and honoring its result-reporting gate are already implemented.
- Native app update delivery remains specific to mobile.
- Authenticated end-to-end backend validation with real participants and a manager remains outstanding; this is a validation gap, not a newly identified missing UI feature.

The mobile biometric verification flow uses device-bound native secure storage, a biometric prompt and the server's challenge protocol. A browser cannot produce that mobile proof. The web shows the state and asks the participant to complete verification in the mobile app; it does not forge verification or relax the server gate.

Expo push registration and native app updates remain mobile-only. The web inbox and its live counters work while the site is open. Adding browser background push would require a separate Web Push backend contract.

## Validation

- `npm test`: 18 passing tests covering API payload contracts, notification links/counter ordering/account changes, private form round-trip, ready-check states, verification normalization, inbox rendering, complete web locale keys/interpolation, translated stats/export/FAQ rendering after language changes, country names and unchanged backend enums. All requests use a mock transport.
- `npm run audit:translations`: no remaining static UI strings found by the JSX/TypeScript translation audit.
- `npm run build`: TypeScript and production Vite build.
- Browser smoke checks: registration, language selection and narrow viewport layout without creating an account or submitting backend mutations. The translation update also checks login text, page titles and password visibility labels while switching Serbian → Spanish → Serbian without reloading.

Authenticated backend flows still need an end-to-end check with real tournament participants and a manager account. The endpoint-map comparison test skips when the sibling mobile repository is absent.
