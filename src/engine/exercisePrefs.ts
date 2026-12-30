import type { AppSettings } from "../data/settings";
import type { Exercise, ExerciseMode } from "../data/types";
import { filterExercises, filterForSettings } from "./routineGenerator";

export function exercisesForMode(
  exercises: readonly Exercise[],
  mode: ExerciseMode,
): Exercise[] {
  if (mode === "alltag") {
    return exercises.filter(
      (exercise) => exercise.mode.includes("alltag") || exercise.mode.includes("desk"),
    );
  }
  return exercises.filter((exercise) => exercise.mode.includes(mode));
}

export function enabledExercisesForSettings(
  exercises: readonly Exercise[],
  settings: AppSettings,
): Exercise[] {
  const disabled = new Set(settings.disabledExerciseIds);
  return filterExercises(exercises, filterForSettings(settings)).filter(
    (exercise) => !disabled.has(exercise.id),
  );
}

export function canDisableExercise(
  exercises: readonly Exercise[],
  settings: AppSettings,
  exerciseId: string,
): boolean {
  if (settings.disabledExerciseIds.includes(exerciseId)) {
    return true;
  }

  const enabled = enabledExercisesForSettings(exercises, settings);
  if (!enabled.some((exercise) => exercise.id === exerciseId)) {
    const modeEnabled = exercisesForMode(exercises, settings.mode).filter(
      (exercise) => !settings.disabledExerciseIds.includes(exercise.id),
    );
    return modeEnabled.length > 1 || !modeEnabled.some((exercise) => exercise.id === exerciseId);
  }

  return enabled.length > 1;
}

export function toggleDisabledExercise(
  exercises: readonly Exercise[],
  settings: AppSettings,
  exerciseId: string,
  disabled: boolean,
): AppSettings {
  const current = new Set(settings.disabledExerciseIds);
  if (disabled) {
    if (!canDisableExercise(exercises, settings, exerciseId)) {
      return settings;
    }
    current.add(exerciseId);
  } else {
    current.delete(exerciseId);
  }

  return {
    ...settings,
    disabledExerciseIds: [...current],
  };
}
