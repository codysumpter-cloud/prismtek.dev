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

Linked-account relay and runtime proxy deployments also need these variables when those surfaces are enabled:

- `BEMORE_RUNTIME_URL` for the repo-owned BeMore runtime proxy target. `OPENCLAW_STATUS_URL` remains compatibility fallback input, not the preferred BeMore runtime setting.
- `BEMORE_GITHUB_CLIENT_ID` and `BEMORE_GITHUB_CLIENT_SECRET` for the GitHub linked-account flow.
- `BEMORE_OPENAI_CLIENT_ID`, `BEMORE_OPENAI_CLIENT_SECRET`, `BEMORE_OPENAI_AUTH_URL`, `BEMORE_OPENAI_TOKEN_URL`, `BEMORE_OPENAI_USERINFO_URL`, and optional `BEMORE_OPENAI_SCOPE` for an enabled OpenAI linked-account flow.
- `BEMORE_PIXELLAB_CLIENT_ID`, `BEMORE_PIXELLAB_CLIENT_SECRET`, `BEMORE_PIXELLAB_AUTH_URL`, `BEMORE_PIXELLAB_TOKEN_URL`, `BEMORE_PIXELLAB_USERINFO_URL`, and optional `BEMORE_PIXELLAB_SCOPE` for an enabled PixelLab linked-account flow.

The linked-account relay persists session/provider records in D1 through `PRISMTEK_DB`. The deployed database needs the `bemore_linked_services` table path available so the auth status, callback, unlink, and session lookup endpoints can store and remove linked-account state. The functions bootstrap that schema, but only when the D1 binding is actually present in the deployment.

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
