# RUNTIME BOUNDARY

## Surfaces

### full runtime available

Use this only when all of the following are true in the current environment:

- the site is reachable
- the local Pages / Functions stack is reachable
- the separate Pixel Snake worker is reachable
- the in-container OpenClaw gateway is reachable
- the exact validation commands completed successfully

### serverless companion only

Use this for Cloudflare Pages deployments that provide:

- the public site
- Pages Functions
- D1-backed APIs
- other serverless companion helpers

Do not use this label for a persistent OpenClaw host runtime.

### static docs only

Use this for GitHub Pages and any other documentation-only surface.

### partial setup

Use this when some services are up but the full validation set has not passed.

### blocked by missing secret

Use this when the repo-owned runtime path is present but required secrets or provider keys are absent.

### blocked by inaccessible repo/runtime dependency

Use this when a required runtime dependency cannot be installed or resolved inside the repo-controlled environment.

## Hard rules

- Never say `full runtime available` unless the exact validation commands succeeded in the current environment.
- Never say `Cloudflare Pages runs OpenClaw` unless that becomes literally true.
- Never say `GitHub Pages runs the stack`.
- Never mix static hosting with long-running host runtime claims.
