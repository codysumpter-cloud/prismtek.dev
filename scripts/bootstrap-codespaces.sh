#!/usr/bin/env bash
set -euo pipefail
python3 scripts/bootstrap_runtime.py --profile codespaces "$@"
