import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  formatRingCountdown,
  pauseTimer,
  remainingAfterWake,
  remainingMs,
  resumeTimer,
  targetFromRemaining,
} from "../src/engine/time";

describe("timer timestamp math", () => {
  it("computes remaining time from an absolute target", () => {
    expect(remainingMs(10_000, 7_500)).toBe(2_500);
    expect(remainingMs(10_000, 12_000)).toBe(0);
  });

  it("keeps remaining time stable across pause and resume", () => {
    const startedAt = 1_000;
    const targetAt = startedAt + 30_000;
    const pausedAt = startedAt + 8_000;
    const snapshot = pauseTimer(targetAt, pausedAt);

    expect(snapshot.remainingMs).toBe(22_000);

    const resumedAt = pausedAt + 15_000;
    const resumedTarget = resumeTimer(snapshot, resumedAt);
    expect(resumedTarget).toBe(resumedAt + 22_000);
    expect(remainingMs(resumedTarget, resumedAt + 5_000)).toBe(17_000);
  });

  it("recomputes remaining time after a simulated sleep/wake jump", () => {
    const targetAt = 50_000;
    const beforeSleep = 20_000;
    expect(remainingMs(targetAt, beforeSleep)).toBe(30_000);

    const wakeAt = 46_000;
    expect(remainingAfterWake(targetAt, wakeAt)).toBe(4_000);

    const lateWake = 80_000;
    expect(remainingAfterWake(targetAt, lateWake)).toBe(0);
  });

  it("formats countdown values from milliseconds", () => {
    expect(formatCountdown(30_000)).toBe("00:30");
    expect(formatCountdown(1_001)).toBe("00:02");
    expect(formatRingCountdown(24_000)).toBe("0:24");
    expect(formatRingCountdown(1_001)).toBe("0:02");
    expect(targetFromRemaining(5_000, 10_000)).toBe(15_000);
  });
});
