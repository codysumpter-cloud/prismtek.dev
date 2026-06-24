# Cloudflare Pages deploy

## What Pages is responsible for

- the public Prismtek site
- Pages Functions
- D1-backed site APIs
- serverless companion endpoints
- static operator/setup surfaces that do not require a persistent host process

## What Pages is not responsible for

- the persistent OpenClaw host runtime
- defining and deploying Durable Object classes inside the Pages project itself

Pixel Snake live Durable Objects stay in the separate Worker project under `workers/pixel-snake-live/`.

## Build and deploy

```bash
npm ci
npm run build
npx wrangler pages deploy dist
```

## Required bindings

- `PRISMTEK_DB`
- `AI`
- external Durable Object bindings for `PIXEL_SNAKE_LOBBY` and `PIXEL_SNAKE_ARENAS`

## Required secrets

- `AGENTMAIL_API_KEY`
- `AGENTMAIL_BMO_INBOX_ID`
- `AGENTMAIL_OWNER_INBOX_ID`
- `PRISMTEK_OPERATOR_TOKEN`
- any optional model/provider keys used by this deployment

## Truth boundary

You may say:

- `Cloudflare Pages deploys the site and its serverless companion APIs.`

You may not say:

- `Cloudflare Pages runs the persistent OpenClaw runtime.`
