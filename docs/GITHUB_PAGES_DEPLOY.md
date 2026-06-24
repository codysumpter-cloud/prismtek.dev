# GitHub Pages deploy

## Role

GitHub Pages is the static docs surface for this repo.

## Publishable content

- setup docs
- runbooks
- recovery docs
- runtime boundary docs
- deployment notes
- versioned operator-facing documentation

## Not allowed

Do not describe GitHub Pages as:

- an API host
- an OpenClaw host
- a long-running runtime surface

## Build the docs artifact

```bash
npm ci
npm run docs:build
```

The static output is written to `docs-static/`.

## Suggested workflow

Use `.github/workflows/github-pages-docs.yml` to publish the static docs artifact.
