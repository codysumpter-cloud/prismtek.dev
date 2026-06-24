#!/usr/bin/env python3
import argparse
import json
import urllib.error
import urllib.request

def fetch_json(url: str):
    with urllib.request.urlopen(url, timeout=10) as response:
        return response.status, json.loads(response.read().decode("utf-8"))

def fetch_status(url: str):
    with urllib.request.urlopen(url, timeout=10) as response:
        return response.status

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://127.0.0.1:8787")
    parser.add_argument("--openclaw-url", default="http://127.0.0.1:8081/")
    parser.add_argument("--skip-openclaw", action="store_true")
    args = parser.parse_args()

    root_status = fetch_status(args.base_url + "/")
    assert 200 <= root_status < 400, "site root is not reachable"

    runtime_status, runtime_payload = fetch_json(args.base_url + "/api/runtime-status")
    assert runtime_status in (200, 503), "runtime status endpoint missing"
    assert "publicChat" in runtime_payload, "runtime status payload is incomplete"

    session_status, session_payload = fetch_json(args.base_url + "/wp-json/prismtek/v1/session")
    assert session_status == 200, "session endpoint failed"
    assert session_payload.get("ok") is True, "session payload invalid"

    if not args.skip_openclaw:
        try:
            openclaw_status = fetch_status(args.openclaw_url)
            assert openclaw_status in (200, 401), "openclaw dashboard not reachable"
        except urllib.error.HTTPError as exc:
            assert exc.code in (200, 401), "openclaw dashboard not reachable"

    print("smoke test: OK")

if __name__ == "__main__":
    main()
