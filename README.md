# prismtek-site

Downstream website/runtime repo for `prismtek.dev`.

## What this repo owns

- the public Prismtek React site
- Cloudflare Pages Functions and site-backed APIs
- the separate Pixel Snake live Worker config
- the repo-owned Codespaces / devcontainer / Docker runtime path
- the setup, validation, recovery, and deployment runbooks for this repo

## Runtime boundary

- **Codespaces / local devcontainer / Docker**: full repo-owned developer stack, including an OpenClaw gateway installed inside the containerized repo environment
- **Cloudflare Pages**: public site + Pages Functions + serverless companion APIs
- **Separate Cloudflare Worker**: Durable Object-hosted Pixel Snake live services
- **GitHub Pages**: static documentation only

See `docs/RUNTIME_BOUNDARY.md` for the truthful reporting contract.

## Current architecture

- `src/` owns the public Prismtek React site.
- `functions/api/` owns the site-backed BMO chat, runtime status, and AgentMail status endpoints.
- `functions/wp-json/*` owns the restored `prismtek/v1` compatibility API.
- `workers/pixel-snake-live/` owns the separate Worker that hosts Pixel Snake Durable Objects.
- `wrangler.jsonc` owns the Cloudflare Pages project configuration.
- `.devcontainer/`, `Dockerfile`, `compose.yaml`, `scripts/`, and `RUNBOOK.md` own the repo-controlled local runtime path.

See [GAME_PLATFORM.md](./GAME_PLATFORM.md) for the shared leaderboard, challenge, catalog, and quality-bar contract.

## Quick start

### Codespaces

1. Open this repo in GitHub Codespaces.
2. Let the devcontainer finish bootstrapping.
3. Run:

```bash
python3 scripts/run-stack.py --profile codespaces
```

### Local Docker / devcontainer

1. Copy `.env.example` to `.env`.
2. Fill the values you need.
3. Run:

```bash
docker compose up -d --build
docker compose exec dev python3 scripts/run-stack.py --profile local
```

## Validation

```bash
python3 scripts/runtime_doctor.py
python3 scripts/openclaw_status.py --require-healthy
python3 scripts/smoke_test.py --base-url http://127.0.0.1:8787
npm test
npm run build
npm run docs:build
```

## Cloudflare Pages

`npm run build` writes the React app to `dist/`, then copies the legacy `memory-wall-react` subtree and preserved upload assets into the final Pages output so existing playable links and template downloads continue to work.

Pages is responsible for the public site and its serverless companion APIs. It is **not** the persistent OpenClaw host runtime. Pixel Snake live Durable Objects remain in the separate Worker project.

See `docs/CLOUDFARE_PAGES_DEPLOY.md`.

## GitHub Pages

GitHub Pages is the static docs mirror for runbooks, setup docs, recovery docs, and runtime boundaries.

See `docs/GITHUB_PAGES_DEPLOY.md`.

## Live env contract

Non-secret Pages vars live in `wrangler.jsonc`:

- `APP_ORIGIN`
- `BMO_MODEL`
- `AGENTMAIL_BMO_EMAIL`
- `AGENTMAIL_OWNER_EMAIL`

Secrets must be configured in Cloudflare or local `.env`, not committed here:

- `AGENTMAIL_API_KEY`
- `AGENTMAIL_BMO_INBOX_ID`
- `AGENTMAIL_OWNER_INBOX_ID`
- `PRISMTEK_OPERATOR_TOKEN`
- `PRISMTEK_ADMIN_BOOTSTRAP_TOKEN`
- `CONTINUITY_WRITE_TOKEN`

## Truthful claim

This repo can truthfully claim a full repo-owned developer runtime only when the local or Codespaces container build succeeds, the site and worker boot, the OpenClaw gateway is reachable from inside the containerized repo environment, and the smoke tests pass in that environment.

Do not describe Cloudflare Pages or GitHub Pages as running the persistent OpenClaw runtime.

## BMO-stack guidance

For a practical blueprint on making the BMO stack powerful, safe, repeatable, and launchable across desktop/web, see `docs/BMO_STACK_AI_OPERATING_SYSTEM.md`.
For cross-repo coordination between Mission Control (`prismtek-site`) and `bmo-stack`, see `docs/MISSION_CONTROL_BMO_STACK_SYNC.md`.
For automated cross-repo sync + PR creation when `bmo-stack` is available, run `bash scripts/sync-and-pr-bmo-stack.sh ../bmo-stack`.
