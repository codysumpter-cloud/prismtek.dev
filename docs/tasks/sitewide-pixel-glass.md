# Sitewide Pixel Glass

## Problem

The merged pixel theme still uses brown buttons and panels that are too solid.

## Smallest useful wedge

Use a dark translucent pixel-glass button and panel layer so the animated background remains visible while text stays white with a black outline.

## Verification plan

Run npm run check, npm test, and npm run build. Manually check home and Prismcade for readable white outlined text, equal header button sizing, non-brown buttons, visible background animation, and smaller footer text.

## Rollback plan

Revert this pull request to restore the previous pixel theme stylesheet.
