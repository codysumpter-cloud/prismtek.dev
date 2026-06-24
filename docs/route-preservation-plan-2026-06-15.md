# Route-Preserving Revamp Plan — 2026-06-15

The current website revamp must keep the production route shell intact.

## Required route preservation

The revamp must preserve these existing routes:

- `/`
- `/arcade-games`
- `/pixel-studio`
- `/community-center`
- `/memory-wall`
- `/mission-control-web`
- `/builder-studio`
- `/prism-creatures`
- `/my-account`
- `/school-safe`
- `/student-safety`
- `/projects`
- `/services`
- `/downloads`
- `/links` redirect
- `/contact-me`
- `/build-log`
- `/prism-agent`
- `/pixel-arcade` alias
- `/play/:slug`
- `*` not-found route

## Implementation rule

Use the existing `App.tsx` shell as the source of truth for routes, layout, Builder Studio draft loading, redirects, and not-found behavior.

Buddy/current-project work should be folded into the existing shell through content/data/page updates. A replacement shell is only acceptable if it preserves every route listed above and passes `npm run check`, `npm test`, and `npm run build`.

## Current PR risk

The draft branch originally introduced a compact replacement shell. That shell is useful as a prototype for the new home/Buddy/current-project direction, but it should not be the merge path until route parity is restored.
