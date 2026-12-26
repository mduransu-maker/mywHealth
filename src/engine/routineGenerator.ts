import type { AppSettings } from "../data/settings";
import type {
  Equipment,
  EquipmentChoice,
  Exercise,
  ExerciseMode,
  Focus,
  Position,
  SpaceChoice,
} from "../data/types";

export interface RoutineFilter {
  mode: ExerciseMode;
  equipment: Equipment[];
  allowFloor: boolean;
  positions?: Position[];
  focus?: Focus;
  space?: SpaceChoice;
}

export interface GenerateRoutineOptions {
  count: number;
  filter: RoutineFilter;
  rng?: () => number;
}

export const DESK_ROUTINE_FILTER: RoutineFilter = {
  mode: "desk",
  equipment: ["none"],
  allowFloor: false,
};

export function equipmentForChoice(choice: EquipmentChoice): Equipment[] {
  if (choice === "band") {
    return ["none", "band"];
  }
  if (choice === "dumbbells") {
    return ["none", "dumbbells"];
  }
  if (choice === "both") {
    return ["none", "band", "dumbbells"];
  }
  return ["none"];
}

export function filterForSettings(settings: AppSettings): RoutineFilter {
  if (settings.mode === "desk") {
    return DESK_ROUTINE_FILTER;
  }

  return {
    mode: "training",
    equipment: equipmentForChoice(settings.training.equipment),
    allowFloor: settings.training.space === "floor",
    focus: settings.training.focus,
    space: settings.training.space,
  };
}

function matchesSpace(exercise: Exercise, space: SpaceChoice | undefined): boolean {
  if (!space || space === "floor") {
    return true;
  }
  if (exercise.position === "floor") {
    return false;
  }
  if (space === "standing") {
    return exercise.position === "standing" && exercise.space === "small";
  }
  return true;
}

export function filterExercises(
  exercises: readonly Exercise[],
  filter: RoutineFilter,
): Exercise[] {
  return exercises.filter((exercise) => {
    if (!exercise.mode.includes(filter.mode)) {
      return false;
    }
    if (!exercise.equipment.every((item) => filter.equipment.includes(item))) {
      return false;
    }
    if (!filter.allowFloor && exercise.position === "floor") {
      return false;
    }
    if (filter.positions && !filter.positions.includes(exercise.position)) {
      return false;
    }
    if (filter.focus && filter.focus !== "full_body" && !exercise.focus.includes(filter.focus)) {
      return false;
    }
    if (!matchesSpace(exercise, filter.space)) {
      return false;
    }
    return true;
  });
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = copy[i];
    const swap = copy[j];
    if (current === undefined || swap === undefined) {
      continue;
    }
    copy[i] = swap;
    copy[j] = current;
  }
  return copy;
}

function rotateAwayFromRepeat(batch: Exercise[], previousId: string | null): Exercise[] {
  if (!previousId || batch.length < 2 || batch[0]?.id !== previousId) {
    return batch;
  }
  const swapIndex = batch.findIndex((exercise) => exercise.id !== previousId);
  if (swapIndex <= 0) {
    return batch;
  }
  const next = [...batch];
  const first = next[0];
  const swap = next[swapIndex];
  if (!first || !swap) {
    return batch;
  }
  next[0] = swap;
  next[swapIndex] = first;
  return next;
}

export function generateRoutine(
  exercises: readonly Exercise[],
  options: GenerateRoutineOptions,
): Exercise[] {
  const pool = filterExercises(exercises, options.filter);
  if (pool.length === 0) {
    throw new Error("Keine passenden Übungen für diese Routine gefunden.");
  }

  const rng = options.rng ?? Math.random;
  const routine: Exercise[] = [];

  while (routine.length < options.count) {
    const previousId = routine.at(-1)?.id ?? null;
    const batch = rotateAwayFromRepeat(shuffle(pool, rng), previousId);

    for (const exercise of batch) {
      if (routine.length >= options.count) {
        break;
      }
      const lastId = routine.at(-1)?.id;
      if (lastId && exercise.id === lastId && pool.length > 1) {
        continue;
      }
      routine.push(exercise);
    }
  }

  return routine;
}

export function generateDeskRoutine(
  exercises: readonly Exercise[],
  count = 10,
  rng?: () => number,
): Exercise[] {
  return generateRoutine(exercises, {
    count,
    filter: DESK_ROUTINE_FILTER,
    rng,
  });
}

export function generateModeRoutine(
  exercises: readonly Exercise[],
  settings: AppSettings,
  count: number,
  rng?: () => number,
): Exercise[] {
  return generateRoutine(exercises, {
    count,
    filter: filterForSettings(settings),
    rng,
  });
}
