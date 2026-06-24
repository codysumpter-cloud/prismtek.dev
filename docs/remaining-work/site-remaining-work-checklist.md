# prismtek-site remaining work checklist

This document tracks the remaining website / relay / account / admin work still needed after the linked-account OAuth relay and BeMore runtime proxy landed.

## P0

- Validate the merged BeMore auth/runtime relay paths in deployment:
  - `/api/bemore-auth-start`
  - `/api/bemore-auth-callback`
  - `/api/bemore-auth-status`
  - `/api/bemore-auth-unlink`
  - `/api/bemore-runtime-proxy`
- Confirm the Cloudflare worker environment contains the required provider variables for GitHub and any enabled OpenAI / PixelLab flows.
- Keep the deployment-facing env var and D1 table documentation in `README.md` aligned with the live relay/runtime proxy contract.

## P1 — Account/provider gaps

- Complete the OpenAI / ChatGPT linked-account flow end-to-end when the correct provider contract is available for the deployment.
- Complete the PixelLab linked-account flow end-to-end when the provider contract is available for the deployment.
- Tighten provider management UX on `/my-account/`:
  - clearer success/error messaging
  - unlink confirmations
  - better account metadata display
- Make it explicit which providers are configured for the active deployment versus merely supported by the relay layer.

## P1 — Web shell / admin parity gaps

- Strengthen the web shell + relay layer into a more cohesive Hermes-style control surface:
  - clearer sessions/tasks/results surfaces
  - more unified Buddy identity display
  - stronger admin skill / runtime supervision surfaces
- Ensure Mission Control, Builder Studio, Pixel Studio, and account/profile surfaces all feel like one BeMore system rather than adjacent pages.

## P2 — Cleanup

- Remove legacy OpenClaw naming from worker/env paths where compatibility is no longer needed.
- Expand runtime proxy coverage only through explicit allowlisting and safety review, not ad hoc path creep.
- Add test coverage or smoke-test automation for the relay endpoints.
