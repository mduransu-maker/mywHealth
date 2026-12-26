import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { exercises } from "../src/data/exercises";

describe("exercise dataset", () => {
  it("keeps desk exercises equipment-free, off the floor, and locally framed", () => {
    const desk = exercises.filter((exercise) => exercise.mode.includes("desk"));
    expect(desk.length).toBeGreaterThanOrEqual(8);

    for (const exercise of desk) {
      expect(exercise.equipment).toEqual(["none"]);
      expect(exercise.position).not.toBe("floor");
    }
  });

  it("includes training exercises for bodyweight, band, and dumbbells", () => {
    const training = exercises.filter((exercise) => exercise.mode.includes("training"));
    expect(training.some((exercise) => exercise.equipment.includes("none"))).toBe(true);
    expect(training.some((exercise) => exercise.equipment.includes("band"))).toBe(true);
    expect(training.some((exercise) => exercise.equipment.includes("dumbbells"))).toBe(true);

    for (const exercise of exercises) {
      expect(exercise.nameDe.length).toBeGreaterThan(0);
      expect(exercise.cue.split(/\s+/).length).toBeLessThanOrEqual(8);
      expect(exercise.focus.length).toBeGreaterThan(0);
      expect(exercise.animation.frames).toHaveLength(3);
      expect(exercise.animation.frames.every((frame) => frame.endsWith(".png"))).toBe(true);
      expect(exercise.animation.sequence).toEqual([0, 1, 2, 1]);

      for (const frame of exercise.animation.frames) {
        const file = resolve("public", frame.replace(/^\//, ""));
        expect(existsSync(file)).toBe(true);
      }
    }
  });
});
