#!/usr/bin/env python3
"""Build a labeled preview composite of the MicroFit DMG window.

This is a mockup assembled from the DMG background and icons. It is not a
Finder screenshot.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BACKGROUND = ROOT / "src-tauri" / "dmg" / "background.png"
DEFAULT_ICON = ROOT / "src-tauri" / "icons" / "icon-1024.png"
SCALE = 2
APP_POS = (180, 196)
APPS_POS = (480, 196)
ICON_PT = 128
FONT_REGULAR = Path("/usr/share/fonts/truetype/macos/Inter-Regular.ttf")
FONT_MEDIUM = Path("/usr/share/fonts/truetype/macos/Inter-Medium.ttf")
MAC_FONT = Path("/System/Library/Fonts/SFNS.ttf")
MAC_FONT_FALLBACK = Path("/System/Library/Fonts/Helvetica.ttc")


def load_font(size: int, medium: bool = False) -> ImageFont.ImageFont:
    candidates = []
    if medium:
        candidates.append(FONT_MEDIUM)
    candidates.extend([FONT_REGULAR, MAC_FONT, MAC_FONT_FALLBACK])
    for path in candidates:
        if path.exists():
            try:
                return ImageFont.truetype(str(path), size)
            except OSError:
                continue
    return ImageFont.load_default()


def applications_icon(size: int) -> Image.Image:
    icon = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(icon)
    draw.rounded_rectangle(
        (int(size * 0.11), int(size * 0.30), int(size * 0.89), int(size * 0.84)),
        radius=int(size * 0.09),
        fill=(86, 168, 245, 255),
    )
    draw.rounded_rectangle(
        (int(size * 0.11), int(size * 0.23), int(size * 0.46), int(size * 0.38)),
        radius=int(size * 0.05),
        fill=(64, 148, 232, 255),
    )
    return icon


def paste_center(base: Image.Image, img: Image.Image, cx: int, cy: int) -> None:
    base.alpha_composite(img, (cx - img.size[0] // 2, cy - img.size[1] // 2))


def render(background_path: Path, icon_path: Path) -> Image.Image:
    background = Image.open(background_path).convert("RGBA")
    icon = Image.open(icon_path).convert("RGBA").resize(
        (ICON_PT * SCALE, ICON_PT * SCALE),
        Image.Resampling.LANCZOS,
    )
    folder = applications_icon(ICON_PT * SCALE)

    window_body = background.copy()
    paste_center(window_body, icon, APP_POS[0] * SCALE, APP_POS[1] * SCALE)
    paste_center(window_body, folder, APPS_POS[0] * SCALE, APPS_POS[1] * SCALE)

    draw = ImageDraw.Draw(window_body)
    label_font = load_font(13 * SCALE)
    for text, cx in (("MicroFit", APP_POS[0] * SCALE), ("Applications", APPS_POS[0] * SCALE)):
        bbox = draw.textbbox((0, 0), text, font=label_font)
        text_w = bbox[2] - bbox[0]
        y = APP_POS[1] * SCALE + (ICON_PT * SCALE) // 2 + 8
        draw.text((cx - text_w / 2, y), text, font=label_font, fill=(0, 0, 0, 255))

    chrome_h = 28 * SCALE
    caption_h = 36 * SCALE
    canvas = Image.new(
        "RGB",
        (window_body.size[0], window_body.size[1] + chrome_h + caption_h),
        (236, 236, 236),
    )
    chrome = ImageDraw.Draw(canvas)
    chrome.rectangle((0, 0, canvas.size[0], chrome_h), fill=(246, 246, 246))
    for i, color in enumerate(((255, 95, 87), (255, 189, 46), (40, 200, 64))):
        x = 14 * SCALE + i * 18 * SCALE
        r = 6 * SCALE
        chrome.ellipse((x, 8 * SCALE, x + 2 * r, 8 * SCALE + 2 * r), fill=color)
    title_font = load_font(12 * SCALE, medium=True)
    title = "MicroFit"
    tb = chrome.textbbox((0, 0), title, font=title_font)
    chrome.text(
        ((canvas.size[0] - (tb[2] - tb[0])) / 2, 7 * SCALE),
        title,
        font=title_font,
        fill=(60, 60, 60),
    )
    canvas.paste(window_body.convert("RGB"), (0, chrome_h))

    caption = ImageDraw.Draw(canvas)
    caption.rectangle(
        (0, chrome_h + window_body.size[1], canvas.size[0], canvas.size[1]),
        fill=(32, 36, 44),
    )
    caption_font = load_font(12 * SCALE, medium=True)
    label = "Preview composite — not a Finder screenshot"
    cb = caption.textbbox((0, 0), label, font=caption_font)
    caption.text(
        (
            (canvas.size[0] - (cb[2] - cb[0])) / 2,
            chrome_h + window_body.size[1] + 10 * SCALE,
        ),
        label,
        font=caption_font,
        fill=(245, 247, 250),
    )
    return canvas


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--background", type=Path, default=DEFAULT_BACKGROUND)
    parser.add_argument("--icon", type=Path, default=DEFAULT_ICON)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    render(args.background, args.icon).save(args.out, format="PNG")
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()
