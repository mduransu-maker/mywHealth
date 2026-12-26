import { describe, expect, it } from "vitest";
import { readBrowserAutostart, writeBrowserAutostart } from "../src/platform/autostart";
import { createBrowserPlatform } from "../src/platform/browser";

describe("autostart fallback", () => {
  it("stores the browser launch-at-login flag without native APIs", async () => {
    writeBrowserAutostart(false);
    expect(readBrowserAutostart()).toBe(false);

    const platform = createBrowserPlatform();
    expect(await platform.isAutostartEnabled()).toBe(false);
    await platform.setAutostartEnabled(true);
    expect(await platform.isAutostartEnabled()).toBe(true);
    await platform.setAutostartEnabled(false);
    expect(await platform.isAutostartEnabled()).toBe(false);
  });
});
