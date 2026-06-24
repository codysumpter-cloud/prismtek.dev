#!/usr/bin/env python3
import argparse
import json
import os
import subprocess
import sys

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--require-healthy", action="store_true")
    args = parser.parse_args()

    port = os.environ.get("OPENCLAW_GATEWAY_PORT", "8081")
    command = ["openclaw", "gateway", "status", "--json", "--url", f"http://127.0.0.1:{port}"]

    try:
        result = subprocess.run(command, capture_output=True, text=True, check=False)
    except FileNotFoundError:
        print("openclaw status: binary missing")
        raise SystemExit(1 if args.require_healthy else 0)

    stdout = result.stdout.strip()
    stderr = result.stderr.strip()
    healthy = False

    if stdout:
        try:
            payload = json.loads(stdout)
            healthy = bool(
                payload.get("healthy")
                or payload.get("ok")
                or payload.get("running")
                or payload.get("reachable")
            )
        except json.JSONDecodeError:
            healthy = False

    if result.returncode == 0 and not healthy:
        healthy = True

    if healthy:
        print(f"openclaw status: healthy on port {port}")
        return

    print(f"openclaw status: unhealthy on port {port}")
    if stdout:
        print(stdout)
    if stderr:
        print(stderr)
    if args.require_healthy:
        raise SystemExit(1)

if __name__ == "__main__":
    main()
