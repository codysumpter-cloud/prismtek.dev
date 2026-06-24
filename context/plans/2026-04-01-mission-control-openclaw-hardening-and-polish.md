# Mission Control OpenClaw hardening and polish

## Problem

Mission Control already exposed the first OpenClaw bridge, but the site needed a tougher bridge normalizer and a sharper operator-facing OpenClaw panel so status, provenance, and recovery hints were immediately visible.

## Smallest useful wedge

- harden `/api/openclaw-status` so it accepts the current MacBook bridge shape more cleanly
- upgrade the Mission Control OpenClaw dashboard with provenance, operator actions, and clearer worker and queue detail
- avoid rewriting the broader Mission Control control plane

## Assumptions

- the site already contains the OpenClaw Mission Control integration
- the MacBook bridge remains the source of truth for live OpenClaw status
- additive hardening is safer than another control-plane rewrite

## Risks

- bridge payload assumptions could still drift later
- UI polish must not overclaim live status when the bridge is degraded or mocked

## Owner path
- `prismtek-site`

## Files likely to change

- `functions/api/openclaw-status.js`
- `src/MissionControlOpenClawDashboard.tsx`

## Verification plan

- run `npm run check`
- verify Mission Control still renders
- verify `/api/openclaw-status` accepts the current bridge payload shape
- verify the OpenClaw dashboard shows provenance and recovery guidance

## Rollback plan

Revert the OpenClaw hardening and polish PR.

## Deferred ideas

- add an explicit Mission Control hero-level OpenClaw readiness banner
- add richer session history and queue event detail once the bridge schema stabilizes
