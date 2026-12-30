#!/usr/bin/env python3
"""Fail if Flow frames lose the uniform fill or the original inner contours."""

from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
FLOW = ROOT / "public" / "flow"
FILL = np.array([244, 242, 237], dtype=np.uint8)

# Frames whose original artwork depends on inner contour gaps.
DETAIL_FRAMES = {
    ("0716", "00"): 0.012,
    ("0716", "01"): 0.012,
    ("0716", "02"): 0.012,
    ("1405", "02"): 0.010,
    ("0493", "00"): 0.020,
    ("1167", "01"): 0.004,
}


def interior_gap_ratio(opaque: np.ndarray) -> float:
    ys, xs = np.where(opaque)
    if ys.size == 0:
        return 0.0
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    crop = opaque[y0 : y1 + 1, x0 : x1 + 1]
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
    return float(holes.sum()) / float(crop.size)


def audit() -> dict[str, object]:
    folders = sorted(path for path in FLOW.iterdir() if path.is_dir())
    issues: list[str] = []
    frames = 0
    for folder in folders:
        frame_paths = sorted(folder.glob("frame-*.png"))
        if not frame_paths:
            issues.append(f"missing frames in {folder.name}")
            continue
        for path in frame_paths:
            frames += 1
            index = path.stem.replace("frame-", "")
            arr = np.array(Image.open(path).convert("RGBA"))
            visible = arr[:, :, 3] > 0
            if not visible.any():
                issues.append(f"empty {folder.name}/frame-{index}.png")
                continue
            rgb = arr[visible][:, :3]
            if np.any(rgb != FILL):
                issues.append(f"nonuniform fill {folder.name}/frame-{index}.png")
            if np.any(rgb < 200):
                issues.append(f"dark pixels {folder.name}/frame-{index}.png")
            needed = DETAIL_FRAMES.get((folder.name, index))
            if needed is not None:
                gap = interior_gap_ratio(arr[:, :, 3] > 40)
                if gap < needed:
                    issues.append(
                        f"lost contours {folder.name}/frame-{index}.png gap={gap:.4f}"
                    )
    return {"exercises": len(folders), "frames": frames, "issues": issues}


def main() -> None:
    report = audit()
    print(json.dumps(report, indent=2))
    if report["issues"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
