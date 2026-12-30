import type { EverydayRoutineId, Exercise } from "../data/types";
import { getExerciseById } from "../data/exercises";

export interface EverydayRoutineMeta {
  id: EverydayRoutineId;
  title: string;
  subtitle: string;
  durationLabel: string;
}

export const ACTIVE_LEG_IDS = [
  "standing-calf-raise",
  "supported-squat",
  "seated-leg-raise",
  "wall-march-sit",
] as const;

const QUICK_PAIRS: Array<[string, string]> = [
  ["standing-calf-raise", "overhead-reach"],
  ["supported-squat", "dynamic-chest-stretch"],
  ["seated-leg-raise", "neck-side-stretch"],
  ["wall-march-sit", "standing-lateral-stretch"],
];

const MORNING_VARIANTS: string[][] = [
  [
    "standing-calf-raise",
    "overhead-reach",
    "standing-pelvic-tilt",
    "dynamic-chest-stretch",
    "neck-side-stretch",
    "half-kneeling-stretch",
  ],
  [
    "supported-squat",
    "overhead-reach",
    "standing-lateral-stretch",
    "chest-front-shoulder-stretch",
    "side-push-neck-stretch",
    "standing-calf-stretch",
  ],
];

const UNSIT_VARIANTS: string[][] = [
  [
    "standing-calf-raise",
    "supported-squat",
    "kneeling-side-reach",
    "butterfly-pose",
    "glute-bridge",
    "sphinx-pose",
    "supine-twist",
    "pelvic-tilt",
  ],
  [
    "wall-march-sit",
    "half-kneeling-stretch",
    "kneeling-side-reach",
    "butterfly-pose",
    "pelvic-tilt",
    "glute-bridge",
    "side-lying-reach",
    "sphinx-pose",
  ],
];

const EVENING_VARIANTS: string[][] = [
  [
    "neck-side-stretch",
    "rear-deltoid-stretch",
    "seated-glute-stretch",
    "seated-spinal-twist",
    "seated-lower-back-stretch",
    "seated-spine-stretch",
    "slow-breath",
  ],
  [
    "side-push-neck-stretch",
    "seated-calf-stretch",
    "seated-glute-stretch",
    "butterfly-pose",
    "sphinx-pose",
    "pelvic-tilt",
    "slow-breath",
  ],
];

export function orbExercise(
  id: "walk-timer" | "slow-breath" | "distant-gaze",
  nameDe: string,
  cue: string,
  durationSeconds: number,
): Exercise {
  return {
    id,
    name: id,
    nameDe,
    mode: ["alltag", "desk"],
    equipment: ["none"],
    movementPattern: id === "walk-timer" ? "walk" : id === "distant-gaze" ? "gaze" : "breath",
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

export const GAZE_EXERCISE = orbExercise(
  "distant-gaze",
  "Blick in die Ferne",
  "Weit schauen. Ein paar Mal blinzeln.",
  20,
);

function resolveExercise(id: string): Exercise | null {
  if (id === "slow-breath") {
    return BREATH_EXERCISE;
  }
  if (id === "walk-timer") {
    return WALK_EXERCISE;
  }
  if (id === "distant-gaze") {
    return GAZE_EXERCISE;
  }
  return getExerciseById(id) ?? null;
}

function dayIndex(now = new Date()): number {
  const start = new Date(now.getFullYear(), 0, 0);
  return Math.floor((now.getTime() - start.getTime()) / 86_400_000);
}

function pickAvailable(ids: readonly string[], disabled: ReadonlySet<string>): Exercise[] {
  return ids
    .map((id) => resolveExercise(id))
    .filter((exercise): exercise is Exercise => {
      if (!exercise) {
        return false;
      }
      if (exercise.animation.source === "orb") {
        return true;
      }
      return !disabled.has(exercise.id);
    });
}

export function routineDurationMs(routine: readonly Exercise[], blockMs: number): number {
  return routine.reduce((sum, exercise) => {
    if (exercise.animation.source === "orb") {
      return sum + exercise.durationSeconds * 1000;
    }
    return sum + blockMs;
  }, 0);
}

export function formatRoutineDuration(routine: readonly Exercise[], blockMs: number): string {
  const totalSeconds = Math.round(routineDurationMs(routine, blockMs) / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds} Sek`;
  }
  const minutes = Math.round(totalSeconds / 60);
  return `${minutes} Min`;
}

export function everydayRoutine(
  id: EverydayRoutineId,
  disabledExerciseIds: readonly string[] = [],
  now = new Date(),
): { routine: Exercise[]; blockMs: number } {
  const disabled = new Set(disabledExerciseIds);
  const variant = dayIndex(now) % 2;

  if (id === "walk") {
    return { routine: [WALK_EXERCISE], blockMs: WALK_EXERCISE.durationSeconds * 1000 };
  }

  if (id === "quick") {
    const pair = QUICK_PAIRS[dayIndex(now) % QUICK_PAIRS.length] ?? QUICK_PAIRS[0]!;
    const routine = pickAvailable(pair, disabled);
    if (routine.length === 0) {
      return { routine: pickAvailable(["standing-calf-raise", "overhead-reach"], new Set()), blockMs: 30_000 };
    }
    return { routine, blockMs: 30_000 };
  }

  const sequences =
    id === "morning" ? MORNING_VARIANTS : id === "unsit" ? UNSIT_VARIANTS : EVENING_VARIANTS;
  const routine = pickAvailable(sequences[variant] ?? sequences[0]!, disabled);
  if (routine.length === 0) {
    return { routine: [BREATH_EXERCISE], blockMs: 60_000 };
  }
  return { routine, blockMs: 30_000 };
}

export function everydayRoutineMeta(now = new Date()): EverydayRoutineMeta[] {
  return (["quick", "morning", "unsit", "walk", "evening"] as EverydayRoutineId[]).map((id) => {
    const built = everydayRoutine(id, [], now);
    const copy: Record<EverydayRoutineId, { title: string; subtitle: string }> = {
      quick: { title: "Eine Minute", subtitle: "Kurz vom Stuhl" },
      morning: { title: "Am Morgen", subtitle: "Sanft in den Tag" },
      unsit: { title: "Nach dem Sitzen", subtitle: "Hüfte und Rücken" },
      walk: { title: "Spaziergang", subtitle: "Ein paar Schritte" },
      evening: { title: "Zum Abend", subtitle: "Langsam ausklingen" },
    };
    return {
      id,
      title: copy[id].title,
      subtitle: copy[id].subtitle,
      durationLabel: formatRoutineDuration(built.routine, built.blockMs),
    };
  });
}

export const EVERYDAY_ROUTINES = everydayRoutineMeta();

export function isActiveLegExercise(exercise: Exercise): boolean {
  return (ACTIVE_LEG_IDS as readonly string[]).includes(exercise.id);
}

export function daySuggestion(now = new Date(), returnedRecently = false): {
  id: EverydayRoutineId;
  label: string;
} {
  if (returnedRecently) {
    return { id: "quick", label: "Kurz lockern" };
  }
  const hour = now.getHours();
  if (hour < 11) {
    return { id: "morning", label: "Am Morgen" };
  }
  if (hour < 14) {
    return { id: "walk", label: "Kurz gehen" };
  }
  if (hour < 18) {
    return { id: "quick", label: "Eine Minute" };
  }
  return { id: "evening", label: "Zum Abend" };
}
