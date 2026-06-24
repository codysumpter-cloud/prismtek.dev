# Prismcade UGC Safety Policy

Prismcade should be creative and community-first, but the MVP must be safe by design. The platform should start with manifest-only templates, not arbitrary code execution.

## MVP safety posture

Allowed:

- template selection from an allowlist,
- title/description editing,
- tilemap/grid editing,
- predefined entities,
- deterministic rules,
- predefined palettes/tilesets,
- server-side manifest validation,
- versioned publishing,
- game/version reports.

Blocked:

- arbitrary JavaScript,
- arbitrary HTML,
- arbitrary iframe/embed URLs,
- remote code loading,
- uploaded executable files,
- copyrighted/ripped assets,
- commercial clone branding,
- NSFW or hateful content,
- personal data collection inside games,
- unmoderated chat inside creator games.

## Asset rules

The MVP should use allowlisted built-in asset packs first. Creator asset upload can come later after provenance and moderation exist.

Before creator asset uploads are enabled, the platform needs:

- asset source URL,
- creator/uploader identity,
- license field,
- attribution field,
- commercial-use field,
- derivative/modification field,
- moderation status,
- file hash,
- destination game/version ids.

## Originality rule

Reference projects can inspire generalized mechanics, but Prismcade must not ship clone identities.

Allowed:

```txt
"a one-screen score platformer with collectibles and hazards"
```

Blocked:

```txt
"Mario template"
"Pokemon template"
"Roblox clone map with copied assets"
"Nintendo-style pack using ripped sprites"
```

## Moderation objects

Minimum report shape:

```ts
type CreatorGameReport = {
  id: string;
  gameId: string;
  gameVersionId: string | null;
  reporterPlayerKey: string | null;
  reason: "copyright" | "unsafe-content" | "abuse" | "impersonation" | "spam" | "other";
  details: string;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  createdAt: string;
  resolvedAt: string | null;
};
```

## Publishing gate

A game version can publish only when:

1. the manifest validates,
2. the template is allowlisted,
3. title/description pass moderation checks,
4. entity/tile counts are within limits,
5. scoring rules are deterministic,
6. no remote scripts/assets are referenced,
7. the author owns the draft.

## School-safe mode

A game can be marked `schoolSafe` only if it uses built-in assets, passes content checks, has no external links, and has no user chat/comment stream embedded in the game runtime.

## Operator controls

MVP operator controls should support:

- hide game,
- unpublish version,
- lock publishing for a creator,
- mark report resolved/dismissed,
- view manifest hash and publish history,
- preserve audit trail.

## Design bias

Prefer fewer creator powers at first if that means the platform can ship safely. Add more expressive tools after the validator, provenance, reports, and operator controls are trustworthy.
