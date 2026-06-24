# Prismcade API Scaffold

This PR adds the first implementation wedge for Prismcade creator-game persistence, validation, a tiny browser creator shell, and the first trusted UGC play runtime.

## Browser creator shell

The first creator surface is available as a static page:

```txt
/create/prismcade/
```

It can:

- create a draft creator game,
- edit the first `score-platformer-v0` manifest in JSON,
- validate that manifest,
- publish an immutable version,
- open the published JSON payload.

This is intentionally not the final visual editor. It proves the save/validate/publish loop before the grid editor is built.

## UGC player shell

Published games can be played through the trusted Pages Function runtime:

```txt
/play/ugc/:slug
```

The runtime:

- loads `/api/prismcade/published/:slug`,
- runs only trusted `score-platformer-v0` logic,
- treats the creator manifest as data, not code,
- supports movement, jumping, collectibles, hazards, goals, lives, timer, win/fail state,
- emits a local JSON run receipt with `gameId`, `gameVersionId`, score, duration, status, and the future leaderboard key.

## Routes

The API scaffold is exposed through both surfaces:

```txt
/api/prismcade/*
/wp-json/prismtek/v1/prismcade/*
```

## Current endpoints

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/prismcade` | Namespace/status metadata. |
| `POST` | `/api/prismcade/validate` | Validate a `prismcade-game-v0` manifest. |
| `GET` | `/api/prismcade/games` | List creator games. Supports `ownerPlayerKey` and `visibility` query filters. |
| `POST` | `/api/prismcade/games` | Create a draft creator game. |
| `GET` | `/api/prismcade/games/:idOrSlug` | Read a creator game and current version. |
| `GET` | `/api/prismcade/games/:idOrSlug/versions` | List published versions for a creator game. |
| `POST` | `/api/prismcade/games/:idOrSlug/publish` | Validate and publish an immutable game version. |
| `GET` | `/api/prismcade/published/:slug` | Read a public published game/version for the play shell. |
| `POST` | `/api/prismcade/reports` | Create a moderation/reporting record. |

## D1 tables

```txt
creator_games
creator_game_versions
creator_game_reports
```

The schema is created by `ensurePrismcadeSchema(db)` in `functions/lib/prismcade.js`.

## MVP safety stance

- Template allowlist only: `score-platformer-v0`.
- Manifest-only creator games.
- No arbitrary JavaScript in creator manifests.
- No arbitrary HTML in creator manifests.
- No remote-code URLs in creator manifests.
- Published versions are immutable records.
- The UGC runtime is trusted platform code, not creator-provided code.
- Ranked score integration is still future work.

## What this does not do yet

- No grid editor yet.
- No persisted UGC leaderboard submission endpoint yet.
- No creator asset upload.
- No live multiplayer rooms.

## Next implementation slice

Build version-aware UGC score submission:

```txt
/api/prismcade/scores
```

It should accept receipts from `/play/ugc/:slug`, key scores by `gameId + gameVersionId + mode + period`, and keep client-only receipts casual until server-side proof exists.
