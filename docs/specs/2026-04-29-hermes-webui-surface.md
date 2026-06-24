# Hermes WebUI website integration

## Intent / product spec

Add a Prismtek website surface for the forked Hermes WebUI without exposing a private live Hermes Agent runtime on the public site.

Visitors should understand what Hermes WebUI is, how to launch it locally, and what security boundary applies before using it from a browser or phone.

## Implementation / tech spec

This wedge adds a static site route at:

```text
/hermes/
```

The page is intentionally self-contained under `public/hermes/index.html` so it does not destabilize the existing React router or builder content system.

It links to:

- local Hermes WebUI: `http://127.0.0.1:8787`
- Prismtek fork: `https://github.com/codysumpter-cloud/hermes-webui`
- Hermes Desktop fork: `https://github.com/codysumpter-cloud/hermes-desktop`

It documents:

- local launch with `python3 bootstrap.py`
- SSH tunnel access
- Tailscale/password-auth boundary
- why a live Hermes agent session should not be exposed as an unauthenticated public website route

## Verification / test plan

1. Run the normal site checks:

```bash
npm ci
npm run check
npm run build
npm test
```

2. Verify the static page exists after build output generation.
3. Open `/hermes/` locally and confirm the page renders on desktop and mobile widths.
4. Confirm external fork links open in new tabs and the local WebUI link points to `127.0.0.1:8787`.

## Rollback

Revert this PR to remove `public/hermes/index.html` and this spec document. No existing Prismtek routes or React surfaces are modified.
