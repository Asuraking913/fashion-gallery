#!/usr/bin/env python3
"""
Batch background removal via the remove.bg API.

Reads every image under public/looks/<collection>/ and writes the cutout to
public/looks-cutout/<collection>/ with the same filename. Originals are never
modified, so this is safe to re-run and easy to abandon.

Setup
-----
    export REMOVEBG_API_KEY=your_key_here      # from remove.bg/api

Usage
-----
    # One image first — check the result before spending credits on the rest.
    python scripts/removebg.py --limit 1

    # All images, preview resolution (free tier: 50 credits/month, <=0.25MP out)
    python scripts/removebg.py

    # Full resolution (consumes paid credits)
    python scripts/removebg.py --size full

Credits
-------
`--size preview` is free-tier friendly but returns roughly 625x400 for a
portrait source. `--size full` returns the source resolution and bills a full
credit per image. The script prints the credit cost reported by the API after
each call so you can watch the spend.
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

try:
    import requests
except ImportError:
    sys.exit("requests is required:  .venv-rembg/bin/pip install requests")

API_URL = "https://api.remove.bg/v1.0/removebg"
ROOT = Path(__file__).resolve().parent.parent
SRC_ROOT = ROOT / "public" / "looks"
OUT_ROOT = ROOT / "public" / "looks-cutout"


def read_key_from_env_file() -> str | None:
    """Pull REMOVEBG_API_KEY out of .env.local without needing python-dotenv."""
    env_path = ROOT / ".env.local"
    if not env_path.exists():
        return None
    for line in env_path.read_text().splitlines():
        line = line.strip()
        if line.startswith("REMOVEBG_API_KEY="):
            return line.split("=", 1)[1].strip().strip("\"'")
    return None


def process(path: Path, out_path: Path, api_key: str, size: str, bg_color: str | None) -> bool:
    """Send one image to remove.bg. Returns True on success."""
    data = {"size": size, "format": "png"}
    if bg_color:
        # Flattens onto a solid colour instead of leaving alpha — useful if the
        # cutouts are going straight onto the gallery's background.
        data["bg_color"] = bg_color

    with path.open("rb") as handle:
        response = requests.post(
            API_URL,
            files={"image_file": handle},
            data=data,
            headers={"X-Api-Key": api_key},
            timeout=90,
        )

    if response.status_code != 200:
        # The API returns a JSON error body; surface it rather than a bare code.
        try:
            detail = response.json()["errors"][0]["title"]
        except Exception:
            detail = response.text[:160]
        print(f"  FAILED {path.name}: HTTP {response.status_code} — {detail}")
        return False

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(response.content)

    charged = response.headers.get("X-Credits-Charged", "?")
    kb = len(response.content) // 1024
    print(f"  ok {path.name} -> {out_path.relative_to(ROOT)} ({kb}KB, {charged} credit)")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Remove backgrounds via remove.bg")
    parser.add_argument(
        "--size",
        choices=["preview", "full"],
        default="preview",
        help="preview = free tier (<=0.25MP out); full = paid credit per image",
    )
    parser.add_argument("--limit", type=int, default=0, help="stop after N images (0 = all)")
    parser.add_argument(
        "--bg-color",
        default=None,
        help="flatten onto a hex colour instead of transparency, e.g. ebe8e4",
    )
    parser.add_argument(
        "--collection",
        default=None,
        help="only process one folder, e.g. summer",
    )
    args = parser.parse_args()

    api_key = os.environ.get("REMOVEBG_API_KEY") or read_key_from_env_file()
    if not api_key:
        return print("Set REMOVEBG_API_KEY in .env.local or the environment.") or 1

    if not SRC_ROOT.exists():
        return print(f"No source images at {SRC_ROOT}") or 1

    images = sorted(
        p
        for p in SRC_ROOT.rglob("*.png")
        if args.collection is None or p.parent.name == args.collection
    )
    if args.limit:
        images = images[: args.limit]

    if not images:
        return print("No images matched.") or 1

    print(f"{len(images)} image(s), size={args.size}")
    if args.size == "full":
        print("NOTE: --size full bills one paid credit per image.")

    done = failed = 0
    for path in images:
        out_path = OUT_ROOT / path.parent.name / path.name
        if out_path.exists():
            print(f"  skip {path.name} (already done)")
            continue
        if process(path, out_path, api_key, args.size, args.bg_color):
            done += 1
        else:
            failed += 1
        # Stay well clear of the rate limit (500 images/min on paid plans).
        time.sleep(0.6)

    print(f"\ndone: {done} ok, {failed} failed -> {OUT_ROOT.relative_to(ROOT)}")
    return 1 if failed and not done else 0


if __name__ == "__main__":
    raise SystemExit(main())
