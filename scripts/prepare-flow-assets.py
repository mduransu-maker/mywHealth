#!/usr/bin/env python3
"""Rasterize selected Flow frames into centered warm-white figures.

The original SVGs already contain the inner contour gaps that separate the
head, face, arms, and overlapping body parts. Earlier prep filled those gaps
and turned many poses into blank blobs. This script keeps the original alpha,
including anti-aliased contour lines, and only normalizes color, framing, and
stray specks.
"""

from __future__ import annotations

import json
import subprocess
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path("/tmp/flow-exercise-dataset/assets")
OUT = ROOT / "public" / "flow"
FILL = (244, 242, 237, 255)
RENDER = 1024
CANVAS = 512
TARGET = 0.78

EXERCISE_IDS = [
    "1403",
    "0716",
    "0721",
    "0690",
    "1548",
    "1167",
    "0669",
    "1373",
    "1271",
    "1687",
    "1405",
    "1368",
    "0659",
    "0794",
    "0817",
    "1390",
    "0002",
    "1398",
    "0689",
    "0624",
    "3132",
    "1685",
    "2368",
    "3470",
    "3769",
    "0276",
    "3013",
    "0662",
    "0493",
    "1004",
    "0993",
    "1022",
    "0997",
    "1017",
    "1003",
    "1369",
    "1016",
    "0977",
    "0628",
    "1760",
    "0293",
    "0292",
    "1459",
    "0294",
    "0417",
    "0405",
    "0413",
    "0336",
    "0300",
    "1494",
    "1346",
    "1362",
    "1363",
    "3147",
    "1364",
    "1424",
    "2567",
    "1419",
    "1585",
    "1358",
]


def rasterize(svg: Path, png: Path) -> None:
    subprocess.check_call(
        ["rsvg-convert", "-w", str(RENDER), "-h", str(RENDER), "-o", str(png), str(svg)]
    )


def components(mask: np.ndarray) -> list[list[tuple[int, int]]]:
    height, width = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    found: list[list[tuple[int, int]]] = []
    ys, xs = np.where(mask)
    for y, x in zip(ys.tolist(), xs.tolist()):
        if seen[y, x]:
            continue
        queue: deque[tuple[int, int]] = deque([(y, x)])
        seen[y, x] = True
        points: list[tuple[int, int]] = []
        while queue:
            cy, cx = queue.popleft()
            points.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < height and 0 <= nx < width and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    queue.append((ny, nx))
        found.append(points)
    return found


def blob_bbox(blob: list[tuple[int, int]]) -> tuple[int, int, int, int]:
    ys = [point[0] for point in blob]
    xs = [point[1] for point in blob]
    return min(ys), min(xs), max(ys), max(xs)


def boxes_near(
    a: tuple[int, int, int, int],
    b: tuple[int, int, int, int],
    gap: int,
) -> bool:
    ay0, ax0, ay1, ax1 = a
    by0, bx0, by1, bx1 = b
    return not (ay1 + gap < by0 or by1 + gap < ay0 or ax1 + gap < bx0 or bx1 + gap < ax0)


def keep_figure_mask(opaque: np.ndarray) -> np.ndarray:
    """Keep the figure and nearby body parts; drop distant specks and stray marks."""
    kept = np.zeros_like(opaque)
    blobs = components(opaque)
    if not blobs:
        return kept
    blobs.sort(key=len, reverse=True)
    largest = blobs[0]
    for y, x in largest:
        kept[y, x] = True
    anchor = blob_bbox(largest)
    min_area = max(40, int(len(largest) * 0.012))
    gap = 96
    pending = [blob for blob in blobs[1:] if len(blob) >= min_area]
    changed = True
    while changed:
        changed = False
        next_pending: list[list[tuple[int, int]]] = []
        for blob in pending:
            box = blob_bbox(blob)
            if boxes_near(anchor, box, gap):
                for y, x in blob:
                    kept[y, x] = True
                anchor = (
                    min(anchor[0], box[0]),
                    min(anchor[1], box[1]),
                    max(anchor[2], box[2]),
                    max(anchor[3], box[3]),
                )
                changed = True
            else:
                next_pending.append(blob)
        pending = next_pending
    return kept


def paint_fill(image: Image.Image) -> Image.Image:
    arr = np.array(image.convert("RGBA"))
    visible = arr[:, :, 3] > 0
    arr[visible, 0] = FILL[0]
    arr[visible, 1] = FILL[1]
    arr[visible, 2] = FILL[2]
    arr[~visible] = (0, 0, 0, 0)
    return Image.fromarray(arr, "RGBA")


def apply_keep_mask(image: Image.Image, kept: np.ndarray) -> Image.Image:
    arr = np.array(image.convert("RGBA"))
    arr[~kept] = (0, 0, 0, 0)
    return paint_fill(Image.fromarray(arr, "RGBA"))


def drop_distant_specks(image: Image.Image) -> Image.Image:
    arr = np.array(image.convert("RGBA"))
    mask = arr[:, :, 3] > 40
    blobs = components(mask)
    if len(blobs) <= 1:
        return paint_fill(image)
    blobs.sort(key=len, reverse=True)
    body_limit = max(80, int(len(blobs[0]) * 0.08))
    body = [blob for blob in blobs if len(blob) >= body_limit]
    if not body:
        return paint_fill(image)
    anchor = blob_bbox(body[0])
    for blob in body[1:]:
        box = blob_bbox(blob)
        anchor = (
            min(anchor[0], box[0]),
            min(anchor[1], box[1]),
            max(anchor[2], box[2]),
            max(anchor[3], box[3]),
        )
    kept = np.zeros_like(mask)
    for blob in blobs:
        box = blob_bbox(blob)
        if len(blob) >= body_limit or boxes_near(anchor, box, 10):
            for y, x in blob:
                kept[y, x] = True
    # Keep anti-aliased fringe around retained opaque pixels.
    fringe = kept.copy()
    fringe[1:, :] |= kept[:-1, :]
    fringe[:-1, :] |= kept[1:, :]
    fringe[:, 1:] |= kept[:, :-1]
    fringe[:, :-1] |= kept[:, 1:]
    arr[~(fringe | (arr[:, :, 3] > 0) & kept)] = (0, 0, 0, 0)
    arr[~fringe] = (0, 0, 0, 0)
    return paint_fill(Image.fromarray(arr, "RGBA"))


