#!/usr/bin/env python3
"""Render the MicroFit DMG background at Retina resolution.

The Finder window is 660×400 pt. The PNG is 1320×800 px at 144 DPI so
macOS treats it as 660×400 pt and stays sharp on Retina displays.

Icon centers (points), matching tauri.conf.json:
  MicroFit.app     (180, 196)
  Applications     (480, 196)
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src-tauri" / "dmg" / "background.png"

SCALE = 2
WIDTH_PT = 660
HEIGHT_PT = 400
WIDTH = WIDTH_PT * SCALE
HEIGHT = HEIGHT_PT * SCALE

APP_POS = (180, 196)

FONT_MEDIUM = Path("/usr/share/fonts/truetype/macos/Inter-Medium.ttf")
FONT_REGULAR = Path("/usr/share/fonts/truetype/macos/Inter-Regular.ttf")


def pt(value: float) -> int:
    return int(round(value * SCALE))


def lerp(a: int, b: int, t: float) -> int:
    return int(round(a + (b - a) * t))


def mix(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return (lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t))


def draw_background() -> Image.Image:
    top = (247, 249, 252)
    bottom = (238, 242, 247)
    image = Image.new("RGB", (WIDTH, HEIGHT), top)
    pixels = image.load()
    for y in range(HEIGHT):
        t = y / (HEIGHT - 1)
        # Keep the icon-label band light so Finder's black labels stay readable.
        eased = t * t * (3 - 2 * t)
        color = mix(top, bottom, eased * 0.7)
        for x in range(WIDTH):
            pixels[x, y] = color
    return image


def draw_arrow(draw: ImageDraw.ImageDraw) -> None:
    y = pt(APP_POS[1])
    x0 = pt(262)
    x1 = pt(398)
    color = (0, 122, 255, 255)
    stroke = max(pt(2.5), 3)

    draw.line((x0, y, x1 - pt(12), y), fill=color, width=stroke)

    head = [
        (x1, y),
        (x1 - pt(14), y - pt(8)),
        (x1 - pt(14), y + pt(8)),
    ]
    draw.polygon(head, fill=color)


def draw_centered_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    y_pt: float,
    font: ImageFont.FreeTypeFont,
    fill: tuple[int, int, int],
) -> None:
    bbox = draw.textbbox((0, 0), text, font=font)
    text_w = bbox[2] - bbox[0]
    x = (WIDTH - text_w) / 2 - bbox[0]
    y = pt(y_pt) - bbox[1]
    draw.text((x, y), text, font=font, fill=fill)


def render() -> Image.Image:
    if not FONT_MEDIUM.exists() or not FONT_REGULAR.exists():
        raise SystemExit("Inter fonts are required to render the DMG background.")

    image = draw_background().convert("RGBA")

    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw_arrow(draw)

    title_font = ImageFont.truetype(str(FONT_MEDIUM), pt(22))
    hint_font = ImageFont.truetype(str(FONT_REGULAR), pt(13))
    draw_centered_text(draw, "MicroFit", 46, title_font, (27, 36, 48, 255))
    draw_centered_text(draw, "Auf Programme ziehen", 332, hint_font, (84, 96, 112, 255))

    return Image.alpha_composite(image, overlay).convert("RGB")


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    image = render()
    image.save(OUT, format="PNG", dpi=(144, 144), optimize=True)
    print(f"Wrote {OUT} ({image.size[0]}×{image.size[1]} @ 144 DPI)")


if __name__ == "__main__":
    main()
