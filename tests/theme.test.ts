import { describe, expect, it } from "vitest";
import { resolveAppearance } from "../src/app/theme";
import { DEFAULT_SETTINGS, normalizeSettings } from "../src/data/settings";

describe("theme switching", () => {
  it("defaults Darstellung to System", () => {
    expect(DEFAULT_SETTINGS.appearance).toBe("system");
    expect(normalizeSettings({}).appearance).toBe("system");
  });

  it("keeps explicit Hell and Dunkel preferences", () => {
    expect(normalizeSettings({ appearance: "light" }).appearance).toBe("light");
    expect(normalizeSettings({ appearance: "dark" }).appearance).toBe("dark");
    expect(normalizeSettings({ appearance: "nope" }).appearance).toBe("system");
  });

  it("resolves System from prefers-color-scheme and honors explicit choices", () => {
    expect(resolveAppearance("system", false)).toBe("light");
    expect(resolveAppearance("system", true)).toBe("dark");
    expect(resolveAppearance("light", true)).toBe("light");
    expect(resolveAppearance("dark", false)).toBe("dark");
  });
});
