# RUNBOOK

This is the canonical repo-owned runbook for setup, validation, recovery, and deployment.

## Setup

### Codespaces

```bash
bash scripts/bootstrap-codespaces.sh
python3 scripts/runtime_doctor.py --profile codespaces
python3 scripts/run-stack.py --profile codespaces
```

### Local Docker / devcontainer

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec dev python3 scripts/runtime_doctor.py --profile local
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

## Recovery

### Bootstrap drift

```bash
bash scripts/bootstrap-local.sh
python3 scripts/runtime_doctor.py
```

### Rebuild the runtime

```bash
docker compose down -v
docker compose up -d --build
```

### OpenClaw unhealthy

```bash
docker compose restart openclaw
python3 scripts/openclaw_status.py --require-healthy
```

### Local Pages runtime unhealthy

```bash
python3 scripts/run-stack.py --profile local --restart
```

## Deployment

### Cloudflare Pages

Follow `docs/CLOUDFARE_PAGES_DEPLOY.md`.

### GitHub Pages docs

Follow `docs/GITHUB_PAGES_DEPLOY.md`.

## Truth labels

Use the labels in `docs/RUNTIME_BOUNDARY.md` before claiming runtime availability:

- `full runtime available`
- `serverless companion only`
- `static docs only`
- `partial setup`
- `blocked by missing secret`
- `blocked by inaccessible repo/runtime dependency`
