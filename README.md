# prismtek-site

React + Cloudflare Pages source for `prismtek.dev`.

## Architecture

- `src/` owns the public Prismtek React site.
- `src/data/game-catalog.json` owns the canonical game catalog, school-safe flags, and competition metadata.
- `functions/api/` owns the site-backed BMO chat and runtime status endpoints.
- `functions/wp-json/*` owns the restored `prismtek/v1` compatibility API for:
  - `session`
  - `profile`
  - `catalog`
  - `leaderboards`
  - `challenges`
  - `pixel-wall`
  - `scores`
  - `chatroom`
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

## Build output

`npm run build` writes the React app to `dist/`, then copies the legacy `memory-wall-react` subtree and preserved upload assets into the final Pages output so existing playable links and template downloads continue to work.
