import { describe, expect, it } from "vitest";
import { exercises } from "../src/data/exercises";
import { DEFAULT_SETTINGS } from "../src/data/settings";
import {
  emptyDailyProgress,
  localDateKey,
  movementBalance,
  normalizeDailyProgress,
  recordCompletedExercise,
  recordCompletedSession,
} from "../src/engine/dailyProgress";
import {
  closeBalance,
  openBalanceFromIdle,
  openBalanceFromSettings,
} from "../src/app/balanceNav";
import { generateModeRoutine } from "../src/engine/routineGenerator";

function sequenceRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length] ?? 0;
    index += 1;
    return value;
  };
}

describe("fair daily rotation", () => {
  it("prefers exercises that have not been completed today", () => {
    const desk = exercises.filter((exercise) => exercise.mode.includes("desk"));
    const done = desk.slice(0, 10).map((exercise) => exercise.id);
    const routine = generateModeRoutine(
      exercises,
      DEFAULT_SETTINGS,
      10,
      sequenceRng([0.1, 0.8, 0.3, 0.6, 0.2, 0.9]),
      { ...emptyDailyProgress("2026-12-26"), completedExerciseIds: done },
    );

    expect(routine).toHaveLength(10);
    expect(routine.every((exercise) => !done.includes(exercise.id))).toBe(true);
  });

  it("starts a fresh shuffled round after every enabled exercise was covered", () => {
    const desk = exercises.filter((exercise) => exercise.mode.includes("desk"));
    const routine = generateModeRoutine(
      exercises,
      DEFAULT_SETTINGS,
      10,
      () => 0.4,
      {
        ...emptyDailyProgress("2026-12-26"),
        completedExerciseIds: desk.map((exercise) => exercise.id),
      },
    );
    expect(routine).toHaveLength(10);
    for (let i = 1; i < routine.length; i += 1) {
      expect(routine[i]?.id).not.toBe(routine[i - 1]?.id);
    }
  });

  it("covers the desk pool across two default sessions", () => {
    const deskIds = exercises.filter((exercise) => exercise.mode.includes("desk")).map((exercise) => exercise.id);
    let progress = emptyDailyProgress("2026-12-26");
    const seen = new Set<string>();

    for (let session = 0; session < 2; session += 1) {
      const routine = generateModeRoutine(exercises, DEFAULT_SETTINGS, 10, sequenceRng([0.2, 0.7, 0.5]), progress);
      for (const exercise of routine) {
        seen.add(exercise.id);
        progress = recordCompletedExercise(progress, exercise, "2026-12-26");
      }
    }

    expect(seen.size).toBeGreaterThanOrEqual(Math.min(20, deskIds.length));
  });

  it("resets stored progress when the local date changes", () => {
    const today = localDateKey(new Date("2026-12-26T10:00:00"));
    const normalized = normalizeDailyProgress(
      { date: "2026-12-25", sessionsCompleted: 4, completedExerciseIds: ["ankle-circles"], coveredAreas: ["Beine & Füße"] },
      today,
    );
    expect(normalized).toEqual(emptyDailyProgress(today));
  });

  it("summarizes today's movement balance and region coverage", () => {
    const desk = exercises.filter((exercise) => exercise.mode.includes("desk"));
    let progress = emptyDailyProgress("2026-12-26");
    progress = recordCompletedSession(progress, "2026-12-26");
    progress = recordCompletedSession(progress, "2026-12-26");
    progress = recordCompletedExercise(progress, desk[0]!, "2026-12-26");
    const balance = movementBalance(progress, desk);
    expect(balance.summary).toBe(`Heute · 2 Pausen · 1 / ${desk.length} Übungen`);
    expect(balance.settingsSubtitle).toBe(`Heute: 2 Pausen · 1 / ${desk.length} Übungen`);
    expect(balance.heroCaption).toBe("Heute · 2 Pausen");
    expect(balance.coveredAreas.length).toBeGreaterThan(0);
    expect(balance.regions).toHaveLength(5);
    expect(balance.regions.some((region) => region.covered && region.completed >= 1)).toBe(true);
  });

  it("opens the same movement balance from the idle orb and from settings", () => {
    expect(openBalanceFromIdle()).toEqual({ settingsOpen: false, balanceOrigin: "idle" });
    expect(openBalanceFromSettings()).toEqual({ settingsOpen: true, balanceOrigin: "settings" });
    expect(closeBalance(openBalanceFromIdle())).toEqual({ settingsOpen: false, balanceOrigin: null });
    expect(closeBalance(openBalanceFromSettings())).toEqual({
      settingsOpen: true,
      balanceOrigin: null,
    });
  });
});
