# Site-native OpenClaw Mission Control deck

## Problem

Mission Control already had live OpenClaw bridge data, but the site experience still felt like a generic operator shell instead of a real Prismtek-native dashboard. The page needed a site-owned OpenClaw view with clearer tabs, better lane visibility, and stronger pixel-art presentation without falling back to an embedded frame.

## Smallest useful wedge

- replace the generic OpenClaw wrapper with a site-native command deck that uses the existing live bridge and registry/model APIs
- add clearer deck, lane, model, and control tabs without inventing fake backend controls
- improve the Mission Control work tab so assignee dispatch posture is visible before creating a run

## Assumptions

- the current bridge and registry endpoints remain the source of truth for live OpenClaw, council, and model data
- a site-native control surface is more valuable here than embedding or proxying the raw OpenClaw dashboard
- this wedge should stay UI-first and not re-architect the Mission Control backend in the same pass

## Risks

- the bridge does not expose every raw OpenClaw control-ui surface, so the site deck must stay honest about what it can actually verify
- the larger UI rewrite could drift visually if it ignores the existing Prismtek arcade styling language
- dispatch language must not imply that the website can execute backend agent orchestration that is not yet wired through the API

## Owner path

- `prismtek-site`

## Files likely to change

- `src/MissionControlOpenClawDashboard.tsx`
- `src/MissionControlOpenClawPage.tsx`
- `src/MissionControlDashboardV3.tsx`
- `src/missionControlV3.css`

## Verification plan

- run `npm run check`
- run `npm test`
- run `npm run build`
- confirm the site-native Mission Control page compiles with the new OpenClaw deck and dispatch lane UI

## Rollback plan

Revert the site-native OpenClaw Mission Control deck commit and return to the prior Mission Control page and dashboard wrapper.

## Deferred ideas

- add true write-backed OpenClaw control actions once the site has a supported backend path for them
- add richer session and agent tables if the bridge later exposes more OpenClaw control-ui data directly
- add a deployed visual verification pass before promoting the draft PR
