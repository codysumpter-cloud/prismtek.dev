# 2026-04-03 Builder Studio And Prism Agent Donor Integration

## Problem

`prismtek.dev_mega-app` and `BMO-app` contain real app-factory, companion, and world-building ideas,
but none of that is visible on the live `prismtek.dev` surface. The concepts remain trapped in private
repos instead of being usable from `Builder Studio` and `Prism Agent`.

## Smallest useful wedge

Import checked-in donor metadata into `prismtek-site` and expose it in two places:

- `Builder Studio` app-lab lane gets the app-factory templates and prototype catalog
- `Prism Agent` gets the BMO companion, creature, and Kairos/Prismo world deck

Do not make the deployed site depend on direct runtime access to the private repos.

## Assumptions

- The right first move is metadata and UX integration, not a full code transplant.
- Existing `Builder Studio` and `Prism Agent` routes are the correct live entry points.
- The donor repos remain private, so deployable site data must be checked into this repo.

## Risks

- Importing donor ideas in a way that implies the full donor runtime is already live
- Adding noisy UI that overwhelms the current pages
- Breaking the existing Builder Studio or Prism Agent flows

## Owner path

`prismtek-site` route components and checked-in donor metadata.

## Files likely to change

- `src/operatorAppCatalog.ts`
- `src/BuilderStudioOperatorPanel.tsx`
- `src/BuilderStudioPage.tsx`
- `src/PrismAgentPage.tsx`

## Verification plan

- `git diff --check`
- `npm run check`
- `npm test`
- `npm run build`

## Rollback plan

- revert the donor-integration commit
- remove the checked-in donor metadata file
- rerun the same verification checks

## Deferred ideas

- add dedicated routes for app-factory prototypes
- connect signed-in Prism Agent lanes to persistent companion state
- add browser previews for selected donor prototypes once ownership and hosting are clear
