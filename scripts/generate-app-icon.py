#!/usr/bin/env python3
"""Generate a macOS-style MicroFit squircle icon and derived Tauri assets."""

from __future__ import annotations

import struct
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ICON_DIR = ROOT / "src-tauri" / "icons"
PUBLIC_DIR = ROOT / "public"
MASTER_SIZE = 1024
MARGIN_RATIO = 0.10
SQUIRCLE_N = 5.0


def squircle_mask(size: int, margin: int, n: float) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    pixels = mask.load()
    cx = cy = (size - 1) / 2
    radius = (size / 2) - margin
    for y in range(size):
        ny = abs((y - cy) / radius)
        for x in range(size):
            nx = abs((x - cx) / radius)
            value = nx**n + ny**n
            if value <= 1:
                pixels[x, y] = 255
            elif value < 1.035:
                pixels[x, y] = int(255 * (1.035 - value) / 0.035)
    return mask.filter(ImageFilter.GaussianBlur(radius=0.6))


def gradient_fill(size: int) -> Image.Image:
    yy, xx = np.mgrid[0:size, 0:size]
    t = (xx / (size - 1) * 0.42) + (yy / (size - 1) * 0.58)
    top = np.array([46, 38, 112], dtype=np.float32)
    mid = np.array([38, 92, 168], dtype=np.float32)
    bottom = np.array([42, 186, 206], dtype=np.float32)
    rgb = np.zeros((size, size, 3), dtype=np.float32)
    lower = t < 0.55
    upper = ~lower
    lt = np.clip(t / 0.55, 0, 1)[..., None]
    ut = np.clip((t - 0.55) / 0.45, 0, 1)[..., None]
    rgb[lower] = top * (1 - lt[lower]) + mid * lt[lower]
    rgb[upper] = mid * (1 - ut[upper]) + bottom * ut[upper]
    image = Image.fromarray(rgb.astype(np.uint8), mode="RGB").convert("RGBA")
    return image


def add_sheen(image: Image.Image) -> Image.Image:
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    width, height = image.size
    draw.ellipse(
        (-width * 0.18, -height * 0.42, width * 1.18, height * 0.48),
        fill=(255, 255, 255, 58),
    )
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=width * 0.035))
    return Image.alpha_composite(image, overlay)


def draw_emblem(image: Image.Image) -> Image.Image:
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    size = image.size[0]
    cx = size / 2
    glow = Image.new("RGBA", image.size, (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)

    head_r = size * 0.055
    head_cy = size * 0.355
    glow_draw.ellipse(
        (cx - head_r * 1.35, head_cy - head_r * 1.35, cx + head_r * 1.35, head_cy + head_r * 1.35),
        fill=(255, 255, 255, 70),
    )
    body = (
        cx - size * 0.048,
        size * 0.43,
        cx + size * 0.048,
        size * 0.63,
    )
    glow_draw.rounded_rectangle(body, radius=size * 0.04, fill=(255, 255, 255, 70))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=size * 0.018))
    overlay = Image.alpha_composite(overlay, glow)

    draw.ellipse(
        (cx - head_r, head_cy - head_r, cx + head_r, head_cy + head_r),
        fill=(248, 251, 255, 245),
    )
    draw.rounded_rectangle(body, radius=size * 0.04, fill=(248, 251, 255, 245))
    arm_w = size * 0.034
    draw.rounded_rectangle(
        (cx - size * 0.20, size * 0.455, cx - size * 0.055, size * 0.455 + arm_w),
        radius=arm_w / 2,
        fill=(248, 251, 255, 240),
    )
    draw.rounded_rectangle(
        (cx + size * 0.055, size * 0.455, cx + size * 0.20, size * 0.455 + arm_w),
        radius=arm_w / 2,
        fill=(248, 251, 255, 240),
    )
    draw.rounded_rectangle(
        (cx - size * 0.095, size * 0.62, cx - size * 0.028, size * 0.735),
        radius=size * 0.03,
        fill=(248, 251, 255, 240),
    )
    draw.rounded_rectangle(
        (cx + size * 0.028, size * 0.62, cx + size * 0.095, size * 0.735),
        radius=size * 0.03,
        fill=(248, 251, 255, 240),
    )
    return Image.alpha_composite(image, overlay)


def render_master() -> Image.Image:
    margin = int(MASTER_SIZE * MARGIN_RATIO)
    canvas = Image.new("RGBA", (MASTER_SIZE, MASTER_SIZE), (0, 0, 0, 0))
    fill = add_sheen(gradient_fill(MASTER_SIZE))
    fill = draw_emblem(fill)
    mask = squircle_mask(MASTER_SIZE, margin, SQUIRCLE_N)
    canvas.paste(fill, (0, 0), mask)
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


def main() -> None:
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    master = render_master()
    master.save(ICON_DIR / "icon-1024.png")
    master.resize((512, 512), Image.Resampling.LANCZOS).save(ICON_DIR / "icon.png")
    master.resize((32, 32), Image.Resampling.LANCZOS).save(ICON_DIR / "32x32.png")
    master.resize((128, 128), Image.Resampling.LANCZOS).save(ICON_DIR / "128x128.png")
    master.resize((256, 256), Image.Resampling.LANCZOS).save(ICON_DIR / "128x128@2x.png")
    master.resize((32, 32), Image.Resampling.LANCZOS).save(ICON_DIR / "tray.png")
    ico_sizes = [(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    master.save(ICON_DIR / "icon.ico", sizes=ico_sizes)
    write_icns(ICON_DIR / "icon.icns", master)
    master.resize((64, 64), Image.Resampling.LANCZOS).save(PUBLIC_DIR / "favicon.png")
    print(f"Wrote macOS squircle icons to {ICON_DIR}")


if __name__ == "__main__":
    main()
