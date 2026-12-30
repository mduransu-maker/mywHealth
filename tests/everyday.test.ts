import { describe, expect, it } from "vitest";
import {
  everydayRoutine,
  everydayRoutineMeta,
  formatRoutineDuration,
} from "../src/engine/everydayRoutines";
import { applyPresence, createScheduler, isBreakDue, armScheduler } from "../src/engine/scheduler";
import { recordWeeklySession, weekOverview } from "../src/engine/weeklyProgress";

describe("everyday routines", () => {
  it("starts the one-minute break with an active leg movement and varies the pair", () => {
    const first = everydayRoutine("quick", [], new Date("2026-12-26T10:00:00"));
    const second = everydayRoutine("quick", [], new Date("2026-12-27T10:00:00"));
    expect(first.routine).toHaveLength(2);
    expect(["standing-calf-raise", "supported-squat", "seated-leg-raise", "wall-march-sit"]).toContain(
      first.routine[0]?.id,
    );
    expect(first.routine.map((exercise) => exercise.id).join()).not.toBe(
      second.routine.map((exercise) => exercise.id).join(),
    );
  });

  it("keeps after-sitting work on the floor after standing up and matches displayed durations", () => {
    const unsit = everydayRoutine("unsit", [], new Date("2026-12-26T10:00:00"));
    expect(unsit.routine[0]?.position).toBe("standing");
    expect(unsit.routine.slice(2).every((exercise) => exercise.position !== "standing")).toBe(true);
    expect(unsit.routine.some((exercise) => exercise.id === "butterfly-pose")).toBe(true);

    const evening = everydayRoutine("evening", [], new Date("2026-12-26T10:00:00"));
    expect(evening.routine.at(-1)?.id).toBe("slow-breath");
    expect(formatRoutineDuration(evening.routine, evening.blockMs)).toBe("4 Min");
    expect(everydayRoutineMeta(new Date("2026-12-26T10:00:00")).find((item) => item.id === "evening")?.durationLabel).toBe(
      "4 Min",
    );
    expect(everydayRoutine("walk").routine[0]?.animation.source).toBe("orb");
  });

  it("does not repeat the two morning side bends", () => {
    const morning = everydayRoutine("morning", [], new Date("2026-12-26T10:00:00"));
    const ids = morning.routine.map((exercise) => exercise.id);
    expect(ids.includes("standing-lateral-stretch") && ids.includes("side-bend")).toBe(false);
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

  it("does not treat video playback as absence", () => {
    const armed = armScheduler(createScheduler(45 * 60 * 1000), 1_000);
    const watching = applyPresence(armed, 1_000 + 6 * 60 * 1000, 6 * 60 * 1000, false, true);
    expect(watching.away).toBe(false);
  });

  it("holds a due break while a call is active, then releases a long microphone session", () => {
    const armed = { ...armScheduler(createScheduler(1_000), 0), nextBreakAt: 500 };
    const held = applyPresence(armed, 1_000, 0, true);
    expect(isBreakDue(held, 1_000)).toBe(false);
    const later = applyPresence(held, 1_000 + 21 * 60 * 1000, 0, true);
    expect(isBreakDue({ ...later, nextBreakAt: 500 }, 1_000 + 21 * 60 * 1000)).toBe(true);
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
