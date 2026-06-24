#!/usr/bin/env python3
import argparse
import json
import pathlib
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
RUNTIME_DIR = ROOT / ".runtime"
STATE_FILE = RUNTIME_DIR / "bootstrap.json"
ENV_EXAMPLE = ROOT / ".env.example"
ENV_FILE = ROOT / ".env"

REQUIRED_FILES = [
    ROOT / "package.json",
    ROOT / "wrangler.jsonc",
    ROOT / "workers" / "pixel-snake-live" / "wrangler.jsonc",
    ROOT / "config" / "runtime" / "openclaw-source.lock.json",
]

def has_binary(name: str) -> bool:
    if shutil.which(name):
        return True
    return (ROOT / "node_modules" / ".bin" / name).exists()

def ensure_binary(name: str) -> None:
    if not has_binary(name):
        raise SystemExit(f"missing required binary: {name}")

def run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True, cwd=ROOT)

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", default="local")
    args = parser.parse_args()

    missing = [str(path.relative_to(ROOT)) for path in REQUIRED_FILES if not path.exists()]
    if missing:
        raise SystemExit("missing required repo files: " + ", ".join(missing))

    for binary in ("node", "npm", "python3"):
        ensure_binary(binary)

    RUNTIME_DIR.mkdir(exist_ok=True)

    if ENV_EXAMPLE.exists() and not ENV_FILE.exists():
        ENV_FILE.write_text(ENV_EXAMPLE.read_text())

    if not (ROOT / "node_modules").exists():
        run(["npm", "ci"])

    ensure_binary("wrangler")

    STATE_FILE.write_text(json.dumps({
        "profile": args.profile,
        "cwd": str(ROOT),
        "nodeModulesPresent": (ROOT / "node_modules").exists(),
    }, indent=2))
    print(f"bootstrap complete for profile={args.profile}")

if __name__ == "__main__":
    main()
