# Prismcade MVP

Prismcade is the user-generated pixel/retro game layer on top of Prismtek Arcade.

The goal is not to rebuild Roblox from zero. The shortest path is to turn the existing Prismtek Arcade platform into a creator platform by adding safe UGC schemas, draft/publish flows, template runtimes, version-aware leaderboards, and later generic live rooms.

## Product promise

Prismcade lets a player create a small pixel game in the browser, publish it as a playable Prismtek Arcade game, share it with friends, compete on leaderboards, and remix/improve versions over time.

## MVP scope

The first MVP should prove one complete loop:

```txt
create draft
  -> choose a safe template
  -> edit title/description/rules/tilemap
  -> publish a version
  -> play at /play/ugc/:slug
  -> submit score
  -> show version-aware leaderboard
  -> report/moderate if needed
```

## First template

Start boring on purpose:

```txt
score-platformer-v0
```

Required features:

- one-screen or small scrolling tilemap,
- player spawn,
- solid tiles,
- collectibles,
- hazards,
- timer,
- score rules,
- win/fail condition,
- restart/rematch,
- local receipt emitted at game end.

## Non-MVP

Do not put these in the first release:

- marketplace or Robux-style economy,
- arbitrary creator JavaScript,
- imported copyrighted clone templates,
- creator-uploaded executable code,
- full live multiplayer,
- paid creator payouts,
- GameMaker import/export,
- complex 3D worlds,
- advanced moderation automation.

## Existing Prismtek Arcade pieces to reuse

- Public game catalog and metadata model.
- `/play/:slug` player shell.
- Arcade provider/profile bootstrap.
- Score submission queue.
- Leaderboard panel and periods.
- Challenge/run API patterns.
- D1-backed profile/run/challenge storage patterns.
- Pixel Snake live proof model as future room inspiration.
- Builder Studio draft-shell patterns.

## MVP tables

Add only the minimum first:

```txt
creator_games
creator_game_versions
creator_game_reports
```

Later:

```txt
creator_game_assets
creator_game_permissions
creator_game_collaborators
creator_game_moderation_events
```

## MVP routes

```txt
/create/prismcade
/create/prismcade/:gameId
/play/ugc/:slug
/api/prismcade/games
/api/prismcade/games/:id/versions
/api/prismcade/games/:id/publish
/api/prismcade/reports
```

## Version-aware score rule

A published version is immutable for ranked scoring. If a creator changes rules, tilemap, timers, hazards, or scoring, they publish a new version and leaderboards key against that version.

Example key:

```txt
creator:<gameId>:version:<versionId>:mode:<mode>:period:<daily|weekly|all-time>
```

## Success criteria

The MVP is real when:

1. a logged-in user can create a draft game,
2. the draft can become a published version,
3. the published game opens from a public play route,
4. a score can be submitted through the existing arcade shell,
5. leaderboard entries are tied to the published version,
6. reports can be filed against games/versions,
7. no arbitrary creator code executes.

## Build order

1. Schema docs and D1 migration plan.
2. Creator game/version tables and API stubs.
3. Manifest validator.
4. Minimal creator page with JSON/grid editing.
5. UGC play loader for `score-platformer-v0`.
6. Version-aware leaderboard integration.
7. Moderation/reporting baseline.
8. Generic live-room research after the single-player loop ships.
