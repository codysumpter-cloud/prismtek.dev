# Runtime & Stack Self-Upgrade Plan

## Problem
Agents need a minimal, safe, repo-local self-upgrade loop that can inspect the current stack, make small runtime improvements, verify the result, and leave an obvious rollback path.

## Smallest useful wedge
Add repo-local runtime-upgrade guidance, conservative agent settings, focused upgrade helpers, and operator-facing records so upgrades can be proposed and applied in small validated steps without touching production credentials or deployment configuration.

## Verification plan
Run the existing repo validation that covers this slice, confirm the referenced docs and helper scripts exist, and make sure the task-readiness contract points at a plan file with the required sections.

## Rollback plan
Remove the added docs, agent settings, and helper scripts introduced by this change, then rerun the repo checks to confirm the repo returns to its previous state.

## Goal
Implement a minimal, safe, repo-local self-upgrade loop for agents:

1. inspect current runtime/stack
2. propose upgrades
3. apply small changes
4. verify
5. record results
6. keep rollback path

## Stack detection
- Node/TypeScript detected via `package.json` and npm scripts.
- Python tooling detected via repo scripts (`scripts/*.py`).
- No Rust manifest detected.

## Existing surfaces reused
- `scripts/` directory for local automation.
- `docs/` for persistent operator-visible records.

## Planned minimal changes
1. Add `CLAUDE.md` Agent Upgrade Policy.
2. Add `.claude/settings.json` with conservative denylist + hooks (where supported).
3. Add specialist agents:
   - `.claude/agents/runtime-upgrader.md`
   - `.claude/agents/runtime-verifier.md`
4. Add scripts:
   - `scripts/agent-post-edit-checks.sh`
   - `scripts/persist-runtime-report.sh`
5. Add docs:
   - `docs/upgrade-results.md`
   - `docs/rollback.md`

## Safety constraints
- No production/deploy credential changes.
- No secret reads required.
- Keep changes additive and easy to revert with git restore.
