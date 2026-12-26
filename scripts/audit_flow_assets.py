#!/usr/bin/env python3
"""Fail if any Flow frame is not a uniform warm-white silhouette."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
FLOW = ROOT / "public" / "flow"
FILL = np.array([244, 242, 237], dtype=np.uint8)
NECK_STRETCH = "0716"


def head_gap_ratio(opaque: np.ndarray) -> float:
    ys, xs = np.where(opaque)
    if ys.size == 0:
        return 1.0
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    box_h = max(1, y1 - y0)
    y_end = min(y1, y0 + int(box_h * 0.26))
    region = opaque[y0 : y_end + 1, x0 : x1 + 1]
    gaps = 0
    interior = 0
    for row in region:
        cols = np.flatnonzero(row)
        if cols.size < 2:
            continue
        span = row[cols[0] : cols[-1] + 1]
        interior += int(span.size)
        gaps += int((~span).sum())
    return gaps / interior if interior else 1.0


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
                issues.append(f"empty {folder.name}/frame-0{index}.png")
                continue
            rgb = arr[visible][:, :3]
            if np.any(rgb != FILL):
                issues.append(f"nonuniform fill {folder.name}/frame-0{index}.png")
            if np.any(rgb < 200):
                issues.append(f"dark pixels {folder.name}/frame-0{index}.png")
            if folder.name == NECK_STRETCH:
                gap = head_gap_ratio(arr[:, :, 3] > 40)
                if gap > 0.05:
                    issues.append(
                        f"open face {folder.name}/frame-0{index}.png gap={gap:.3f}"
                    )
    return {"exercises": len(folders), "frames": frames, "issues": issues}


def main() -> None:
    report = audit()
    print(json.dumps(report, indent=2))
    if report["issues"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
