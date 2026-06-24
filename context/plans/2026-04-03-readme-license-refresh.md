# README and License Refresh

## Problem

`prismtek-site` does not have an explicit top-level license file and its root README is accurate but
not yet framed as a clean, professional repository landing page.

## Smallest useful wedge

Add a root Apache 2.0 license, a short notice file, and a tighter root README that explains
ownership, runtime boundaries, setup, validation, and licensing.

## Assumptions

- Apache 2.0 is the desired default license posture for this repository.
- Existing runtime, deployment, and boundary docs remain the deeper source material.

## Risks

- A license decision is durable and should not contradict third-party obligations.
- README cleanup must stay honest about what the repo does not own.

## Owner path

`prismtek-site`

## Files likely to change

- `README.md`
- `LICENSE`
- `NOTICE`
- `package.json`

## Verification plan

- `git diff --check`
- `npm run check`
- `npm test`
- `npm run build`

## Rollback plan

Revert the README/license commit if the license choice or landing-page framing needs to change.

## Deferred ideas

- Add a dedicated contributor guide once the public contribution posture is finalized.
- Add richer architectural diagrams after the runtime boundary docs stabilize further.
