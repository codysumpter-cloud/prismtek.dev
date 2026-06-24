# Prismcade API Scaffold Plan

## Problem

Prismcade has architecture direction, but the site needs a small, testable implementation wedge that proves creator-game persistence, manifest validation, publishing, and trusted playback before building a full visual editor or multiplayer layer.

The first slice must avoid unsafe UGC execution. Creator-provided games should be manifest data only, with platform-owned runtime logic and an explicit allowlist for the first playable template.

## Smallest useful wedge

Add the first `prismcade-game-v0` scaffold:

- creator-game draft creation and listing,
- manifest validation for `score-platformer-v0`,
- immutable publish/version records,
- published game lookup by slug,
- moderation report creation,
- `/api/prismcade/*` and `/wp-json/prismtek/v1/prismcade/*` route wrappers,
- a static `/create/prismcade/` JSON creator shell,
- a trusted `/play/ugc/:slug` runtime shell that treats manifests as data and runs only platform-owned logic.

Non-goals for this PR:

- arbitrary creator JavaScript,
- creator asset uploads,
- live multiplayer,
- persisted ranked score submission.

## Verification plan

Run the repository checks:

```bash
npm run check
npm test
npm run build
npm run docs:build
python3 scripts/runtime_doctor.py --profile ci --no-openclaw
```

The new tests should cover schema creation, manifest acceptance/rejection, create-publish-read-version-report flow, route wrapper behavior, and the trusted UGC player shell response.

## Rollback plan

Revert this PR to remove the Prismcade scaffold files, tests, static creator shell, trusted player shell, and docs. The implementation is additive and does not migrate or mutate existing production data outside the new Prismcade D1 tables created by `ensurePrismcadeSchema`.
