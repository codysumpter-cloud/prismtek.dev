# Prismcade Web Hub Parity

## Problem

The Prismcade tab was still the old arcade wrapper. It needed one home hub for avatar creation, games, world building, and community entry.

## Smallest useful wedge

Render the new hub from the existing route, fix the named page export, and add small public prototype pages for the creator, game, and builder links.

## Verification plan

Run the TypeScript check, site tests, and production build. Then open the hub and click the Home, Avatar, Games, Builder, and Social links.

## Rollback plan

Revert this pull request. The changes are isolated to the Prismcade hub files and static prototype pages.

Task contract is declared in the pull request body.
