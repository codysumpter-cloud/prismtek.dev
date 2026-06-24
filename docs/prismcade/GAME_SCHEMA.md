# Prismcade Game Schema

Schema version: `prismcade-game-v0`

The first creator layer must be manifest-first. Creator games should describe data that a trusted Prismcade template runtime can execute. MVP creator games must not include arbitrary JavaScript.

## Minimal manifest

```json
{
  "schemaVersion": "prismcade-game-v0",
  "template": "score-platformer-v0",
  "title": "Berry Dash",
  "description": "Collect berries, avoid spikes, and finish before time runs out.",
  "visibility": "draft",
  "author": {
    "playerKey": "player_123",
    "displayName": "Prismtek"
  },
  "world": {
    "width": 16,
    "height": 12,
    "tileSize": 16,
    "tiles": [
      "................",
      "................",
      "..P.......C.....",
      "######....#######"
    ]
  },
  "palette": {
    "background": "midnight-grid",
    "tileset": "prismcade-basic-v0"
  },
  "entities": [
    {
      "id": "player-start",
      "type": "playerSpawn",
      "x": 2,
      "y": 2
    },
    {
      "id": "berry-1",
      "type": "collectible",
      "x": 9,
      "y": 2,
      "score": 100
    }
  ],
  "rules": {
    "timeLimitSeconds": 90,
    "lives": 3,
    "winCondition": "collect-all",
    "failCondition": "lives-or-time"
  },
  "scoring": {
    "baseScore": 0,
    "collectibleScore": 100,
    "timeBonusPerSecond": 5,
    "damagePenalty": 25
  },
  "leaderboards": [
    {
      "mode": "default",
      "periods": ["daily", "weekly", "all-time"],
      "sort": "score-desc"
    }
  ],
  "permissions": {
    "allowRemix": false,
    "allowComments": true,
    "schoolSafe": true
  }
}
```

## Required top-level fields

| Field | Type | Notes |
| --- | --- | --- |
| `schemaVersion` | string | Must be `prismcade-game-v0`. |
| `template` | string | Must match an allowlisted runtime template. |
| `title` | string | Public title. Validate length and profanity. |
| `description` | string | Public description. Validate length and moderation. |
| `visibility` | string | `draft`, `unlisted`, or `public`. |
| `world` | object | Template-specific map data. |
| `entities` | array | Template-specific entity list. |
| `rules` | object | Template-specific rule data. |
| `scoring` | object | Deterministic scoring settings. |
| `leaderboards` | array | Mode/period/sort definitions. |
| `permissions` | object | Remix/comment/school-safe intent. |

## Template allowlist

MVP:

```txt
score-platformer-v0
```

Planned after MVP:

```txt
score-collector-v0
survival-room-v0
arena-lite-v0
puzzle-room-v0
```

## Validation rules

- Reject unknown `schemaVersion`.
- Reject unknown `template`.
- Reject scripts, inline JavaScript, HTML event handlers, remote code URLs, and arbitrary iframe URLs.
- Clamp map size to safe template limits.
- Clamp entity counts.
- Validate all ids as short slugs.
- Validate title/description length.
- Require immutable published versions.
- Store original draft and normalized published manifest separately.

## Version model

```ts
type PrismcadeGame = {
  id: string;
  slug: string;
  ownerPlayerKey: string;
  title: string;
  description: string;
  template: "score-platformer-v0";
  visibility: "draft" | "unlisted" | "public";
  currentVersionId: string | null;
  createdAt: string;
  updatedAt: string;
};

type PrismcadeGameVersion = {
  id: string;
  gameId: string;
  version: number;
  schemaVersion: "prismcade-game-v0";
  manifest: PrismcadeGameManifest;
  manifestHash: string;
  status: "draft" | "published" | "archived";
  createdAt: string;
  publishedAt: string | null;
};
```

## Leaderboard keying

Never key ranked scores only by slug. Use a version key:

```txt
ugc:<gameId>:<versionId>:<mode>:<period>
```

This protects score integrity when creators rebalance a game.
