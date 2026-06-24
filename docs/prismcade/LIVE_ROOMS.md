# Prismcade Live Rooms

Live multiplayer is important for Prismcade, but it is not the first MVP. The first MVP should prove creator save/publish/play/score first.

This document defines the future live-room direction so Prismcade can reuse Pixel Snake-style architecture without overbuilding early.

## Rule one

Ranked live play must be server-authoritative. Clients may send input intents, but clients must not be trusted for ranked score, placement, elimination, or match-over claims.

## Future room families

| Room | Purpose | First good template |
| --- | --- | --- |
| `score-race-room-v1` | Players race through the same creator challenge for score/time. | score-platformer |
| `survival-room-v1` | Players survive waves/hazards until eliminated. | score-collector/survival |
| `arena-room-v1` | Small PvP arena with knockback, stocks, or health. | arena-lite |
| `async-challenge-v1` | Not live; players compete against the same seed. | any score template |

## Shared live architecture

```txt
client
  -> reserve room
  -> websocket upgrade
  -> send input intents
  -> receive snapshots
  -> display local prediction/interpolation
  -> receive match-over summary
  -> submit proofRef for leaderboard
```

```txt
Durable Object room
  -> owns player seats
  -> validates input intents
  -> advances simulation tick
  -> resolves collisions/scoring/eliminations
  -> writes authoritative match summary
  -> returns proofRef
```

```txt
score API
  -> verifies proofRef
  -> rejects reused/spoofed/missing proofs
  -> writes leaderboard entry
```

## Generic proof summary

```ts
type PrismcadeLiveProof = {
  proofRef: string;
  gameId: string;
  gameVersionId: string;
  roomType: "score-race-room-v1" | "survival-room-v1" | "arena-room-v1";
  playerKey: string;
  placement?: number;
  score: number;
  durationMs: number;
  endedAt: string;
  serverVersion: string;
  summaryHash: string;
};
```

## Anti-cheat baseline

- Input intents only.
- Server-owned simulation for ranked live rooms.
- Proof refs are single-use.
- Proof refs expire.
- Summary hash includes game version, room id, player key, score, duration, placement, and server version.
- Client-submitted scores without valid proof are casual/local only.

## MVP deferral

Do not build this before:

1. UGC single-player templates work,
2. published versions are immutable,
3. version-aware leaderboards exist,
4. manifest validation exists,
5. moderation/reporting exists.

Live rooms are the upgrade path, not the starting line.
