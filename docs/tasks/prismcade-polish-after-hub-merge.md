# Prismcade Polish After Hub Merge

## Problem

The merged Prismcade hub established routes, but the player-facing quality was still too placeholder-heavy. Cards lacked images, game links could fall through to the old arcade router, Prism Grove was too small, the world builder was too simple, and the intended white pixel font with black outline was missing.

## Smallest useful wedge

Polish the hub with visual pixel cards, keep games in the new Prismcade shelf, route game cards to explicit playable index.html pages, add a shared Prismcade pixel font theme, improve Prism Grove, and keep the builder and creator moving toward the intended app-style surfaces.

## Verification plan

Run npm run check, npm test, and npm run build. Then manually open /prismcade-games/, /create/prismcade/character/index.html, /games/prism-grove/index.html, and /create/prismcade/world/index.html.

## Rollback plan

Revert this pull request to restore the previous hub, avatar creator, Prism Grove, and world builder versions.
