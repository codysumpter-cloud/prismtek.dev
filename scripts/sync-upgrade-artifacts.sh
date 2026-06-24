#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_REPO="${1:-$ROOT_DIR/../bmo-stack}"

if [[ ! -d "$TARGET_REPO/.git" ]]; then
  echo "[sync] target repo not found at: $TARGET_REPO"
  echo "[sync] usage: bash scripts/sync-upgrade-artifacts.sh /absolute/path/to/bmo-stack"
  exit 2
fi

copy_file() {
  local src="$1"
  local rel="$2"
  local dst="$TARGET_REPO/$rel"
  mkdir -p "$(dirname "$dst")"
  cp "$src" "$dst"
  echo "[sync] copied $rel"
}

copy_file "$ROOT_DIR/CLAUDE.md" "CLAUDE.md"
copy_file "$ROOT_DIR/.claude/settings.json" ".claude/settings.json"
copy_file "$ROOT_DIR/.claude/agents/runtime-upgrader.md" ".claude/agents/runtime-upgrader.md"
copy_file "$ROOT_DIR/.claude/agents/runtime-verifier.md" ".claude/agents/runtime-verifier.md"
copy_file "$ROOT_DIR/scripts/agent-post-edit-checks.sh" "scripts/agent-post-edit-checks.sh"
copy_file "$ROOT_DIR/scripts/persist-runtime-report.sh" "scripts/persist-runtime-report.sh"
copy_file "$ROOT_DIR/docs/upgrade-plan.md" "docs/upgrade-plan.md"
copy_file "$ROOT_DIR/docs/upgrade-results.md" "docs/upgrade-results.md"
copy_file "$ROOT_DIR/docs/rollback.md" "docs/rollback.md"

chmod +x "$TARGET_REPO/scripts/agent-post-edit-checks.sh" "$TARGET_REPO/scripts/persist-runtime-report.sh"

echo "[sync] done"
