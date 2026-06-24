# Prismcade

Prismcade is the planned user-generated pixel/retro game creator layer for Prismtek Arcade.

Start here:

- [`PRISMCADE_MVP.md`](PRISMCADE_MVP.md) — product scope, MVP loop, build order.
- [`GAME_SCHEMA.md`](GAME_SCHEMA.md) — `prismcade-game-v0` manifest shape and validation rules.
- [`REUSE_AUDIT.md`](REUSE_AUDIT.md) — what to reuse from Prismtek Arcade and Builder Studio.
- [`LIVE_ROOMS.md`](LIVE_ROOMS.md) — future server-authoritative multiplayer room model.
- [`UGC_SAFETY_POLICY.md`](UGC_SAFETY_POLICY.md) — creator safety, moderation, and asset rules.

## Current decision

Build Prismcade inside `prismtek-site` first, using `prismtek-apps` for templates, engine experiments, static packaging, and asset provenance policy.

## First implementation PR after this spec

Add D1/API scaffolding for:

```txt
creator_games
creator_game_versions
creator_game_reports
```

Then build the smallest creator loop around `score-platformer-v0`.
