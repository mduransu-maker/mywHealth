import { describe, expect, it } from "vitest";
import { WINDOW_SIZE_PRESETS, scaleWindowHeight } from "../src/app/windowSize";
import { WINDOW_HEIGHT, resolveWidgetLayout } from "../src/app/widgetLayout";
import { createBrowserPlatform } from "../src/platform/browser";

describe("window size adapter", () => {
  it("defines Klein, Normal, and Groß widths with proportional heights", () => {
    expect(WINDOW_SIZE_PRESETS.small).toMatchObject({ label: "Klein", width: 300 });
    expect(WINDOW_SIZE_PRESETS.normal).toMatchObject({ label: "Normal", width: 360 });
    expect(WINDOW_SIZE_PRESETS.large).toMatchObject({ label: "Groß", width: 410 });
    expect(scaleWindowHeight(WINDOW_HEIGHT.idle, "small")).toBe(
      Math.round(WINDOW_HEIGHT.idle * WINDOW_SIZE_PRESETS.small.scale),
    );
    expect(
      resolveWidgetLayout({
        status: "idle",
        settingsOpen: true,
        hovered: false,
        mode: "desk",
        windowSize: "large",
      }).width,
    ).toBe(410);
  });

  it("keeps browser preview resizes as a no-op", async () => {
    const platform = createBrowserPlatform();
    await expect(platform.setWindowSize(360, 392)).resolves.toBeUndefined();
  });
});
