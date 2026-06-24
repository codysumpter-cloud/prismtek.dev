#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_REPO="${1:-$ROOT_DIR/../bmo-stack}"
BRANCH_NAME="chore/runtime-upgrade-sync-$(date -u +%Y%m%d%H%M%S)"

if [[ ! -d "$TARGET_REPO/.git" ]]; then
  if [[ -n "${BMO_STACK_REPO_URL:-}" ]]; then
    echo "[sync-pr] cloning bmo-stack from BMO_STACK_REPO_URL into $TARGET_REPO"
    git clone "$BMO_STACK_REPO_URL" "$TARGET_REPO"
  else
    echo "[sync-pr] bmo-stack repo not found at $TARGET_REPO"
    echo "[sync-pr] set BMO_STACK_REPO_URL to allow automatic clone, then rerun."
    exit 2
  fi
fi

echo "[sync-pr] syncing upgrade artifacts"
bash "$ROOT_DIR/scripts/sync-upgrade-artifacts.sh" "$TARGET_REPO"

pushd "$TARGET_REPO" >/dev/null

if [[ -z "$(git status --porcelain)" ]]; then
  echo "[sync-pr] no changes to commit in $TARGET_REPO"
  popd >/dev/null
  exit 0
fi

git checkout -b "$BRANCH_NAME"
git add CLAUDE.md .claude scripts docs
git commit -m "Sync runtime self-upgrade artifacts from prismtek-site"

if git remote get-url origin >/dev/null 2>&1 && command -v gh >/dev/null 2>&1; then
  echo "[sync-pr] pushing branch and opening GitHub PR"
  git push -u origin "$BRANCH_NAME"
  gh pr create \
    --title "Sync runtime self-upgrade artifacts from prismtek-site" \
    --body "Automated sync of policy, agent specs, scripts, and docs from prismtek-site."
  echo "[sync-pr] PR created"
else
  echo "[sync-pr] branch committed locally: $BRANCH_NAME"
  echo "[sync-pr] gh CLI or origin remote missing; push and PR must be completed manually."
fi

popd >/dev/null
