# CLAUDE.md

## Agent Upgrade Policy

- Always prefer small, reversible upgrades.
- Never change main/production directly if branching is available.
- Always verify changes before stopping.
- Never read secrets unless explicitly asked.
- Never change deploy credentials, publishing config, or approval policy without explicit human approval.
- Always record plan, results, and rollback steps.
- Use the runtime-upgrader worker for runtime/stack improvement.
- Use the runtime-verifier worker before considering the job complete.

## Local upgrade loop (repo-default)

1. Inspect current runtime and stack signals (`package.json`, Python/Rust manifests, CI files, scripts).
2. Update `docs/upgrade-plan.md` with intended minimal, reversible changes.
3. Apply smallest useful changes.
4. Run `scripts/agent-post-edit-checks.sh`.
5. Append a compact report via `scripts/persist-runtime-report.sh`.
6. Ensure `docs/rollback.md` reflects exact undo commands.

## Scope & safety

- This file is policy for repo-local agent operations only.
- If local platform hook features are unavailable, emulate them with scripts and document the gap in `docs/upgrade-results.md`.
