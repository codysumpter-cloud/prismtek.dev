# Prismcade Cloudflare Polish Routes

## Problem

The previous polish branch referenced a root world builder file from an older branch state, which could pass GitHub's merge-based checks but fail Cloudflare's direct branch build. The Prismcade hub also still exposed game links that could fall back into the old arcade routing.

## Smallest useful wedge

Create a fresh branch from current main so the uploaded root world-builder.html exists on the branch, add it as a Vite build entry, route the world creator page to that canonical builder, add a shared pixel text theme, and point Prismcade hub game cards to direct playable pages.

## Verification plan

Run npm run check, npm test, and npm run build. Then manually open /prismcade-games/, /games/prism-grove/index.html, /create/prismcade/world/index.html, and /world-builder.html.

## Rollback plan

Revert this pull request to restore the previous Prismcade hub links and world creator route behavior.
