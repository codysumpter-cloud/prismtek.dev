# Mega App Firebase Donor Refresh

## Problem

`prismtek.dev_mega-app` advanced after the earlier donor integration landed and now includes a
Firebase-backed auth and backend-services layer that is not yet represented in `prismtek-site`.

## Smallest useful wedge

Refresh the Builder Studio donor metadata so the live site now reflects the latest mega-app donor
shape: Firebase-backed auth/data services, persisted workspaces, sandbox session records, and the
published backend blueprint entities.

## Assumptions

- The donor repo remains a planning and metadata donor, not the canonical production runtime.
- The new Firebase layer should be described honestly without pretending it is already the live
  backend of `prismtek-site`.

## Risks

- Overstating the donor backend as production truth would blur runtime ownership boundaries.
- Missing the new donor commit would make the imported metadata stale again.

## Owner path

`prismtek-site`

## Files likely to change

- `src/operatorAppCatalog.ts`
- `src/BuilderStudioPage.tsx`

## Verification plan

- `git diff --check`
- `npm run check`
- `npm test`
- `npm run build`

## Rollback plan

Revert the donor refresh commit if the imported Firebase/backend descriptions need to be reframed.

## Deferred ideas

- Add a richer backend-planning lane if Builder Studio starts generating authenticated or
  persistence-heavy app specs more often.
