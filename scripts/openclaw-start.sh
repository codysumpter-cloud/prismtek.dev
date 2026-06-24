#!/usr/bin/env bash
set -euo pipefail

PORT="${OPENCLAW_GATEWAY_PORT:-8081}"

if ! command -v openclaw >/dev/null 2>&1; then
  echo "openclaw CLI is not installed in this container."
  exit 1
fi

openclaw doctor --non-interactive || true

exec openclaw gateway --dev --allow-unconfigured --bind loopback --port "${PORT}" --force
