# PR Review Note — Current Site Revamp

This PR is a content-first revamp lane for Prismtek.

## Landed in this branch

- Current-project inventory data.
- Buddy Chat route wrapper around the existing chat implementation.
- Route-preserving `App.tsx` fold-in, keeping the existing production route map and Builder Studio draft loading.
- Projects page rebuilt around current work lanes.
- Downloads reordered around Prismtek Apps, BUAP, and current source/package reality.
- Services refreshed around browser products, games, Pixel Studio, Buddy workflows, and local support.
- Contact refreshed around Buddy-first discovery and structured project intake.
- Full page audit.
- Route-preservation plan.
- Upgrade and rollback notes.

## Route coverage preserved

The branch keeps these public routes wired through the existing shell:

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
- `/links`
- `/contact-me`
- `/build-log`
- `/prism-agent`
- `/pixel-arcade`
- `/play/:slug`
- `*`

## Latest connector verification

- Compared `codex/site-current-projects` against `main`: ahead by 24 commits, behind by 0.
- GitHub commit status for the latest head returned no statuses/checks.

## Checks required

Run these before merge:

```bash
npm run check
npm test
npm run build
```
