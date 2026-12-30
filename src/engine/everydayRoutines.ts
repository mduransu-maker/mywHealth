import type { EverydayRoutineId, Exercise } from "../data/types";
import { getExerciseById } from "../data/exercises";

export interface EverydayRoutineMeta {
  id: EverydayRoutineId;
  title: string;
  subtitle: string;
  durationLabel: string;
}

export const EVERYDAY_ROUTINES: EverydayRoutineMeta[] = [
  { id: "quick", title: "1 Min", subtitle: "Kurz aufstehen", durationLabel: "1 Min" },
  { id: "morning", title: "Morgen", subtitle: "Sanft wach werden", durationLabel: "3 Min" },
  { id: "unsit", title: "Nach dem Sitzen", subtitle: "Boden ist erlaubt", durationLabel: "4 Min" },
  { id: "walk", title: "Spaziergang", subtitle: "Nach dem Essen", durationLabel: "8 Min" },
  { id: "evening", title: "Abend", subtitle: "Ruhig ausklingen", durationLabel: "4 Min" },
];

const SEQUENCES: Record<Exclude<EverydayRoutineId, "quick" | "walk">, string[]> = {
  morning: [
    "overhead-reach",
    "standing-lateral-stretch",
    "neck-side-stretch",
    "standing-calf-raise",
    "dynamic-chest-stretch",
    "side-bend",
  ],
  unsit: [
    "standing-calf-raise",
    "seated-lower-back-stretch",
    "chair-leg-stretch",
    "glute-bridge",
    "dead-bug",
    "standing-calf-stretch",
    "overhead-reach",
    "supported-squat",
  ],
  evening: [
    "neck-side-stretch",
    "rear-deltoid-stretch",
    "seated-lower-back-stretch",
    "seated-calf-stretch",
    "slow-breath",
  ],
};

export const ACTIVE_LEG_IDS = [
  "standing-calf-raise",
  "supported-squat",
  "seated-leg-raise",
  "wall-march-sit",
] as const;

export function orbExercise(
  id: "walk-timer" | "slow-breath",
  nameDe: string,
  cue: string,
  durationSeconds: number,
): Exercise {
  return {
    id,
    name: id,
    nameDe,
    mode: ["alltag"],
    equipment: ["none"],
    movementPattern: id === "walk-timer" ? "walk" : "breath",
    primaryTargets: id === "walk-timer" ? ["quads"] : ["core"],
    secondaryTargets: [],
    position: "standing",
    space: "small",
    intensity: "low",
    focus: ["full_body"],
    durationSeconds,
    cue,
    animation: {
      source: "orb",
      sourceId: id,
      frames: [],
      sequence: [],
      frameDurationMs: 1000,
    },
  };
}

export const WALK_EXERCISE = orbExercise(
  "walk-timer",
  "Spaziergang",
  "Ruhig gehen. Der Blick darf weit werden.",
  8 * 60,
);

export const BREATH_EXERCISE = orbExercise(
  "slow-breath",
  "Langsam atmen",
  "Einatmen. Länger ausatmen.",
  60,
);

function resolveExercise(id: string): Exercise | null {
  if (id === "slow-breath") {
    return BREATH_EXERCISE;
  }
  if (id === "walk-timer") {
    return WALK_EXERCISE;
  }
  return getExerciseById(id) ?? null;
}

export function everydayRoutine(
  id: EverydayRoutineId,
  disabledExerciseIds: readonly string[] = [],
): { routine: Exercise[]; blockMs: number } {
  const disabled = new Set(disabledExerciseIds);

  if (id === "walk") {
    return { routine: [WALK_EXERCISE], blockMs: WALK_EXERCISE.durationSeconds * 1000 };
  }

  if (id === "quick") {
    const legs =
      ACTIVE_LEG_IDS.map((legId) => getExerciseById(legId)).find(
        (exercise) => exercise && !disabled.has(exercise.id),
      ) ?? getExerciseById("standing-calf-raise");
    const follow =
      ["overhead-reach", "neck-side-stretch", "dynamic-chest-stretch"]
        .map((exerciseId) => getExerciseById(exerciseId))
        .find((exercise) => exercise && !disabled.has(exercise.id)) ??
      getExerciseById("overhead-reach");
    const routine = [legs, follow].filter((exercise): exercise is Exercise => Boolean(exercise));
    return { routine, blockMs: 30_000 };
  }

  const routine = SEQUENCES[id]
    .map((exerciseId) => resolveExercise(exerciseId))
    .filter((exercise): exercise is Exercise => {
      if (!exercise) {
        return false;
      }
      if (exercise.animation.source === "orb") {
        return true;
      }
      return !disabled.has(exercise.id);
    });

  if (routine.length === 0) {
    return { routine: [BREATH_EXERCISE], blockMs: 60_000 };
  }

  return { routine, blockMs: 30_000 };
}

export function isActiveLegExercise(exercise: Exercise): boolean {
  return (ACTIVE_LEG_IDS as readonly string[]).includes(exercise.id);
}
