#!/usr/bin/env python3
import argparse
import os
import pathlib
import signal
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]

def wait_for(url: str, timeout: int = 90) -> None:
    import urllib.request
    deadline = time.time() + timeout
    last_error = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=3) as response:
                if 200 <= response.status < 500:
                    return
        except Exception as exc:
            last_error = exc
        time.sleep(2)
    raise RuntimeError(f"timed out waiting for {url}: {last_error}")

def spawn(command: list[str], env: dict[str, str]):
    return subprocess.Popen(command, cwd=ROOT, env=env)

def terminate_all(processes):
    for process in processes:
        if process and process.poll() is None:
            process.terminate()
    for process in processes:
        if process and process.poll() is None:
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", default="local")
    parser.add_argument("--no-openclaw", action="store_true")
    parser.add_argument("--restart", action="store_true")
    args = parser.parse_args()

    env = os.environ.copy()
    subprocess.run(["python3", "scripts/bootstrap_runtime.py", "--profile", args.profile], cwd=ROOT, check=True)
    subprocess.run(["npm", "run", "build"], cwd=ROOT, check=True)

    processes = []

    try:
        if not args.no_openclaw and env.get("OPENCLAW_REQUIRED", "true").lower() == "true":
            processes.append(spawn(["bash", "scripts/openclaw-start.sh"], env))
            time.sleep(3)

        processes.append(
            spawn(
                [
                    "npx",
                    "wrangler",
                    "dev",
                    "--config",
                    "workers/pixel-snake-live/wrangler.local.jsonc",
                    "--port",
                    "8788",
                ],
                env,
            )
        )

        time.sleep(5)

        processes.append(
            spawn(
                [
                    "npx",
                    "wrangler",
                    "pages",
                    "dev",
                    "dist",
                    "--config",
                    "wrangler.local.jsonc",
                    "--port",
                    "8787",
                    "--do",
                    "PIXEL_SNAKE_LOBBY=PixelSnakeLobby@prismtek-pixel-snake-live",
                    "--do",
                    "PIXEL_SNAKE_ARENAS=PixelSnakeArenaRoom@prismtek-pixel-snake-live",
                ],
                env,
            )
        )

        wait_for("http://127.0.0.1:8787/")
        subprocess.run(
            ["python3", "scripts/smoke_test.py", "--base-url", "http://127.0.0.1:8787"] + (["--skip-openclaw"] if args.no_openclaw else []),
            cwd=ROOT,
            check=True,
        )

        print("stack ready:")
        print("- site: http://127.0.0.1:8787/")
        print("- pixel snake worker: http://127.0.0.1:8788/")
        if not args.no_openclaw:
            print(f"- openclaw: http://127.0.0.1:{env.get('OPENCLAW_GATEWAY_PORT', '8081')}/")
        print("press Ctrl+C to stop")

        def handle_signal(_sig, _frame):
            raise KeyboardInterrupt()

        signal.signal(signal.SIGINT, handle_signal)
        signal.signal(signal.SIGTERM, handle_signal)

        while True:
            for process in processes:
                if process.poll() is not None:
                    raise RuntimeError(f"child process exited early: {process.args}")
            time.sleep(2)

    except KeyboardInterrupt:
        print("stopping stack...")
    finally:
        terminate_all(processes)

if __name__ == "__main__":
    main()
