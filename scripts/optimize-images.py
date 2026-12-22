#!/usr/bin/env python3
"""Resize and recompress show images. Safe to re-run.

Writes:
  - optimized originals in place when a file is oversized
  - assets/images/derived/<name>-960.jpg card crops for grids
"""

from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIRS = [
    ROOT / "assets" / "images" / "showcase",
    ROOT / "assets" / "images" / "shows",
    ROOT / "assets" / "images" / "press",
]
DERIVED = ROOT / "assets" / "images" / "derived"
MAX_EDGE = 1920
CARD_WIDTH = 960
JPEG_QUALITY = 82
CARD_QUALITY = 78
SKIP_UNDER_BYTES = 280_000


def iter_images():
    for folder in SOURCE_DIRS:
        if not folder.exists():
            continue
        for path in sorted(folder.rglob("*")):
            if path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                yield path


def save_jpeg(image: Image.Image, dest: Path, quality: int) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    rgb = image.convert("RGB")
    rgb.save(dest, format="JPEG", quality=quality, optimize=True, progressive=True)


def optimize_original(path: Path) -> None:
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im)
        width, height = im.size
        longest = max(width, height)
        needs_resize = longest > MAX_EDGE
        needs_compress = path.stat().st_size > SKIP_UNDER_BYTES or needs_resize
        if not needs_compress:
            print(f"keep  {path.relative_to(ROOT)} ({width}x{height}, {path.stat().st_size // 1024}KB)")
            write_card(path, im)
            return

        work = im.copy()
        if needs_resize:
            work.thumbnail((MAX_EDGE, MAX_EDGE), Image.Resampling.LANCZOS)

        suffix = path.suffix.lower()
        before = path.stat().st_size
        if suffix == ".png":
            work.save(path, format="PNG", optimize=True)
        elif suffix == ".webp":
            work.save(path, format="WEBP", quality=JPEG_QUALITY, method=6)
        else:
            save_jpeg(work, path, JPEG_QUALITY)
        after = path.stat().st_size
        print(
            f"opt   {path.relative_to(ROOT)} {width}x{height} -> {work.size[0]}x{work.size[1]} "
            f"{before // 1024}KB -> {after // 1024}KB"
        )
        write_card(path, work)


def write_card(path: Path, image: Image.Image) -> None:
    DERIVED.mkdir(parents=True, exist_ok=True)
    dest = DERIVED / f"{path.stem}-960.jpg"
    card = image.convert("RGB")
    if card.width > CARD_WIDTH:
        ratio = CARD_WIDTH / card.width
        card = card.resize((CARD_WIDTH, max(1, round(card.height * ratio))), Image.Resampling.LANCZOS)
    save_jpeg(card, dest, CARD_QUALITY)
    print(f"card  {dest.relative_to(ROOT)} ({card.size[0]}x{card.size[1]}, {dest.stat().st_size // 1024}KB)")


def main() -> None:
    os.chdir(ROOT)
    count = 0
    for path in iter_images():
        optimize_original(path)
        count += 1
    print(f"Processed {count} image(s).")


if __name__ == "__main__":
    main()
