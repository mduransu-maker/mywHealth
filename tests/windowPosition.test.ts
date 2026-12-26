import { describe, expect, it } from "vitest";
import { clampWindowPosition } from "../src/app/windowPosition";

const primary = { x: 0, y: 0, width: 1440, height: 900 };
const secondary = { x: 1440, y: 0, width: 1280, height: 800 };

describe("window position clamp", () => {
  it("keeps a visible on-screen position unchanged", () => {
    expect(clampWindowPosition({ x: 80, y: 60 }, { width: 360, height: 348 }, [primary])).toEqual({
      x: 80,
      y: 60,
    });
  });

  it("pulls a window back onto the remaining monitor after a display is unplugged", () => {
    const clamped = clampWindowPosition(
      { x: 1800, y: 40 },
      { width: 360, height: 348 },
      [primary],
    );
    expect(clamped.x).toBeGreaterThanOrEqual(0);
    expect(clamped.y).toBeGreaterThanOrEqual(0);
    expect(clamped.x + 360).toBeLessThanOrEqual(primary.width);
    expect(clamped.y + 348).toBeLessThanOrEqual(primary.height);
  });

  it("keeps the window on the monitor that still contains most of it", () => {
    const clamped = clampWindowPosition(
      { x: 1500, y: 20 },
      { width: 360, height: 348 },
      [primary, secondary],
    );
    expect(clamped.x).toBeGreaterThanOrEqual(secondary.x);
    expect(clamped.x + 360).toBeLessThanOrEqual(secondary.x + secondary.width);
  });
});
