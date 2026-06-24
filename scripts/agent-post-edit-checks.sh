#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[post-edit] starting minimal verification"

run_cmd() {
  echo "[post-edit] $*"
  "$@"
}

# 1) repo-native verifier (if present and low-friction)
if [[ -x scripts/task_verify.py && -f TASK_STATE.md ]]; then
  echo "[post-edit] repo-native verifier detected (task_verify.py requires a plan), skipping auto-run."
fi

# 2) Node-based checks (smallest meaningful set)
if [[ -f package.json ]]; then
  if npm run --silent check --if-present >/dev/null 2>&1; then
    run_cmd npm run check
  elif npm run --silent test --if-present >/dev/null 2>&1; then
    run_cmd npm test -- --test-reporter=spec
  elif npm run --silent build --if-present >/dev/null 2>&1; then
    run_cmd npm run build
  fi
fi

# 3) Python fallback checks
if [[ -f pyproject.toml || -f requirements.txt ]]; then
  if command -v pytest >/dev/null 2>&1; then
    run_cmd pytest -q
  elif command -v ruff >/dev/null 2>&1; then
    run_cmd ruff check .
  fi
fi

# 4) Rust fallback checks
if [[ -f Cargo.toml ]] && command -v cargo >/dev/null 2>&1; then
  run_cmd cargo check
fi

# 5) Lightweight secret scan for edited tracked files
mapfile -t changed_files < <(git diff --name-only --diff-filter=ACM HEAD)
if [[ ${#changed_files[@]} -gt 0 ]]; then
  patterns='(BEGIN (RSA|OPENSSH|EC|DSA) PRIVATE KEY|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|ghp_[0-9A-Za-z]{36}|xox[baprs]-|-----BEGIN PRIVATE KEY-----)'
  for file in "${changed_files[@]}"; do
    [[ -f "$file" ]] || continue
    case "$file" in
      *.md|*.txt|*.json|*.yml|*.yaml|*.xml|*.sh|*.bash|*.py|*.js|*.mjs|*.cjs|*.ts|*.tsx|*.jsx|*.html|*.css)
        # Avoid self-matching scanner pattern definitions in this script.
        [[ "$file" == "scripts/agent-post-edit-checks.sh" ]] && continue
        hits="$(grep -nE "$patterns" "$file" | grep -v "patterns='" || true)"
        if [[ -n "$hits" ]]; then
          echo "[post-edit] potential secret/private key pattern found in $file"
          echo "$hits"
          exit 1
        fi
        ;;
      *)
        ;;
    esac
  done
fi

echo "[post-edit] verification complete: PASS"
