import type { WindowPosition } from "../platform/types";

export interface WindowSize {
  width: number;
  height: number;
}

export interface MonitorBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const WINDOW_POSITION_SAVE_DEBOUNCE_MS = 280;

function overlapArea(
  position: WindowPosition,
  size: WindowSize,
  monitor: MonitorBounds,
): number {
  const left = Math.max(position.x, monitor.x);
  const top = Math.max(position.y, monitor.y);
  const right = Math.min(position.x + size.width, monitor.x + monitor.width);
  const bottom = Math.min(position.y + size.height, monitor.y + monitor.height);
  return Math.max(0, right - left) * Math.max(0, bottom - top);
}

function clampToMonitor(
  position: WindowPosition,
  size: WindowSize,
  monitor: MonitorBounds,
): WindowPosition {
  const maxX = monitor.x + Math.max(0, monitor.width - size.width);
  const maxY = monitor.y + Math.max(0, monitor.height - size.height);
  return {
    x: Math.min(Math.max(position.x, monitor.x), maxX),
    y: Math.min(Math.max(position.y, monitor.y), maxY),
  };
}

export function clampWindowPosition(
  position: WindowPosition,
  size: WindowSize,
  monitors: readonly MonitorBounds[],
): WindowPosition {
  if (monitors.length === 0) {
    return position;
  }

  let best = monitors[0]!;
  let bestOverlap = overlapArea(position, size, best);
  for (const monitor of monitors.slice(1)) {
    const overlap = overlapArea(position, size, monitor);
    if (overlap > bestOverlap) {
      best = monitor;
      bestOverlap = overlap;
    }
  }

  if (bestOverlap === 0) {
    best = monitors[0]!;
  }

  return clampToMonitor(position, size, best);
}

export function monitorBoundsFromWorkArea(monitor: {
  workArea: {
    position: { x: number; y: number };
    size: { width: number; height: number };
  };
}): MonitorBounds {
  return {
    x: monitor.workArea.position.x,
    y: monitor.workArea.position.y,
    width: monitor.workArea.size.width,
    height: monitor.workArea.size.height,
  };
}
