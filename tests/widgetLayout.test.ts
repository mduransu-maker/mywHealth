import { describe, expect, it, vi } from "vitest";
import { WINDOW_SIZE_PRESETS } from "../src/app/windowSize";
import {
  WINDOW_HEIGHT,
  WINDOW_SHRINK_DELAY_MS,
  WINDOW_WIDTH,
  applyWindowLayout,
  resolveWidgetLayout,
  shouldCollapseRunningControls,
  windowResizePhase,
} from "../src/app/widgetLayout";
import type { PlatformAdapter } from "../src/platform/types";

describe("widget layout", () => {
  it("collapses running controls only while the session is active and unhovered", () => {
    expect(shouldCollapseRunningControls("running", false, false)).toBe(true);
    expect(shouldCollapseRunningControls("running", false, true)).toBe(false);
    expect(shouldCollapseRunningControls("paused", false, false)).toBe(false);
    expect(shouldCollapseRunningControls("running", true, false)).toBe(false);
  });

  it("uses compact heights for idle, collapsed running, expanded running, and settings", () => {
    expect(
      resolveWidgetLayout({ status: "idle", settingsOpen: false, hovered: false, mode: "desk" }),
    ).toMatchObject({ name: "idle", height: WINDOW_HEIGHT.idle, width: WINDOW_WIDTH });

    expect(
      resolveWidgetLayout({
        status: "idle",
        settingsOpen: false,
        hovered: false,
        mode: "desk",
        balanceOpen: true,
      }),
    ).toMatchObject({
      name: "movement-balance",
      height: WINDOW_HEIGHT.movementBalance,
      showSessionControls: false,
    });

    expect(
      resolveWidgetLayout({ status: "running", settingsOpen: false, hovered: false, mode: "desk" }),
    ).toMatchObject({
      name: "running-collapsed",
      chrome: "collapsed",
      height: WINDOW_HEIGHT.runningCollapsed,
      showSessionControls: false,
    });

    expect(
      resolveWidgetLayout({ status: "running", settingsOpen: false, hovered: true, mode: "desk" }),
    ).toMatchObject({
      name: "running-expanded",
      chrome: "expanded",
      height: WINDOW_HEIGHT.runningExpanded,
      showSessionControls: true,
    });

    expect(
      resolveWidgetLayout({ status: "paused", settingsOpen: false, hovered: false, mode: "desk" }),
    ).toMatchObject({
      name: "running-expanded",
      chrome: "expanded",
      showSessionControls: true,
    });

    expect(
      resolveWidgetLayout({ status: "paused", settingsOpen: true, hovered: false, mode: "training" }),
    ).toMatchObject({
      name: "settings-training",
      height: WINDOW_HEIGHT.settingsTraining,
      showSessionControls: false,
    });
  });

  it("scales Klein, Normal, and Groß widths with proportional heights", () => {
    const small = resolveWidgetLayout({
      status: "idle",
      settingsOpen: false,
      hovered: false,
      mode: "desk",
      windowSize: "small",
    });
    const large = resolveWidgetLayout({
      status: "running",
      settingsOpen: false,
      hovered: true,
      mode: "desk",
      windowSize: "large",
    });

    expect(small.width).toBe(WINDOW_SIZE_PRESETS.small.width);
    expect(small.height).toBe(Math.round(WINDOW_HEIGHT.idle * WINDOW_SIZE_PRESETS.small.scale));
    expect(large.width).toBe(WINDOW_SIZE_PRESETS.large.width);
    expect(large.height).toBe(Math.round(WINDOW_HEIGHT.runningExpanded * WINDOW_SIZE_PRESETS.large.scale));
    expect(small.width).toBeLessThan(WINDOW_WIDTH);
    expect(large.width).toBeGreaterThan(WINDOW_WIDTH);
  });

  it("resizes the native window immediately when growing and after chrome when shrinking", () => {
    expect(windowResizePhase(WINDOW_HEIGHT.runningCollapsed, WINDOW_HEIGHT.runningExpanded)).toBe(
      "immediate",
    );
    expect(windowResizePhase(WINDOW_HEIGHT.runningExpanded, WINDOW_HEIGHT.runningCollapsed)).toBe(
      "after-chrome",
    );
    expect(windowResizePhase(348, 504)).toBe("immediate");
    expect(windowResizePhase(348, 348, 360, 410)).toBe("immediate");
    expect(windowResizePhase(348, 348, 360, 300)).toBe("after-chrome");
    expect(WINDOW_SHRINK_DELAY_MS).toBeGreaterThan(260);
  });

  it("asks the platform adapter to resize to the resolved window size", async () => {
    const setWindowSize = vi.fn(async () => undefined);
    const platform = { setWindowSize } as unknown as PlatformAdapter;
    const layout = resolveWidgetLayout({
      status: "running",
      settingsOpen: false,
      hovered: false,
      mode: "desk",
    });

    await applyWindowLayout(platform, layout);
    expect(setWindowSize).toHaveBeenCalledWith(WINDOW_WIDTH, WINDOW_HEIGHT.runningCollapsed);
  });
});
