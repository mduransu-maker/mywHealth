#!/usr/bin/env python3
"""Rasterize selected Flow frames into centered, uniformly light silhouettes."""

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
]


def rasterize(svg: Path, png: Path) -> None:
    subprocess.check_call(
        ["rsvg-convert", "-w", str(RENDER), "-h", str(RENDER), "-o", str(png), str(svg)]
    )


def flood_exterior(transparent: np.ndarray) -> np.ndarray:
    height, width = transparent.shape
    seen = np.zeros_like(transparent, dtype=bool)
    queue: deque[tuple[int, int]] = deque()

    def push(y: int, x: int) -> None:
        if transparent[y, x] and not seen[y, x]:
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
            if 0 <= ny < height and 0 <= nx < width:
                push(ny, nx)
    return seen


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


def keep_figure_components(opaque: np.ndarray) -> np.ndarray:
    """Keep the figure and nearby body parts; drop distant specks and stray hands."""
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
    # SVG parts of one body can sit ~60px apart at 1024px; 28px dropped legs and torsos.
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


def solidify_head(mask: np.ndarray) -> np.ndarray:
    """Fill open face cutouts that connect to the background and read as dark skin."""
    ys, xs = np.where(mask)
    if len(ys) == 0:
        return mask
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    box_h = max(1, y1 - y0)
    box_w = max(1, x1 - x0)
    out = mask.copy()
    lying = box_w > box_h * 1.15

    if not lying:
        y_end = min(y1, y0 + int(box_h * 0.30))
        max_span = max(14, int(box_w * 0.36))
        for y in range(y0, y_end + 1):
            row = np.flatnonzero(out[y, x0 : x1 + 1])
            if row.size < 2:
                continue
            span = int(row[-1] - row[0])
            if span <= max_span:
                out[y, x0 + int(row[0]) : x0 + int(row[-1]) + 1] = True
        return out

    # Lying poses carry the head at one horizontal end.
    for start, end in ((x0, x0 + int(box_w * 0.24)), (x1 - int(box_w * 0.24), x1)):
        max_span = max(14, int(box_h * 0.55))
        for x in range(start, end + 1):
            col = np.flatnonzero(out[y0 : y1 + 1, x])
            if col.size < 2:
                continue
            span = int(col[-1] - col[0])
            if span <= max_span:
                out[y0 + int(col[0]) : y0 + int(col[-1]) + 1, x] = True
    return out


def clean_mask(alpha: np.ndarray) -> np.ndarray:
    opaque = alpha > 40
    kept = keep_figure_components(opaque)
    if not kept.any():
        return kept

    figure = int(kept.sum())
    if figure == 0:
        return kept

    ys, xs = np.where(kept)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    box_h = max(1, y1 - y0)
    box_w = max(1, x1 - x0)

    transparent = ~kept
    exterior = flood_exterior(transparent)
    holes = transparent & ~exterior
    lying = box_w > box_h * 1.15
    for blob in components(holes):
        area = len(blob)
        ratio = area / figure
        # Keep large structural openings such as chair seats and bent-arm gaps.
        if ratio > 0.18:
            continue
        cy = sum(point[0] for point in blob) / area
        cx = sum(point[1] for point in blob) / area
        in_head_top = cy <= y0 + box_h * 0.32
        in_head_side = cx <= x0 + box_w * 0.28 or cx >= x1 - box_w * 0.28
        # Enclosed face, eye, and mouth cutouts read as dark skin on the glass surface.
        if in_head_top or (lying and in_head_side):
            for y, x in blob:
                kept[y, x] = True
    return solidify_head(kept)


def drop_distant_specks(mask: np.ndarray) -> np.ndarray:
    """Remove small marks that sit apart from the figure, such as stray hands."""
    blobs = components(mask)
    if len(blobs) <= 1:
        return mask
    blobs.sort(key=len, reverse=True)
    kept = np.zeros_like(mask)
    body_limit = max(80, int(len(blobs[0]) * 0.08))
    body = [blob for blob in blobs if len(blob) >= body_limit]
    anchor = blob_bbox(body[0])
    for blob in body[1:]:
        box = blob_bbox(blob)
        anchor = (
            min(anchor[0], box[0]),
            min(anchor[1], box[1]),
            max(anchor[2], box[2]),
            max(anchor[3], box[3]),
        )
    for blob in blobs:
        box = blob_bbox(blob)
        if len(blob) >= body_limit or boxes_near(anchor, box, 10):
            for y, x in blob:
                kept[y, x] = True
    return kept


