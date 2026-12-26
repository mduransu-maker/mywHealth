import { describe, expect, it } from "vitest";
import { exercises } from "../src/data/exercises";
import {
  createIdleSession,
  currentExercise,
  getExerciseRemainingMs,
  getSessionRemainingMs,
  pauseSession,
  resumeSession,
  skipExercise,
  startSession,
  stopSession,
  syncSession,
} from "../src/engine/sessionEngine";

const routine = exercises.slice(0, 3);

describe("session engine", () => {
  it("starts a running session on the first exercise", () => {
    const state = startSession(routine, 1_000);
    expect(state.status).toBe("running");
    expect(state.index).toBe(0);
    expect(currentExercise(state)?.id).toBe(routine[0]?.id);
    expect(getExerciseRemainingMs(state, 1_000)).toBe(30_000);
    expect(getSessionRemainingMs(state, 1_000)).toBe(90_000);
  });

  it("pauses and resumes without losing remaining time", () => {
    const started = startSession(routine, 0);
    const paused = pauseSession(started, 8_000);
    expect(paused.status).toBe("paused");
    expect(getExerciseRemainingMs(paused, 20_000)).toBe(22_000);

    const resumed = resumeSession(paused, 20_000);
    expect(resumed.status).toBe("running");
    expect(getExerciseRemainingMs(resumed, 20_000)).toBe(22_000);
    expect(getExerciseRemainingMs(resumed, 25_000)).toBe(17_000);
  });

  it("advances across exercises after a sleep/wake jump", () => {
    const started = startSession(routine, 0);
    const afterWake = syncSession(started, 65_000);
    expect(afterWake.status).toBe("running");
    expect(afterWake.index).toBe(2);
    expect(getExerciseRemainingMs(afterWake, 65_000)).toBe(25_000);
  });

  it("skips to the next exercise and completes after the last skip", () => {
    const started = startSession(routine, 0);
    const skipped = skipExercise(started, 4_000);
    expect(skipped.index).toBe(1);
    expect(getExerciseRemainingMs(skipped, 4_000)).toBe(30_000);

    const last = skipExercise(skipped, 5_000);
    const completed = skipExercise(last, 6_000);
    expect(completed.status).toBe("completed");
  });

  it("stops back to a cleared session and completes when time runs out", () => {
    const started = startSession(routine, 0);
    const stopped = stopSession(started);
    expect(stopped.status).toBe("stopped");
    expect(stopped.routine).toHaveLength(0);

    const completed = syncSession(started, 90_000);
    expect(completed.status).toBe("completed");
    expect(createIdleSession().status).toBe("idle");
  });
});
