# Rollback Guide

## Fast rollback (all upgrade artifacts)

```bash
git restore --staged --worktree CLAUDE.md .claude docs/upgrade-plan.md docs/upgrade-results.md docs/rollback.md scripts/agent-post-edit-checks.sh scripts/persist-runtime-report.sh
```

## Roll back only the 2026-06-15 site content revamp

```bash
git restore --staged --worktree src/main.tsx src/RevampedApp.tsx src/BuddyChatPage.tsx src/ProjectsPage.tsx src/currentProjectData.ts docs/upgrade-results.md docs/rollback.md
```

If the branch has already been committed, revert the PR commits or restore those paths from `main` and rerun the site checks.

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
npm run check
npm test
npm run build
```
