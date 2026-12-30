import { describe, expect, it } from "vitest";
import { exercises } from "../src/data/exercises";
import { DEFAULT_SETTINGS } from "../src/data/settings";
import type { Exercise } from "../src/data/types";
import {
  DESK_ROUTINE_FILTER,
  filterExercises,
  filterForSettings,
  generateDeskRoutine,
  generateModeRoutine,
  generateRoutine,
} from "../src/engine/routineGenerator";

const extras: Exercise[] = [
  {
    ...exercises[0]!,
    id: "floor-bridge",
    name: "Glute Bridge",
    nameDe: "Gesäßbrücke",
    mode: ["training"],
    position: "floor",
    space: "floor",
    focus: ["core"],
  },
  {
    ...exercises[0]!,
    id: "band-row",
    name: "Band Row",
    nameDe: "Bandzug",
    mode: ["training"],
    equipment: ["band"],
    position: "standing",
    focus: ["upper_body"],
  },
];

function sequenceRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length] ?? 0;
    index += 1;
    return value;
  };
}

describe("routine generator", () => {
  it("keeps only desk-mode, no-equipment, non-floor exercises", () => {
    const filtered = filterExercises([...exercises, ...extras], DESK_ROUTINE_FILTER);
    expect(filtered.length).toBeGreaterThanOrEqual(8);
    expect(filtered.every((exercise) => exercise.mode.includes("desk"))).toBe(true);
    expect(filtered.every((exercise) => exercise.equipment.includes("none"))).toBe(true);
    expect(filtered.every((exercise) => exercise.position !== "floor")).toBe(true);
    expect(filtered.some((exercise) => exercise.id === "floor-bridge")).toBe(false);
    expect(filtered.some((exercise) => exercise.id === "band-row")).toBe(false);
  });

  it("builds a desk routine without immediate repeats", () => {
    const routine = generateDeskRoutine(exercises, 10, sequenceRng([0.1, 0.8, 0.3, 0.6, 0.2, 0.9]));
    expect(routine).toHaveLength(10);
    for (let i = 1; i < routine.length; i += 1) {
      expect(routine[i]?.id).not.toBe(routine[i - 1]?.id);
    }
    expect(routine.every((exercise) => exercise.position !== "floor")).toBe(true);
    expect(["standing-calf-raise", "supported-squat", "seated-leg-raise", "wall-march-sit"]).toContain(
      routine[0]?.id,
    );
  });

  it("builds a default no-equipment full-body training routine", () => {
    const routine = generateModeRoutine(exercises, { ...DEFAULT_SETTINGS, mode: "training" }, 6, () => 0.3);
    expect(routine).toHaveLength(6);
    expect(routine.every((exercise) => exercise.mode.includes("training"))).toBe(true);
    expect(routine.every((exercise) => exercise.equipment.every((item) => item === "none"))).toBe(true);
  });

  it("filters training routines by equipment, focus, and floor access", () => {
    const bandUpper = filterExercises(
      exercises,
      filterForSettings({
        ...DEFAULT_SETTINGS,
        mode: "training",
        training: { ...DEFAULT_SETTINGS.training, equipment: "band", focus: "upper_body", space: "standing" },
      }),
    );
    expect(bandUpper.length).toBeGreaterThan(0);
    expect(bandUpper.every((exercise) => exercise.equipment.every((item) => item === "none" || item === "band"))).toBe(true);
    expect(bandUpper.every((exercise) => exercise.focus.includes("upper_body"))).toBe(true);
    expect(bandUpper.every((exercise) => exercise.position !== "floor")).toBe(true);
    expect(bandUpper.some((exercise) => exercise.equipment.includes("dumbbells"))).toBe(false);

    const floorCore = generateModeRoutine(
      exercises,
      {
        ...DEFAULT_SETTINGS,
        mode: "training",
        training: { ...DEFAULT_SETTINGS.training, equipment: "none", focus: "core", space: "floor" },
      },
      6,
      () => 0.2,
    );
    expect(floorCore).toHaveLength(6);
    expect(floorCore.some((exercise) => exercise.position === "floor")).toBe(true);
  });

  it("avoids repeating the previous exercise when a new shuffle starts", () => {
    const pool = exercises.filter((exercise) => exercise.mode.includes("desk")).slice(0, 2);
    const routine = generateRoutine(pool, {
      count: 6,
      filter: DESK_ROUTINE_FILTER,
      rng: () => 0,
    });
    for (let i = 1; i < routine.length; i += 1) {
      expect(routine[i]?.id).not.toBe(routine[i - 1]?.id);
    }
  });
});
