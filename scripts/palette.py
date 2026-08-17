#!/usr/bin/env python3
"""
Derive a card background colour for every cutout.

For each image in public/looks-cutout/, this samples only the *opaque* pixels
(the subject — the background is already gone), finds the dominant hue, and
emits a muted tint of it. The tint is deliberately desaturated and lightened:
the card is a ground for the figure to stand on, not a competing colour field.

Writes lib/palette.json, consumed by lib/looks.ts.

Usage:
    .venv-rembg/bin/python scripts/palette.py
"""

from __future__ import annotations

import colorsys
import json
from collections import Counter
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "looks-cutout"
OUT = ROOT / "lib" / "palette.json"

# Ignore near-transparent pixels and the thin semi-transparent halo left at a
# cutout's edge, which is a blend with the *old* background and would skew the
# result toward the colour we just removed.
ALPHA_FLOOR = 250


def dominant_tint(path: Path) -> str:
    image = Image.open(path).convert("RGBA")
    # Downsample first: colour statistics don't need full resolution, and this
    # turns a ~0.25MP scan into a few thousand pixels.
    image.thumbnail((160, 160))
    pixels = list(image.get_flattened_data() if hasattr(image, "get_flattened_data") else image.getdata())

    buckets: Counter[tuple[int, int, int]] = Counter()
    for r, g, b, a in pixels:
        if a < ALPHA_FLOOR:
            continue
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        # Skip near-greys and near-blacks: a puffer jacket is most of the
        # subject by area but says nothing about the look's colour identity.
        if s < 0.18 or l < 0.12 or l > 0.94:
            continue
        # Quantise to coarse hue bands so similar shades reinforce each other.
        buckets[(round(h * 24), round(s * 6), round(l * 6))] += 1

    if not buckets:
        # Fully neutral image (all black/white/grey) — fall back to a warm stone
        # that matches the gallery ground rather than inventing a colour.
        return "#e4e0da"

    (hb, sb, lb), _ = buckets.most_common(1)[0]
    hue = hb / 24

    # Push toward a soft, low-chroma backdrop: enough colour to echo the image,
    # light enough that a dark subject still reads against it.
    r, g, b = colorsys.hls_to_rgb(hue, 0.86, min(0.42, max(0.18, sb / 6)))
    return f"#{round(r * 255):02x}{round(g * 255):02x}{round(b * 255):02x}"


def main() -> int:
    if not SRC.exists():
        print(f"No cutouts at {SRC}")
        return 1

    palette: dict[str, str] = {}
    for path in sorted(SRC.rglob("*.png")):
        key = f"{path.parent.name}/{path.stem}"
        palette[key] = dominant_tint(path)
        print(f"  {key}  {palette[key]}")

    OUT.write_text(json.dumps(palette, indent=2, sort_keys=True) + "\n")
    print(f"\n{len(palette)} colours -> {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
