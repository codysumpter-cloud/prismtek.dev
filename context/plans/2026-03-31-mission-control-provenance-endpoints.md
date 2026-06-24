# Mission Control provenance endpoints

## Problem

Mission Control did not have deployment-safe provenance endpoints for heartbeats, council registry, Ollama models, or skill catalog data. Previous work mixed local-machine assumptions with deployed behavior and created stale UI conflicts.

## Smallest useful wedge

Add four additive API endpoints only:

- `functions/api/agent-heartbeats.js`
- `functions/api/council-registry.js`
- `functions/api/ollama-usage.js`
- `functions/api/skill-execution-logs.js`

These endpoints must:

- be deployment-safe by default
- support env-configured live sources
- return clearly labeled fixture or fallback data when live sources are unavailable
- avoid touching the current council-backed Mission Control UI

## Assumptions

- current `main` already contains the council-backed Mission Control page
- endpoint-only work is safer than another UI rewrite in this PR
- deployed environments cannot rely on local filesystem paths or localhost by default

## Verification plan

- run `npm run check`
- run `npm run build`
- verify the PR body references this plan file
- verify the readiness workflow sees the required task contract block

## Rollback plan

Revert the PR that adds these four endpoint files and this plan file.
