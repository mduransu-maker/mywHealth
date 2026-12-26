import { describe, expect, it, vi } from "vitest";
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

  it("resizes the native window immediately when growing and after chrome when shrinking", () => {
    expect(windowResizePhase(372, 472)).toBe("immediate");
    expect(windowResizePhase(472, 372)).toBe("after-chrome");
    expect(windowResizePhase(348, 504)).toBe("immediate");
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
