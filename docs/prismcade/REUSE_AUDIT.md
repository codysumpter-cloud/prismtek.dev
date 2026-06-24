# Prismcade Reuse Audit

Prismcade should be built as a UGC layer on top of existing Prismtek Arcade work, not as a fresh platform rewrite.

## Reuse summary

| Area | Reuse decision | Notes |
| --- | --- | --- |
| Game catalog | Reuse and extend | Add static + UGC entries. |
| Play route | Reuse | Add `/play/ugc/:slug` or route branch inside the existing player shell. |
| Profiles | Reuse | Creator ownership can attach to existing player/account identity. |
| Leaderboards | Reuse with version keys | Add `gameVersionId`/UGC mode keying. |
| Score queue | Reuse | Keep offline retry/dedup behavior. |
| Challenges | Reuse later | UGC daily seed/challenge support is post-MVP. |
| Pixel Snake live architecture | Reuse later | Extract patterns only after single-player UGC loop works. |
| Builder Studio | Reuse shell patterns | Draft state and guided creation UX are useful, but game-specific editor is missing. |

## Existing platform foundation

### Public game shell

The existing play experience already handles native/preserved game modes, fullscreen/immersive play, game metadata, personal bests, leaderboard panels, recent activity, and game-complete score submission. Prismcade should add a UGC loader instead of creating another unrelated player shell.

### Arcade provider and submission queue

The existing arcade state layer already owns profile bootstrap, local state, settings, score submission, retries, online/offline behavior, and personal best updates. UGC games should emit the same end-of-run receipt shape where possible.

### Leaderboards

Existing daily/weekly/all-time leaderboards are the right UI model. The required Prismcade change is score identity:

```txt
static game slug -> static leaderboard
ugc game + published version -> version-aware leaderboard
```

### Cloudflare/D1 backend pattern

The site already has a Cloudflare/D1 pattern for player profiles, game runs, challenges, posts, messages, and account/session-style data. Prismcade should follow that pattern for creator game records instead of introducing another backend.

### Builder Studio

Builder Studio is a useful shell for guided creation, drafts, recommendation cards, and operator-style workflows. Prismcade needs a game-specific editor inside that design language:

- template picker,
- manifest editor,
- grid/tile editor,
- validation panel,
- publish action,
- preview/play button.

### Pixel Snake live prototype

Pixel Snake is the future live-room proof. Reuse later:

- Durable Object room ownership,
- WebSocket upgrade flow,
- client input intents only,
- compact server snapshots,
- authoritative match summaries,
- proof refs for ranked score submission.

Do not start Prismcade with live multiplayer. Use it after the single-player creator loop ships.

## What is actually missing

1. UGC game schema.
2. Creator game/version persistence.
3. Game manifest validator.
4. Browser creator/editor.
5. UGC publish flow.
6. UGC play loader.
7. Version-aware leaderboard keys.
8. UGC reports/moderation events.

## Repo ownership

```txt
prismtek-site
  production Prismcade shell
  accounts/profiles
  creator games and versions
  public UGC play route
  leaderboards/challenges
  moderation/reporting

prismtek-apps
  game template lab
  static packaging/export tooling
  engine adapter research
  asset provenance policies
  premium game/source experiments
```

## Build recommendation

The first code PR after this spec should add D1 schema/API stubs for `creator_games` and `creator_game_versions`, plus a manifest validator. Avoid building a fancy editor until the publish/play/score loop exists.
