# Arcade Architecture

## Shared arcade foundation

- `src/arcade/context.tsx`
  - bootstrap loading, player/profile state, sound access, and background submission queue orchestration
- `src/arcade/score-queue.ts`
  - duplicate `runId` protection, retry scheduling, and settlement state for authoritative score posts
- `src/arcade/shared.ts`
  - client cabinet registry, mode metadata, and canonical scoring formulas
- `functions/lib/arcade-shared.js`
  - server-side mirror of the scoring and validation contract
- `functions/lib/prismtek-api.js`
  - the Pages API surface for bootstrap, leaderboards, verified submissions, and live-room bridging

## Pixel Snake live stack

- `src/arcade/games/PixelSnakeGame.tsx`
  - the cabinet shell, local input capture, live-room HUD, and server-authored ranked run completion
- `src/arcade/games/pixel-snake/usePixelSnakeLive.ts`
  - thin client networking layer for room reservation, WebSocket lifecycle, reconnect, ping, and snapshot buffering
- `src/arcade/games/pixel-snake/render.ts`
  - interpolation, light prediction for the local snake, camera work, and pixel-art canvas rendering
- `functions/lib/pixel-snake-live.js`
  - Pages-side helpers for lobby reservation, WebSocket proxying, and authoritative proof lookup/claiming
- `functions/lib/pixel-snake-live-shared.js`
  - D1 schema helpers plus the proof/summaries contract used by both the Pages app and the live worker
- `workers/pixel-snake-live/src/index.js`
  - separate Cloudflare Worker that hosts the Pixel Snake lobby and arena Durable Objects
- `workers/pixel-snake-live/src/core.js`
  - pure arena simulation and lobby helpers used by the Durable Objects and regression tests

## Why Pixel Snake uses a separate Worker

Cloudflare Pages Functions can bind to Durable Objects, but they cannot define and deploy the Durable Object classes inside the Pages project itself. Pixel Snake therefore uses:

1. a dedicated Worker, `prismtek-pixel-snake-live`, to host:
   - `PixelSnakeLobby`
   - `PixelSnakeArenaRoom`
2. external Durable Object bindings in the Pages `wrangler.jsonc`
3. Pages Functions as the public HTTP / WebSocket bridge at:
   - `POST /wp-json/prismtek/v1/arcade-live/pixel-snake/join`
   - `GET /wp-json/prismtek/v1/arcade-live/pixel-snake/socket`

## Live PvP flow

1. The cabinet reserves a live room through `POST /arcade-live/pixel-snake/join`.
2. The Pages API resolves the Prismtek player/profile context and asks the lobby Durable Object for a room seat.
3. The client opens a WebSocket to `GET /arcade-live/pixel-snake/socket`.
4. The Pages API validates the upgrade and forwards it to the room Durable Object.
5. The Durable Object owns:
   - continuous movement
   - boost drain
   - pellets and death drops
   - collisions
   - eliminations
   - disconnect grace and despawn cleanup
   - room cleanup when empty
6. The client sends input intent only:
   - angle
   - boost on/off
   - ping
   - leave
7. The room sends compact snapshots plus authoritative match-over summaries.

## Ranked submission proof path

Pixel Snake ranked runs do not trust client stats.

1. When a ranked life ends, the Durable Object writes an authoritative match summary to D1.
2. The room returns the summary id as `proofRef`.
3. The cabinet finishes through `onComplete(...)` using the room-authored score and stats.
4. `POST /wp-json/prismtek/v1/arcade-submissions`:
   - reads the authoritative summary from D1
   - rejects missing or reused proofs
   - rejects client stats that do not match the stored summary
   - claims the proof so it cannot be replayed under a different `runId`
   - stores the accepted run in `game_runs`

## Mode separation

- `pixel-snake` now surfaces `live-ranked` as the default mode.
- Legacy local bot data remains separate under `arena`.
- The live arcade boards and summaries filter Pixel Snake to the surfaced ranked mode so old local runs do not pollute the PvP ladder.

## Deployment steps

1. Deploy the live Worker:
   - `npx wrangler deploy --config workers/pixel-snake-live/wrangler.jsonc`
2. Deploy the Pages app after the external Durable Object bindings exist:
   - `npx wrangler deploy`
   - or your normal Pages Git/direct-upload deployment flow
3. Local dev with both projects:
   - run the Worker dev session from `workers/pixel-snake-live/`
   - run Pages dev with explicit DO bindings, for example:
   - `npx wrangler pages dev dist --do PIXEL_SNAKE_LOBBY=PixelSnakeLobby@prismtek-pixel-snake-live --do PIXEL_SNAKE_ARENAS=PixelSnakeArenaRoom@prismtek-pixel-snake-live`

## Pixel Snake regression coverage

- ranked score formula alignment
- proof-required ranked submissions
- duplicate `runId` handling
- reused-proof rejection
- spoofed stats rejection
- malformed socket upgrade rejection
- capped trail/body history
- reconnect within grace
- empty-room shutdown readiness
