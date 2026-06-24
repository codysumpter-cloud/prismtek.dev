# Prismtek Site React/Vite Audit — 2026-06-24

## Summary

Prismtek-site is a Vite/React site at the main shell level. Vite owns dev/build, index.html loads src/main.tsx, and the React app mounts into #root with React Router handling the main public routes.

It is not fully React at the page-feature level yet. Some Prismcade/game/creator surfaces still ship as standalone static HTML pages that are published by Vite/Cloudflare.

## Confirmed React/Vite core

- package.json uses Vite, React, React DOM, and React Router.
- index.html loads src/main.tsx.
- src/main.tsx mounts the React app with createRoot.
- src/App.tsx owns the main router, layout, and public route table.
- vite.config.ts builds the main app and the root world-builder entry.

## Static surfaces still needing React migration

- world-builder.html
- public/create/prismcade/character/index.html
- public/create/prismcade/world/index.html
- public/games/prism-grove/index.html
- public/buddy/index.html
- older static arcade/game files under public/

## Navigation fixes in this pass

- Keep the visible header user entry.
- Rename the visible prism-agent nav tab to Buddy.
- Keep legacy routes in place for compatibility until redirects are planned.

## Theme fixes in this pass

- Apply white pixel text with black outline across the public website.
- Normalize header button font sizes.
- Reduce footer text size.
- Add black pixel borders and shadowed panels.
- Add pixel-art button styling inspired by the uploaded button UI packs.

## Recommended next migration order

1. Convert Prism Grove into a React route.
2. Convert Character Creator into a React route.
3. Convert the world builder into a React route.
4. Replace static redirects with React route entries.
5. Keep public/ for fonts, images, downloads, and raw static assets only.
6. Add route tests for Prismcade direct-play links.
