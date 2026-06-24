# prismtek-site

React + Cloudflare Pages source for `prismtek.dev`.

## Architecture

- `src/` owns the public Prismtek React site.
- `src/data/game-catalog.js` owns the canonical game catalog, school-safe flags, and competition metadata shared by the app and Pages Functions runtime.
- `src/PixelStudioPage.tsx` and `src/pixelStudio.ts` own the browser-native Pixel Studio editor, timeline, sprite-sheet export, and project persistence.
- `src/BuilderStudioPage.tsx`, `src/siteBuilder.ts`, and `src/data/site-builder-default.json` own the in-site Builder Studio draft model and theme controls.
- `functions/api/` owns the site-backed BMO chat, runtime status, and AgentMail status endpoints.
- `functions/lib/agentmail.js` owns AgentMail lookup/relay logic for Prismtek and BMO inboxes.
- `functions/wp-json/*` owns the restored `prismtek/v1` compatibility API for:
  - `session`
  - `profile`
  - `catalog`
  - `leaderboards`
  - `challenges`
  - `pixel-wall`
  - `scores`
  - `chatroom`
  - `site-builder`
  - `contact`
- `functions/mission-control/*` now redirects public traffic into the React Mission Control workspace instead of dropping visitors into a dead legacy origin.
- `functions/wp-admin/*` and `functions/wp-login.php` preserve graceful fallbacks for older account/admin links.
- `memory-wall-react/` is preserved as a copied legacy mini-app and game subtree.
- `memory-wall-react/pixel-games/shared/platform.js` is the shared browser helper for legacy game runtimes.
- `wp-content/uploads/...` keeps the existing Prismtek logo path and arcade starter template path alive.
- `wrangler.jsonc` and the Cloudflare Pages project config own the live D1-backed site storage binding.

See [GAME_PLATFORM.md](./GAME_PLATFORM.md) for the shared leaderboard, challenge, catalog, and quality-bar contract.

## Commands

```bash
npm install
npm run dev
npm run check
npm run build
```

## Live env contract

Non-secret Pages vars live in `wrangler.jsonc`:
- `APP_ORIGIN`
- `BMO_MODEL`
- `AGENTMAIL_BMO_EMAIL`
- `AGENTMAIL_OWNER_EMAIL`

Secrets must be configured in the Cloudflare Pages project, not committed here:
- `AGENTMAIL_API_KEY`
- `AGENTMAIL_BMO_INBOX_ID`
- `AGENTMAIL_OWNER_INBOX_ID`
- `PRISMTEK_OPERATOR_TOKEN`

## Build output

`npm run build` writes the React app to `dist/`, then copies the legacy `memory-wall-react` subtree and preserved upload assets into the final Pages output so existing playable links and template downloads continue to work.
