import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, normalizeSettings, routineLength } from "../src/data/settings";
import { snoozeBreak } from "../src/engine/scheduler";
import { createScheduler } from "../src/engine/scheduler";

describe("settings", () => {
  it("falls back to defaults for unknown stored values", () => {
    const settings = normalizeSettings({ mode: "nope", desk: { intervalMinutes: 12 } });
    expect(settings.mode).toBe("desk");
    expect(settings.reminders.resetAfterAway).toBe(true);
    expect(settings.appearance).toBe("system");
    expect(settings.windowSize).toBe("normal");
    expect(settings.disabledExerciseIds).toEqual([]);
    expect(settings.desk.intervalMinutes).toBe(DEFAULT_SETTINGS.desk.intervalMinutes);
  });

  it("keeps 45 minutes as the default and accepts Aus as interval 0", () => {
    expect(DEFAULT_SETTINGS.desk.intervalMinutes).toBe(45);
    expect(normalizeSettings({ desk: { intervalMinutes: 0 } }).desk.intervalMinutes).toBe(0);
    expect(normalizeSettings({ desk: { intervalMinutes: 30 } }).desk.intervalMinutes).toBe(30);
  });

  it("loads legacy training settings and maps the old mode onto Alltag", () => {
    expect(DEFAULT_SETTINGS.training.equipment).toBe("none");
    expect(DEFAULT_SETTINGS.training.focus).toBe("full_body");
    expect(normalizeSettings({ mode: "training", training: { equipment: "band" } }).mode).toBe("alltag");
    expect(normalizeSettings({ mode: "training", training: { equipment: "band" } }).training.equipment).toBe(
      "band",
    );
  });

  it("persists window size presets and disabled exercise ids", () => {
    expect(normalizeSettings({ windowSize: "small" }).windowSize).toBe("small");
    expect(normalizeSettings({ windowSize: "large" }).windowSize).toBe("large");
    expect(normalizeSettings({ windowSize: "huge" }).windowSize).toBe("normal");
    expect(normalizeSettings({ disabledExerciseIds: ["ankle-circles", "ankle-circles", 3] }).disabledExerciseIds).toEqual([
      "ankle-circles",
    ]);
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
