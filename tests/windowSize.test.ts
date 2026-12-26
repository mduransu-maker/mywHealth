import { describe, expect, it } from "vitest";
import { createBrowserPlatform } from "../src/platform/browser";

describe("window size adapter", () => {
  it("keeps browser preview resizes as a no-op", async () => {
    const platform = createBrowserPlatform();
    await expect(platform.setWindowSize(360, 392)).resolves.toBeUndefined();
  });
});
