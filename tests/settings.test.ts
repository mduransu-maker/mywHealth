import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, normalizeSettings, routineLength } from "../src/data/settings";
import { snoozeBreak } from "../src/engine/scheduler";
import { createScheduler } from "../src/engine/scheduler";

describe("settings", () => {
  it("falls back to defaults for unknown stored values", () => {
    const settings = normalizeSettings({ mode: "nope", desk: { intervalMinutes: 12 } });
    expect(settings.mode).toBe("desk");
    expect(settings.appearance).toBe("system");
    expect(settings.desk.intervalMinutes).toBe(DEFAULT_SETTINGS.desk.intervalMinutes);
  });

  it("defaults training to no equipment and full-body focus", () => {
    expect(DEFAULT_SETTINGS.training.equipment).toBe("none");
    expect(DEFAULT_SETTINGS.training.focus).toBe("full_body");
  });

  it("sizes a desk routine from duration and block length", () => {
    expect(routineLength(DEFAULT_SETTINGS)).toBe(10);
    expect(
      routineLength({
        ...DEFAULT_SETTINGS,
        desk: { ...DEFAULT_SETTINGS.desk, durationMinutes: 3, blockSeconds: 20 },
      }),
    ).toBe(9);
  });

  it("snoozes the next break without changing the interval", () => {
    const snoozed = snoozeBreak(createScheduler(45 * 60 * 1000), 1_000, 5 * 60 * 1000);
    expect(snoozed.intervalMs).toBe(45 * 60 * 1000);
    expect(snoozed.nextBreakAt).toBe(1_000 + 5 * 60 * 1000);
  });
});
