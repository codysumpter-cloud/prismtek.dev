# Prismtek Game Platform

`prismtek-site` now owns the public browser-game platform for `prismtek.dev`.

## Owner paths

- Public catalog and game hub routes: `src/`
- Shared game metadata: `src/data/game-catalog.js`
- Shared browser helper for legacy games: `memory-wall-react/pixel-games/shared/platform.js`
- Shared API and persistence: `functions/lib/prismtek-api.js`
- Public compatibility routes: `functions/wp-json/*`

## Shared platform endpoints

- `GET /wp-json/prismtek/v1/session`
  - creates or resumes the anonymous player identity cookie
  - returns profile and enabled capabilities
- `GET|POST /wp-json/prismtek/v1/profile`
  - reads or updates player display name, cosmetics, and loadouts
- `GET /wp-json/prismtek/v1/catalog`
  - returns the canonical site game catalog with featured, popular, recent, and school-safe slices
- `GET /wp-json/prismtek/v1/leaderboards`
  - supports `game`, `mode`, `window`, and `limit`
- `GET|POST /wp-json/prismtek/v1/challenges`
  - lists and creates async challenges
- `POST /wp-json/prismtek/v1/challenges/:id/claim`
  - re-checks the challenger's posted runs and marks the duel won when the target score is beaten
- `GET|POST /wp-json/prismtek/v1/scores`
  - compatibility layer for legacy games
  - now writes through the shared run-validation and leaderboard model

## Data model

Shared D1 tables:

- `player_profiles`
- `game_runs`
- `game_challenges`
- `pixel_wall_posts`
- `chatroom_messages`

Important run fields:

- `game`
- `mode`
- `player_name`
- `player_key`
- `score`
- `payload_json`
- `validation_status`
- `suspicious_flags_json`
- `proof_ref`

## Catalog workflow

The canonical content model is `src/data/game-catalog.js`.

Every listed game needs:

- `slug`
- `name`
- `summary`
- `description`
- `categories`
- `schoolSafe`
- device/input compatibility metadata
- competition metadata
- score validation metadata
- direct-launch import of `memory-wall-react/pixel-games/shared/platform.js` for legacy games

The public app and the Pages Functions both read from the same catalog file.

## Minimum quality bar

Do not list a game publicly until it passes all of these:

- loads in a browser with no install step
- has a stable launch path
- posts scores through the shared platform
- appears in the shared leaderboard system
- exposes a working async challenge flow through the game hub
- has sane school-safe metadata
- has explicit device/input compatibility metadata
- behaves acceptably on low-spec Chromebook-class hardware if marked Chromebook-ready
- has no obviously unsafe content if marked school-safe

## Adding a new game

1. Add its runtime under `memory-wall-react/pixel-games/<slug>/` or build a dedicated React route.
2. Register the game in `src/data/game-catalog.json`.
3. If it is a legacy runtime, use `window.PrismGamePlatform.submitRun(...)` from `memory-wall-react/pixel-games/shared/platform.js`.
4. Add any game-specific validation rules through the catalog metadata or `functions/lib/game-platform-config.js`.
5. Verify:
   - `npm test`
   - `npm run check`
   - `npm run build`

## Flappy Pixel

Flappy Pixel is the flagship implementation and sets the product bar:

- multi-mode loop
- challenge-ready runtime
- cosmetic loadouts
- unlock progression
- server-backed score validation
- game hub wrapper on `/play/flappy-pixel/`

Use it as the benchmark for future premium rewrites, not as a place to stuff platform-only logic.
