#!/usr/bin/env python3
import argparse
import json
import os
import pathlib
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "src" / "data" / "workstation-manifest.json"
LOCK_FILE = ROOT / "config" / "runtime" / "openclaw-source.lock.json"

def has_binary(name: str) -> bool:
    if shutil.which(name):
        return True
    return (ROOT / "node_modules" / ".bin" / name).exists()

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", default="local")
    parser.add_argument("--check-openclaw-lock", action="store_true")
    parser.add_argument("--no-openclaw", action="store_true")
    args = parser.parse_args()

    problems: list[str] = []

    for binary in ("node", "npm", "python3", "wrangler"):
        if not has_binary(binary):
            problems.append(f"missing binary: {binary}")

    for path in (
        ROOT / "package.json",
        ROOT / "wrangler.jsonc",
        ROOT / "workers" / "pixel-snake-live" / "wrangler.jsonc",
        ROOT / ".env.example",
        ROOT / "RUNBOOK.md",
    ):
        if not path.exists():
            problems.append(f"missing file: {path.relative_to(ROOT)}")

    if args.check_openclaw_lock and not LOCK_FILE.exists():
        problems.append("missing OpenClaw source lock")

    if MANIFEST.exists():
        data = json.loads(MANIFEST.read_text())
        for shortcut in data.get("documentShortcuts", []):
            rel = shortcut.get("path")
            if rel and not (ROOT / rel).exists():
                problems.append(f"manifest references missing doc: {rel}")

    if not args.no_openclaw and os.environ.get("OPENCLAW_REQUIRED", "true").lower() == "true":
        if not has_binary("openclaw"):
            problems.append("missing binary: openclaw")

    if problems:
        print(f"runtime doctor: FAIL ({args.profile})")
        for problem in problems:
            print(f"- {problem}")
        raise SystemExit(1)

    print(f"runtime doctor: OK ({args.profile})")

if __name__ == "__main__":
    main()
