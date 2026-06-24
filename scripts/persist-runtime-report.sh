#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

CHANGED=""
VERIFY=""
RISKS=""
NEXT=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --changed) CHANGED="${2:-}"; shift 2 ;;
    --verify) VERIFY="${2:-}"; shift 2 ;;
    --risks) RISKS="${2:-}"; shift 2 ;;
    --next) NEXT="${2:-}"; shift 2 ;;
    *) echo "Unknown arg: $1"; exit 1 ;;
  esac
done

mkdir -p docs
: "${CHANGED:=unspecified}"
: "${VERIFY:=not provided}"
: "${RISKS:=not provided}"
: "${NEXT:=not provided}"

STAMP="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

cat >> docs/upgrade-results.md <<EOF2

## Session report - ${STAMP}

- Changed: ${CHANGED}
- Verification: ${VERIFY}
- Open risks: ${RISKS}
- Next recommended upgrade: ${NEXT}
EOF2

echo "[report] appended docs/upgrade-results.md"
