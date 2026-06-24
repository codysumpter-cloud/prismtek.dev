# Mission Control ↔ bmo-stack sync notes

This repo (`prismtek-site`) contains Mission Control UI and site runtime surfaces.
The BMO runtime policy/agent upgrade artifacts can be mirrored to your `bmo-stack` repo so both repos stay aligned.

## Repo discovery result in this workspace

As of this change, no local `bmo-stack` git repo was found under `/workspace`.

## Sync command

When `bmo-stack` exists locally, run:

```bash
bash scripts/sync-upgrade-artifacts.sh /absolute/path/to/bmo-stack
```

If your layout is sibling repos, this also works:

```bash
bash scripts/sync-upgrade-artifacts.sh ../bmo-stack
```

## What is synced

- `CLAUDE.md`
- `.claude/settings.json`
- `.claude/agents/runtime-upgrader.md`
- `.claude/agents/runtime-verifier.md`
- `scripts/agent-post-edit-checks.sh`
- `scripts/persist-runtime-report.sh`
- `docs/upgrade-plan.md`
- `docs/upgrade-results.md`
- `docs/rollback.md`

## Safety

- Sync is file-copy only and does not change secrets or deployment credentials.
- Destination repo must already exist and be a git repository.

## End-to-end sync + PR automation

Use the helper below to sync artifacts and open a PR in `bmo-stack` when GitHub CLI/auth are available:

```bash
bash scripts/sync-and-pr-bmo-stack.sh ../bmo-stack
```

If `bmo-stack` is not present locally, set `BMO_STACK_REPO_URL` and rerun to auto-clone first:

```bash
BMO_STACK_REPO_URL=https://github.com/<you>/bmo-stack.git \
  bash scripts/sync-and-pr-bmo-stack.sh ../bmo-stack
```