def mask_to_image(mask: np.ndarray) -> Image.Image:
    rgba = np.zeros((mask.shape[0], mask.shape[1], 4), dtype=np.uint8)
    rgba[mask] = FILL
    return Image.fromarray(rgba, "RGBA")


def place_on_canvas(image: Image.Image, scale: float, origin: tuple[float, float]) -> Image.Image:
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    width = max(1, int(round(image.width * scale)))
    height = max(1, int(round(image.height * scale)))
    resized = image.resize((width, height), Image.Resampling.LANCZOS)
    # Recolor after resize so interpolation cannot introduce gray fringe as a second fill.
    arr = np.array(resized)
    solid = arr[:, :, 3] > 24
    arr[solid, 0] = FILL[0]
    arr[solid, 1] = FILL[1]
    arr[solid, 2] = FILL[2]
    arr[~solid] = (0, 0, 0, 0)
    resized = Image.fromarray(arr, "RGBA")
    canvas.paste(resized, (int(round(origin[0])), int(round(origin[1]))), resized)
    # Paste blends partial alpha against transparent black and can leave gray fringe.
    painted = np.array(canvas)
    visible = painted[:, :, 3] > 0
    painted[visible, 0] = FILL[0]
    painted[visible, 1] = FILL[1]
    painted[visible, 2] = FILL[2]
    return Image.fromarray(painted, "RGBA")


def center_of_mass(mask: np.ndarray) -> tuple[float, float]:
    ys, xs = np.where(mask)
    return float(xs.mean()), float(ys.mean())


def prepare_exercise(exercise_id: str) -> dict[str, float]:
    source_dir = SOURCE / exercise_id
    if not source_dir.exists():
        source_dir = OUT / exercise_id
    frames: list[Image.Image] = []
    masks: list[np.ndarray] = []
    tmp = Path("/tmp/flow-prep")
    tmp.mkdir(exist_ok=True)

    for index in range(3):
        svg = source_dir / f"frame-0{index}.svg"
        raw = tmp / f"{exercise_id}-{index}.png"
        if not raw.exists():
            rasterize(svg, raw)
        alpha = np.array(Image.open(raw).convert("RGBA"))[:, :, 3]
        mask = clean_mask(alpha)
        masks.append(mask)
        frames.append(mask_to_image(mask))

    union = np.zeros_like(masks[0])
    for mask in masks:
        union |= mask
    ys, xs = np.where(union)
    box_w = int(xs.max() - xs.min() + 1)
    box_h = int(ys.max() - ys.min() + 1)
    scale = (CANVAS * TARGET) / max(box_w, box_h)
    com_x, com_y = center_of_mass(union)

    # Keep the union inside the canvas if center-of-mass placement would clip a wide pose.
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
    for index, frame in enumerate(frames):
        origin = (
            half - com_x * scale + shift_x,
            half - com_y * scale + shift_y,
        )
        placed = place_on_canvas(frame, scale, origin)
        cleaned = drop_distant_specks(np.array(placed)[:, :, 3] > 40)
        painted = np.zeros((CANVAS, CANVAS, 4), dtype=np.uint8)
        source = np.array(placed)
        painted[cleaned] = source[cleaned]
        visible = painted[:, :, 3] > 0
        painted[visible, 0] = FILL[0]
        painted[visible, 1] = FILL[1]
        painted[visible, 2] = FILL[2]
        Image.fromarray(painted, "RGBA").save(dest / f"frame-0{index}.png")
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


def face_opacity(exercise_id: str) -> float:
    image = Image.open(OUT / exercise_id / "frame-00.png").convert("RGBA")
    arr = np.array(image)
    alpha = arr[:, :, 3] > 40
    ys, xs = np.where(alpha)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    head = alpha[y0 : y0 + max(8, int((y1 - y0) * 0.22)), x0 : x1 + 1]
    if not head.any():
        return 0.0
    hys, hxs = np.where(head)
    crop = head[hys.min() : hys.max() + 1, hxs.min() : hxs.max() + 1]
    return float(crop.mean())


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Flow dataset missing at {SOURCE}")

    report = {}
    for exercise_id in EXERCISE_IDS:
        report[exercise_id] = prepare_exercise(exercise_id)
        report[exercise_id]["headFill"] = round(face_opacity(exercise_id), 3)
        print(exercise_id, report[exercise_id])

    Path("/tmp/flow-normalize-report.json").write_text(json.dumps(report, indent=2) + "\n")

    from audit_flow_assets import audit

    checked = audit()
    if checked["issues"]:
        raise SystemExit("silhouette audit failed: " + "; ".join(checked["issues"]))


if __name__ == "__main__":
    main()
