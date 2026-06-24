# Rollback Guide

## Roll back the 2026-06-15 site content revamp

```bash
git restore --staged --worktree src/App.tsx src/main.tsx src/BuddyChatPage.tsx src/currentProjectData.ts src/ProjectsPage.tsx src/distributionData.ts src/ServicesPage.tsx src/ContactPage.tsx docs/upgrade-results.md docs/rollback.md docs/site-page-audit-2026-06-15.md docs/route-preservation-plan-2026-06-15.md docs/pr-review-note-2026-06-15.md
```

If the branch has already been committed, revert the PR commits or restore those paths from `main` and rerun the site checks.

## Roll back only docs

```bash
git restore --staged --worktree docs/upgrade-results.md docs/rollback.md docs/site-page-audit-2026-06-15.md docs/route-preservation-plan-2026-06-15.md docs/pr-review-note-2026-06-15.md
```

## Post-rollback sanity check

```bash
git status --short
npm run check
npm test
npm run build
```
