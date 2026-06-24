# Prismcade Character Creator Route

## Problem

The website did not have a direct Prismcade character creator route for players to open from the Prismcade hub.

## Smallest useful wedge

Add a standalone static route at /create/prismcade/character/ with a 64x64 avatar preview, recipe controls, JSON export, manifest export, PNG export, and no localhost dependency.

## Verification plan

Run npm run check, npm test, and npm run build. Then open /create/prismcade/character/ and verify the avatar preview, recipe export, manifest export, and PNG export actions.

## Rollback plan

Revert this pull request to remove the standalone character creator route.

Task contract is declared in the pull request body.