def center_of_mass(mask: np.ndarray) -> tuple[float, float]:
    ys, xs = np.where(mask)
    return float(xs.mean()), float(ys.mean())


def place_on_canvas(image: Image.Image, scale: float, origin: tuple[float, float]) -> Image.Image:
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    width = max(1, int(round(image.width * scale)))
    height = max(1, int(round(image.height * scale)))
    resized = paint_fill(image.resize((width, height), Image.Resampling.LANCZOS))
    canvas.paste(resized, (int(round(origin[0])), int(round(origin[1]))), resized)
    return paint_fill(canvas)


def prepare_exercise(exercise_id: str) -> dict[str, float]:
    source_dir = SOURCE / exercise_id
    if not source_dir.exists():
        raise SystemExit(f"missing Flow frames for {exercise_id} at {source_dir}")

    frames: list[Image.Image] = []
    masks: list[np.ndarray] = []
    tmp = Path("/tmp/flow-prep")
    tmp.mkdir(exist_ok=True)

    for index in range(3):
        svg = source_dir / f"frame-0{index}.svg"
        raw = tmp / f"{exercise_id}-{index}.png"
        rasterize(svg, raw)
        painted = paint_fill(Image.open(raw))
        alpha = np.array(painted)[:, :, 3]
        kept = keep_figure_mask(alpha > 40)
        cleaned = apply_keep_mask(painted, kept)
        frames.append(cleaned)
        masks.append(np.array(cleaned)[:, :, 3] > 40)

    union = np.zeros_like(masks[0])
    for mask in masks:
        union |= mask
    ys, xs = np.where(union)
    box_w = int(xs.max() - xs.min() + 1)
    box_h = int(ys.max() - ys.min() + 1)
    scale = (CANVAS * TARGET) / max(box_w, box_h)
    com_x, com_y = center_of_mass(union)

    half = CANVAS / 2
    min_x = half - (com_x - xs.min()) * scale
    max_x = half + (xs.max() - com_x) * scale
    min_y = half - (com_y - ys.min()) * scale
    max_y = half + (ys.max() - com_y) * scale
    shift_x = 0.0
    shift_y = 0.0
    margin = CANVAS * 0.06
    if min_x < margin:
        shift_x = margin - min_x
    elif max_x > CANVAS - margin:
        shift_x = (CANVAS - margin) - max_x
    if min_y < margin:
        shift_y = margin - min_y
    elif max_y > CANVAS - margin:
        shift_y = (CANVAS - margin) - max_y

    dest = OUT / exercise_id
    dest.mkdir(parents=True, exist_ok=True)
    origin = (
        half - com_x * scale + shift_x,
        half - com_y * scale + shift_y,
    )
    for index, frame in enumerate(frames):
        placed = drop_distant_specks(place_on_canvas(frame, scale, origin))
        placed.save(dest / f"frame-0{index}.png")
        svg_path = dest / f"frame-0{index}.svg"
        if svg_path.exists():
            svg_path.unlink()

    placed_union = np.zeros((CANVAS, CANVAS), dtype=bool)
    for index in range(3):
        alpha = np.array(Image.open(dest / f"frame-0{index}.png"))[:, :, 3] > 40
        placed_union |= alpha
    pcx, pcy = center_of_mass(placed_union)
    return {
        "comX": round(pcx, 2),
        "comY": round(pcy, 2),
        "scale": round(scale, 4),
    }


def contour_gap_ratio(exercise_id: str, frame_index: int = 0) -> float:
    image = Image.open(OUT / exercise_id / f"frame-0{frame_index}.png").convert("RGBA")
    alpha = np.array(image)[:, :, 3] > 40
    ys, xs = np.where(alpha)
    if ys.size == 0:
        return 0.0
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    crop = alpha[y0 : y1 + 1, x0 : x1 + 1]
    trans = ~crop
    height, width = trans.shape
    seen = np.zeros_like(trans)
    queue: deque[tuple[int, int]] = deque()

    def push(y: int, x: int) -> None:
        if 0 <= y < height and 0 <= x < width and trans[y, x] and not seen[y, x]:
            seen[y, x] = True
            queue.append((y, x))

    for x in range(width):
        push(0, x)
        push(height - 1, x)
    for y in range(height):
        push(y, 0)
        push(y, width - 1)
    while queue:
        y, x = queue.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            push(ny, nx)
    holes = trans & ~seen
    return float(holes.mean()) if holes.size else 0.0


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Flow dataset missing at {SOURCE}")

    report = {}
    for exercise_id in EXERCISE_IDS:
        report[exercise_id] = prepare_exercise(exercise_id)
        report[exercise_id]["contourGaps"] = round(contour_gap_ratio(exercise_id), 4)
        print(exercise_id, report[exercise_id])

    Path("/tmp/flow-normalize-report.json").write_text(json.dumps(report, indent=2) + "\n")

    from audit_flow_assets import audit

    checked = audit()
    if checked["issues"]:
        raise SystemExit("silhouette audit failed: " + "; ".join(checked["issues"]))


if __name__ == "__main__":
    main()
