# Rollback Guide

## Fast rollback (all upgrade artifacts)

```bash
git restore --staged --worktree CLAUDE.md .claude docs/upgrade-plan.md docs/upgrade-results.md docs/rollback.md scripts/agent-post-edit-checks.sh scripts/persist-runtime-report.sh
```

## Roll back only settings/hooks

```bash
git restore --staged --worktree .claude/settings.json .claude/agents/runtime-upgrader.md .claude/agents/runtime-verifier.md
```

## Roll back only scripts

```bash
git restore --staged --worktree scripts/agent-post-edit-checks.sh scripts/persist-runtime-report.sh
```

## Roll back only docs

```bash
git restore --staged --worktree docs/upgrade-plan.md docs/upgrade-results.md docs/rollback.md
```

## Post-rollback sanity check

```bash
git status --short
```
