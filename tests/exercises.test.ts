import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { exercises } from "../src/data/exercises";

describe("exercise dataset", () => {
  it("keeps desk exercises equipment-free, off the floor, and locally framed", () => {
    const desk = exercises.filter((exercise) => exercise.mode.includes("desk"));
    expect(desk.length).toBeGreaterThanOrEqual(21);

    for (const exercise of desk) {
      expect(exercise.equipment).toEqual(["none"]);
      expect(exercise.position).not.toBe("floor");
    }
  });

  it("keeps everyday floor mobility available without turning desk mode into training", () => {
    const alltag = exercises.filter((exercise) => exercise.mode.includes("alltag"));
    expect(alltag.some((exercise) => exercise.id === "glute-bridge")).toBe(true);
    expect(alltag.some((exercise) => exercise.id === "dead-bug")).toBe(true);
    expect(alltag.every((exercise) => exercise.equipment.includes("none"))).toBe(true);
    const training = exercises.filter((exercise) => exercise.mode.includes("training"));
    expect(training.some((exercise) => exercise.equipment.includes("band"))).toBe(true);

    for (const exercise of exercises) {
      expect(exercise.nameDe.length).toBeGreaterThan(0);
      expect(exercise.cue.split(/\s+/).length).toBeLessThanOrEqual(8);
      expect(exercise.focus.length).toBeGreaterThan(0);
      expect(exercise.animation.frames.length).toBeGreaterThanOrEqual(2);
      expect(exercise.animation.frames.every((frame) => frame.endsWith(".png"))).toBe(true);
      expect(exercise.animation.sequence.every((step) => step < exercise.animation.frames.length)).toBe(
        true,
      );

      for (const frame of exercise.animation.frames) {
        const file = resolve("public", frame.replace(/^\//, ""));
        expect(existsSync(file)).toBe(true);
      }
    }
  });

  it("keeps the four new desk stretches and a clean two-frame calf raise", () => {
    const byId = Object.fromEntries(exercises.map((exercise) => [exercise.id, exercise]));
    expect(byId["chest-front-shoulder-stretch"]?.nameDe).toBe("Schulter- & Brustöffnung");
    expect(byId["overhead-reach"]?.nameDe).toBe("Nach oben strecken");
    expect(byId["back-pec-stretch"]?.nameDe).toBe("Schulter- & Rückenöffnung");
    expect(byId["ankle-circles"]?.nameDe).toBe("Fußkreisen");
    expect(byId["side-wrist-stretch"]?.nameDe).toBe("Handgelenk-Dehnung");
    expect(byId["standing-calf-raise"]?.animation.frames).toEqual([
      "/flow/1373/frame-00.png",
      "/flow/1373/frame-01.png",
    ]);
    expect(byId["standing-calf-raise"]?.animation.sequence).toEqual([0, 1]);
  });
});
