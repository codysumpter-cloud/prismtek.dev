# prismtek-site

`prismtek-site` is the public-web repository for `prismtek.dev`.

It owns the production website, the site-backed APIs that support BMO and Mission Control, the linked-account auth relay and runtime proxy surfaces used by the BeMore web/app shell, the Cloudflare Pages deployment path, and the local/Codespaces runtime used to validate those surfaces honestly before deployment.

## What this repo owns

- the public Prismtek React application in `src/`
- Pages Functions and site-backed APIs in `functions/`
- the linked-account auth relay endpoints for supported BeMore web/app-shell provider flows
- the site-backed runtime proxy layer for allowed BeMore runtime routes
- the separate Pixel Snake live Worker config in `workers/pixel-snake-live/`
- the repo-owned Codespaces, devcontainer, and Docker development path
- runtime, recovery, and deployment runbooks for this repo

## Delivery model

- **Codespaces / local devcontainer / Docker**: full repo-owned developer runtime, including the local OpenClaw-aware validation path used by this repo
- **Cloudflare Pages**: the public website plus Pages Functions and serverless APIs, including the linked-account auth relay and runtime proxy surfaces
- **Separate Cloudflare Worker**: Durable Object-hosted Pixel Snake live services
- **GitHub Pages**: static documentation only

This repo stays explicit about those boundaries. Cloudflare Pages is not the persistent OpenClaw host runtime.

## Repository map

- `src/`: public Prismtek site, Mission Control, Builder Studio, Prism Agent, My Account, and game UIs
- `functions/api/`: site-backed APIs such as BMO chat, runtime status, linked-account auth relay, and runtime proxy surfaces
- `functions/wp-json/`: `prismtek/v1` compatibility endpoints
- `workers/pixel-snake-live/`: separate Worker for Pixel Snake live services
- `scripts/`: bootstrap, runtime doctor, smoke, and deployment helpers
- `docs/`: operational docs, deploy guides, and boundary contracts
- `.devcontainer/`, `Dockerfile`, `compose.yaml`: repo-owned developer runtime path

## Quick start

### Codespaces

1. Open the repo in GitHub Codespaces.
2. Let the devcontainer finish bootstrapping.
3. Run:

```bash
python3 scripts/run-stack.py --profile codespaces
```

### Local Docker / devcontainer

1. Copy `.env.example` to `.env`.
2. Fill in the values you need for local development.
3. Run:

```bash
docker compose up -d --build
docker compose exec dev python3 scripts/run-stack.py --profile local
```

## Validation

Run the checks this repo already owns before claiming success:

```bash
npm run check
npm test
npm run build
python3 scripts/runtime_doctor.py
python3 scripts/openclaw_status.py --require-healthy
python3 scripts/smoke_test.py --base-url http://127.0.0.1:8787
```

For documentation builds:

```bash
npm run docs:build
```

## Configuration contract

Non-secret Pages variables live in `wrangler.jsonc`:

- `APP_ORIGIN`
- `BMO_MODEL`
- `AGENTMAIL_BMO_EMAIL`
- `AGENTMAIL_OWNER_EMAIL`

Secrets belong in Cloudflare or local `.env`, not in git:

- `AGENTMAIL_API_KEY`
- `AGENTMAIL_BMO_INBOX_ID`
- `AGENTMAIL_OWNER_INBOX_ID`
- `PRISMTEK_OPERATOR_TOKEN`
- `PRISMTEK_ADMIN_BOOTSTRAP_TOKEN`
- `CONTINUITY_WRITE_TOKEN`

Provider-specific linked-account env/config and D1 expectations should be documented alongside the auth/runtime relay deployment path instead of implied by product copy.

## Truth boundary

This repo can only claim a full repo-owned developer runtime when the local or Codespaces build succeeds, the site and worker boot, the OpenClaw-aware validation path is reachable from inside the repo-owned environment, and the smoke checks pass there.

Useful boundary docs:

- `docs/RUNTIME_BOUNDARY.md`
- `docs/CLOUDFARE_PAGES_DEPLOY.md`
- `docs/GITHUB_PAGES_DEPLOY.md`
- `docs/MISSION_CONTROL_BMO_STACK_SYNC.md`

## Related repos

- `bmo-stack`: operator, policy, and cross-repo integration source for BMO
- `openclaw`: live Telegram/runtime delivery owner path

This repo should integrate with those systems, not misrepresent itself as replacing them.

## License

This repository is licensed under the Apache License 2.0. See [LICENSE](./LICENSE) and
[NOTICE](./NOTICE).
