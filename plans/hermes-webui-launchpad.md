# Prismtek web surface plan

## Problem

The requested product is an account-backed Prismtek assistant surface, not a raw external launcher. Users should sign in, create their own BMO, and use that BMO through Prismtek services. The Hermes WebUI fork is useful as design inspiration, but the public site should present the Prismtek product model.

## Smallest useful wedge

Add a Prismtek-native `/buddy-webui` route, keep `/hermes-webui` as a compatibility redirect, and add minimal account-gated BMO API routes under `/wp-json/prismtek/v1/bmo/*`. The first implementation supports loading the signed-in user's BMO, creating one, and appending account-scoped entries.

## Verification plan

Run the repository PR checks, including TypeScript, tests, runtime doctor, docs build, and production build validation. Manually verify that `/buddy-webui` renders, `/hermes-webui` redirects, and `/wp-json/prismtek/v1/bmo/me` returns account-gated JSON.

## Rollback plan

Revert this PR to remove `src/BmoWebUIPage.tsx`, the BMO API route function, the `/buddy-webui` route, the `/hermes-webui` redirect, and this plan file.
