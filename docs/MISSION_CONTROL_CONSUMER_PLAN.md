# Mission Control Consumer Contract Plan

This document describes how `prismtek-site` should consume the new control-plane contracts instead of inventing dashboard-only local models.

## Current problem

Mission Control currently derives runs, queue items, schedules, and approvals locally from runtime status and continuity data.

That makes the UI look like a control room, but it is not yet reading a real issue-first control-plane model.

## Target consumer inputs

Mission Control should move toward reading these shared contract shapes:

- issue summary
- heartbeat run
- approval queue item
- budget summary
- activity event

## Ownership

- `automindlab-stack` owns the canonical enterprise schemas
- `bmo-stack` carries portable examples and local reference flows
- `prismtek-site` consumes those contracts in the browser UI

## Implementation rule

The Prismtek UI should stay a consumer of typed control-plane state.
It should not become the source of truth for issue status, approvals, budgets, or heartbeats.

## Follow-up UI work

1. replace local run cards with issue summaries
2. replace local event feed with activity events
3. replace local schedule cards with heartbeat state
4. add approval queue and budget panel fed by shared contracts
5. keep diagnostic console as a live site surface below the control slice
