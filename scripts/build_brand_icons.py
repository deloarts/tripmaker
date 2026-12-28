#!/usr/bin/env python3
"""
Draws the app's mark, the folded map that also stands for the trips in the
navigation, until the product has its own logo, and writes every icon the app
ships from it: the favicon and the installed app's icons.

Usage:
    python3 scripts/build_brand_icons.py

The icons change rarely, so this is a manual tool, not part of the build. Run
it after changing the geometry or the colours below and commit its output.
The PNGs are rendered with rsvg-convert when it is on the PATH (librsvg2-bin on
Debian and Ubuntu, librsvg on Homebrew), otherwise with the CairoSVG package.
Pillow writes favicon.ico.

Two installed-app icons fill their whole square on purpose. iOS paints the
transparent parts of apple-touch-icon.png black before it rounds the corners
itself, and Android crops a maskable icon to its launcher's shape, keeping only
the centre circle of 80 percent, so the mark there is smaller.
"""

import io
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC = REPO_ROOT / "frontend" / "public"
ICONS = PUBLIC / "icons"

# The theme-color of frontend/index.html.
MARK = "#17705F"
BACKGROUND = "#EEF8F5"

# "map-outline" of Material Design Icons (Apache License 2.0), the icon font the
# app uses, drawn on a square of 24.
MARK_PATH = (
    "M20.5,3L20.34,3.03L15,5.1L9,3L3.36,4.9C3.15,4.97 3,5.15 3,5.38V20.5"
    "A0.5,0.5 0 0,0 3.5,21L3.66,20.97L9,18.9L15,21L20.64,19.1"
    "C20.85,19.03 21,18.85 21,18.62V3.5A0.5,0.5 0 0,0 20.5,3"
    "M10,5.47L14,6.87V18.53L10,17.13V5.47M5,6.46L8,5.45V17.15L5,18.31V6.46"
    "M19,17.54L16,18.55V6.86L19,5.7V17.54Z"
)

# The mark's bounding box in its own coordinates.
X0, Y0, X1, Y1 = 3, 3, 21, 21
HEIGHT = Y1 - Y0
CENTRE_X, CENTRE_Y = (X0 + X1) / 2, (Y0 + Y1) / 2


def placed(cx: float, cy: float, height: float) -> str:
    """The mark scaled to the given height and centred on (cx, cy)."""
    scale = height / HEIGHT
    dx, dy = cx - CENTRE_X * scale, cy - CENTRE_Y * scale
    return (
        f'<g transform="translate({dx:.3f},{dy:.3f}) scale({scale:.4f})">'
        f'<path d="{MARK_PATH}" fill="{MARK}"/>'
        "</g>"
    )


def document(size: int, body: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
        f'viewBox="0 0 {size} {size}">{body}</svg>\n'
    )


def tile(size: int, mark_ratio: float, radius: float = 0) -> str:
    """A light square with the mark centred on it. Without a radius the square
    fills the image, for the icons the platform crops itself."""
    corner = f' rx="{radius}"' if radius else ""
    background = f'<rect width="{size}" height="{size}"{corner} fill="{BACKGROUND}"/>'
    return document(size, background + placed(size / 2, size / 2, size * mark_ratio))


def render(svg: str, size: int) -> bytes:
    """The SVG as a PNG of size by size pixels."""
    if shutil.which("rsvg-convert"):
        result = subprocess.run(
            ["rsvg-convert", "-w", str(size), "-h", str(size)],
            input=svg.encode(),
            capture_output=True,
            check=True,
        )
        return result.stdout
    try:
        import cairosvg  # type: ignore[import-not-found]
    except ImportError:
        sys.exit("Needs rsvg-convert on the PATH or the cairosvg package.")
    png: bytes = cairosvg.svg2png(bytestring=svg.encode(), output_width=size, output_height=size)
    return png


def main() -> int:
    ICONS.mkdir(parents=True, exist_ok=True)

    # The rounded tile for browsers and desktops, which show an icon as it is.
    app_tile = tile(512, 0.6, radius=112)
    # The favicon has no tile, so the mark fills nearly the whole square.
    favicon = document(32, placed(16, 16, 30))
    # Full-bleed squares for the platforms that apply their own mask.
    maskable = tile(512, 0.5)
    apple = tile(180, 0.58)

    outputs: dict[Path, bytes] = {
        PUBLIC / "favicon.svg": favicon.encode(),
        ICONS / "icon-192.png": render(app_tile, 192),
        ICONS / "icon-512.png": render(app_tile, 512),
        ICONS / "icon-maskable-512.png": render(maskable, 512),
        ICONS / "apple-touch-icon.png": render(apple, 180),
    }

    ico = io.BytesIO()
    Image.open(io.BytesIO(render(favicon, 48))).save(
        ico, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)]
    )
    outputs[PUBLIC / "favicon.ico"] = ico.getvalue()

    for path, content in outputs.items():
        path.write_bytes(content)
        print(path.relative_to(REPO_ROOT))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
