#!/usr/bin/env python3
"""Cut the user squircle onto a transparent macOS icon canvas and write Tauri assets."""

from __future__ import annotations

import struct
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ICON_DIR = ROOT / "src-tauri" / "icons"
PUBLIC_DIR = ROOT / "public"
SOURCE_ICON = Path(__file__).resolve().parent / "user-custom-icon.png"
MASTER_SIZE = 1024
SQUIRCLE_SIZE = 824
SQUIRCLE_N = 5.0


def squircle_mask(size: int, n: float = SQUIRCLE_N) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    pixels = mask.load()
    center = (size - 1) / 2
    radius = size / 2
    for y in range(size):
        ny = abs((y - center) / radius)
        for x in range(size):
            nx = abs((x - center) / radius)
            value = nx**n + ny**n
            if value <= 1:
                pixels[x, y] = 255
            elif value < 1.04:
                pixels[x, y] = int(255 * (1.04 - value) / 0.04)
    return mask.filter(ImageFilter.GaussianBlur(radius=0.55))


def detect_squircle_box(image: Image.Image) -> tuple[int, int, int, int]:
    rgb = np.array(image.convert("RGB")).astype(np.float32)
    height, width = rgb.shape[:2]
    luminance = rgb.mean(axis=2)

    def first_white_row(start: int, stop: int, step: int) -> int:
        for y in range(start, stop, step):
            if luminance[y, width // 2] >= 248 and rgb[y, width // 2, 0] >= 246:
                return y
        raise RuntimeError("Could not find the squircle's vertical edge.")

    def first_white_col(start: int, stop: int, step: int) -> int:
        for x in range(start, stop, step):
            if luminance[height // 2, x] >= 248 and rgb[height // 2, x, 0] >= 246:
                return x
        raise RuntimeError("Could not find the squircle's horizontal edge.")

    top = first_white_row(0, height, 1)
    left = first_white_col(0, width, 1)
    right = first_white_col(width - 1, -1, -1)
    # Sample several columns: the center and ring can interrupt a single scan.
    bottoms: list[int] = []
    for fraction in (0.18, 0.28, 0.72, 0.82):
        side_x = left + int((right - left) * fraction)
        for y in range(height - 1, top, -1):
            if luminance[y, side_x] >= 246 and rgb[y, side_x, 0] >= 242:
                bottoms.append(y)
                break
    if not bottoms:
        raise RuntimeError("Could not find the squircle's lower edge.")
    return left, top, right + 1, max(bottoms) + 1


def rect_squircle_mask(width: int, height: int, n: float = SQUIRCLE_N) -> Image.Image:
    mask = Image.new("L", (width, height), 0)
    pixels = mask.load()
    cx = (width - 1) / 2
    cy = (height - 1) / 2
    rx = width / 2
    ry = height / 2
    for y in range(height):
        ny = abs((y - cy) / ry)
        for x in range(width):
            nx = abs((x - cx) / rx)
            value = nx**n + ny**n
            if value <= 1:
                pixels[x, y] = 255
            elif value < 1.04:
                pixels[x, y] = int(255 * (1.04 - value) / 0.04)
    return mask.filter(ImageFilter.GaussianBlur(radius=0.55))


def cut_source_squircle(source: Image.Image) -> Image.Image:
    box = detect_squircle_box(source)
    cropped = source.convert("RGBA").crop(box)
    source_mask = rect_squircle_mask(cropped.size[0], cropped.size[1])
    cut = Image.new("RGBA", cropped.size, (0, 0, 0, 0))
    cut.paste(cropped, (0, 0), source_mask)
    scaled = cut.resize((SQUIRCLE_SIZE, SQUIRCLE_SIZE), Image.Resampling.LANCZOS)
    mask = squircle_mask(SQUIRCLE_SIZE)
    finished = Image.new("RGBA", (SQUIRCLE_SIZE, SQUIRCLE_SIZE), (0, 0, 0, 0))
    finished.paste(scaled, (0, 0), mask)
    return finished


def add_soft_shadow(canvas: Image.Image, squircle: Image.Image, origin: tuple[int, int]) -> None:
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    silhouette = Image.new("RGBA", squircle.size, (18, 24, 38, 0))
    silhouette.putalpha(squircle.getchannel("A").point(lambda value: int(value * 0.28)))
    shadow.paste(silhouette, (origin[0], origin[1] + 10), silhouette)
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=18))
    canvas.alpha_composite(shadow)


def render_master() -> Image.Image:
    source = Image.open(SOURCE_ICON)
    squircle = cut_source_squircle(source)
    canvas = Image.new("RGBA", (MASTER_SIZE, MASTER_SIZE), (0, 0, 0, 0))
    origin = ((MASTER_SIZE - SQUIRCLE_SIZE) // 2, (MASTER_SIZE - SQUIRCLE_SIZE) // 2)
    add_soft_shadow(canvas, squircle, origin)
    canvas.alpha_composite(squircle, origin)
    return canvas


def png_bytes(image: Image.Image) -> bytes:
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def write_icns(path: Path, master: Image.Image) -> None:
    entries = [
        (b"icp4", 16),
        (b"icp5", 32),
        (b"ic11", 64),
        (b"ic12", 128),
        (b"ic07", 128),
        (b"ic13", 256),
        (b"ic08", 256),
        (b"ic14", 512),
        (b"ic09", 512),
        (b"ic10", 1024),
    ]
    chunks = []
    for ostype, size in entries:
        data = png_bytes(master.resize((size, size), Image.Resampling.LANCZOS))
        chunks.append(ostype + struct.pack(">I", len(data) + 8) + data)
    body = b"".join(chunks)
    path.write_bytes(b"icns" + struct.pack(">I", len(body) + 8) + body)


def assert_transparent_corners(image: Image.Image) -> None:
    rgba = image.convert("RGBA")
    width, height = rgba.size
    corners = [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1)]
    for point in corners:
        if rgba.getpixel(point)[3] != 0:
            raise RuntimeError(f"Icon corner {point} is not fully transparent.")


def main() -> None:
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    master = render_master()
    assert_transparent_corners(master)
    master.save(ICON_DIR / "icon-1024.png")
    master.resize((512, 512), Image.Resampling.LANCZOS).save(ICON_DIR / "icon.png")
    master.resize((32, 32), Image.Resampling.LANCZOS).save(ICON_DIR / "32x32.png")
    master.resize((128, 128), Image.Resampling.LANCZOS).save(ICON_DIR / "128x128.png")
    master.resize((256, 256), Image.Resampling.LANCZOS).save(ICON_DIR / "128x128@2x.png")
    master.resize((32, 32), Image.Resampling.LANCZOS).save(ICON_DIR / "tray.png")
    master.save(ICON_DIR / "icon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    write_icns(ICON_DIR / "icon.icns", master)
    master.resize((64, 64), Image.Resampling.LANCZOS).save(PUBLIC_DIR / "favicon.png")
    print(f"Wrote transparent squircle icons to {ICON_DIR}")


if __name__ == "__main__":
    main()
