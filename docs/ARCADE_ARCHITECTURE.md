# Arcade Architecture

## Public shell

- `src/ArcadeGamesPage.tsx`
  - arcade landing page, live wall cards, catalog browse, and launch paths
- `src/PlayGamePage.tsx`
  - canonical game route, shared leaderboards, async duels, player tag editing, and fullscreen flow
- `src/gamePlatform.ts`
  - canonical game catalog helpers, route helpers, runtime embed paths, and guide helpers
- `src/data/game-catalog.js`
  - public game metadata, supported modes, competition labels, and validation limits
- `src/data/game-guides.ts`
  - shared objective, onboarding, mastery, and leaderboard copy per game

## Runtime layer

- `memory-wall-react/pixel-games/<slug>/index.html`
  - each legacy runtime keeps its own play canvas and game-specific UI
- `memory-wall-react/pixel-games/shared/platform.js`
  - shared session sync, score submission, leaderboards, challenges, and controller bridging
- Embedded runs use `?embed=1`
  - the React play page owns the outer experience
  - runtime pages hide their extra microsite chrome in embed mode

## Score flow

1. The React play page launches the runtime through `getGameRuntimePath(slug, { embed: true })`.
2. The runtime calls `window.PrismGamePlatform.submitRun(...)`.
3. Shared platform helpers post to `/wp-json/prismtek/v1/scores`.
4. Leaderboards and challenges refresh through the same shared platform surface.

## Adding or tuning a game

1. Update the game metadata in `src/data/game-catalog.js`.
2. Update the onboarding and leaderboard copy in `src/data/game-guides.ts`.
3. Tune or replace the runtime under `memory-wall-react/pixel-games/<slug>/`.
4. Keep embed mode clean so the play page stays the single source of truth.
5. Re-run `npm run check`, `npm test`, and `npm run build`.
