import { describe, expect, it } from "vitest";
import { everydayRoutine } from "../src/engine/everydayRoutines";
import { applyPresence, createScheduler, isBreakDue, armScheduler } from "../src/engine/scheduler";
import { recordWeeklySession, weekOverview } from "../src/engine/weeklyProgress";

describe("everyday routines", () => {
  it("starts the one-minute break with an active leg movement", () => {
    const built = everydayRoutine("quick");
    expect(built.routine).toHaveLength(2);
    expect(built.routine[0]?.id).toBe("standing-calf-raise");
    expect(built.blockMs).toBe(30_000);
  });

  it("allows floor work after sitting and uses an orb for walking and evening breath", () => {
    const unsit = everydayRoutine("unsit");
    expect(unsit.routine.some((exercise) => exercise.position === "floor")).toBe(true);
    expect(everydayRoutine("walk").routine[0]?.animation.source).toBe("orb");
    expect(everydayRoutine("evening").routine.at(-1)?.id).toBe("slow-breath");
  });
});

describe("smarter reminders", () => {
  it("resets the timer after a long absence", () => {
    const armed = armScheduler(createScheduler(45 * 60 * 1000), 1_000);
    const away = applyPresence(armed, 1_000 + 6 * 60 * 1000, 6 * 60 * 1000, false);
    expect(away.away).toBe(true);
    expect(isBreakDue(away, 1_000 + 6 * 60 * 1000)).toBe(false);
    const back = applyPresence(away, 1_000 + 6 * 60 * 1000 + 500, 0, false);
    expect(back.away).toBe(false);
    expect(back.nextBreakAt).toBe(1_000 + 6 * 60 * 1000 + 500 + 45 * 60 * 1000);
  });

  it("holds a due break while a call is active", () => {
    const armed = { ...armScheduler(createScheduler(1_000), 0), nextBreakAt: 500 };
    const held = applyPresence(armed, 1_000, 0, true);
    expect(isBreakDue(held, 1_000)).toBe(false);
  });
});

describe("weekly overview", () => {
  it("keeps a calm seven-day session count", () => {
    const week = weekOverview(recordWeeklySession({ days: [] }, "2026-12-26"), "2026-12-26");
    expect(week.days).toHaveLength(7);
    expect(week.sessionsCompleted).toBe(1);
    expect(week.caption).toBe("Diese Woche · 1 Pause");
  });
});
