import { describe, expect, it } from "vitest";
import { exercises } from "../src/data/exercises";
import { DEFAULT_SETTINGS } from "../src/data/settings";
import {
  canDisableExercise,
  enabledExercisesForSettings,
  toggleDisabledExercise,
} from "../src/engine/exercisePrefs";
import { generateModeRoutine } from "../src/engine/routineGenerator";

describe("disabled exercises", () => {
  it("filters disabled ids out of generated routines", () => {
    const disabledExerciseIds = exercises
      .filter((exercise) => exercise.mode.includes("desk"))
      .slice(0, 5)
      .map((exercise) => exercise.id);
    const settings = { ...DEFAULT_SETTINGS, disabledExerciseIds };
    const routine = generateModeRoutine(exercises, settings, 10, () => 0.3);
    expect(routine.every((exercise) => !disabledExerciseIds.includes(exercise.id))).toBe(true);
  });

  it("keeps the last enabled exercise in a mode available", () => {
    const desk = exercises.filter((exercise) => exercise.mode.includes("desk"));
    const last = desk[0]!;
    const settings = {
      ...DEFAULT_SETTINGS,
      disabledExerciseIds: desk.slice(1).map((exercise) => exercise.id),
    };

    expect(enabledExercisesForSettings(exercises, settings)).toHaveLength(1);
    expect(canDisableExercise(exercises, settings, last.id)).toBe(false);
    expect(toggleDisabledExercise(exercises, settings, last.id, true).disabledExerciseIds).toEqual(
      settings.disabledExerciseIds,
    );
  });
});
