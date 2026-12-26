import { describe, expect, it } from "vitest";
import {
  framePlayback,
  frameSequenceLabels,
  sequenceStep,
} from "../src/animation/framePlayer";

describe("frame player", () => {
  it("loops through 1 → 2 → 3 → 2", () => {
    expect(frameSequenceLabels()).toEqual([0, 1, 2, 1, 0]);
    expect(sequenceStep(0, 1000, 4)).toBe(0);
    expect(sequenceStep(1000, 1000, 4)).toBe(1);
    expect(sequenceStep(2000, 1000, 4)).toBe(2);
    expect(sequenceStep(3000, 1000, 4)).toBe(3);
    expect(sequenceStep(4000, 1000, 4)).toBe(0);
  });

  it("crossfades near the end of each frame and freezes while paused", () => {
    const mid = framePlayback(200, { frameDurationMs: 1000, crossfadeMs: 400, playing: true });
    expect(mid.from).toBe(0);
    expect(mid.mix).toBe(0);

    const fading = framePlayback(800, { frameDurationMs: 1000, crossfadeMs: 400, playing: true });
    expect(fading.from).toBe(0);
    expect(fading.to).toBe(1);
    expect(fading.mix).toBeCloseTo(0.5);

    const calmFade = framePlayback(900, { frameDurationMs: 1000, playing: true });
    expect(calmFade.mix).toBeGreaterThan(0);

    const paused = framePlayback(800, {
      frameDurationMs: 1000,
      crossfadeMs: 400,
      playing: false,
      frozenElapsedMs: 200,
    });
    expect(paused.from).toBe(0);
    expect(paused.mix).toBe(0);
  });
});
