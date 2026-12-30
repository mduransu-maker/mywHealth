import type { Exercise, ExerciseMode } from "../data/types";
import { remainingMs, targetFromRemaining } from "./time";

export const EXERCISE_DURATION_MS = 30_000;
export const SESSION_EXERCISE_COUNT = 10;
export const SESSION_DURATION_MS = EXERCISE_DURATION_MS * SESSION_EXERCISE_COUNT;

export type SessionStatus = "idle" | "running" | "paused" | "completed" | "stopped";

export interface SessionState {
  status: SessionStatus;
  mode: ExerciseMode;
  routine: Exercise[];
  index: number;
  exerciseDurationMs: number;
  blockDurationMs: number;
  exerciseEndsAt: number | null;
  sessionEndsAt: number | null;
  pausedExerciseRemainingMs: number | null;
  pausedSessionRemainingMs: number | null;
}

export function createIdleSession(): SessionState {
  return {
    status: "idle",
    mode: "desk",
    routine: [],
    index: 0,
    exerciseDurationMs: EXERCISE_DURATION_MS,
    blockDurationMs: EXERCISE_DURATION_MS,
    exerciseEndsAt: null,
    sessionEndsAt: null,
    pausedExerciseRemainingMs: null,
    pausedSessionRemainingMs: null,
  };
}

function durationForExercise(exercise: Exercise | undefined, fallbackMs: number): number {
  if (exercise?.animation.source === "orb") {
    return Math.max(1, exercise.durationSeconds) * 1000;
  }
  return fallbackMs;
}

function remainingAfter(routine: Exercise[], index: number, fallbackMs: number): number {
  let total = 0;
  for (let i = index + 1; i < routine.length; i += 1) {
    total += durationForExercise(routine[i], fallbackMs);
  }
  return total;
}

function sessionEndFrom(
  exerciseEndsAt: number,
  index: number,
  routine: Exercise[],
  fallbackMs: number,
): number {
  return exerciseEndsAt + remainingAfter(routine, index, fallbackMs);
}

export function startSession(
  routine: Exercise[],
  now: number,
  exerciseDurationMs = EXERCISE_DURATION_MS,
  mode: ExerciseMode = "desk",
): SessionState {
  if (routine.length === 0) {
    throw new Error("Eine Session braucht mindestens eine Übung.");
  }

  const currentDuration = durationForExercise(routine[0], exerciseDurationMs);
  const exerciseEndsAt = now + currentDuration;
  return {
    status: "running",
    mode,
    routine,
    index: 0,
    exerciseDurationMs: currentDuration,
    blockDurationMs: exerciseDurationMs,
    exerciseEndsAt,
    sessionEndsAt: sessionEndFrom(exerciseEndsAt, 0, routine, exerciseDurationMs),
    pausedExerciseRemainingMs: null,
    pausedSessionRemainingMs: null,
  };
}

export function currentExercise(state: SessionState): Exercise | null {
  return state.routine[state.index] ?? null;
}

export function getExerciseRemainingMs(state: SessionState, now: number): number {
  if (state.status === "paused") {
    return state.pausedExerciseRemainingMs ?? 0;
  }
  if (state.status !== "running" || state.exerciseEndsAt === null) {
    return 0;
  }
  return remainingMs(state.exerciseEndsAt, now);
}

export function getSessionRemainingMs(state: SessionState, now: number): number {
  if (state.status === "paused") {
    return state.pausedSessionRemainingMs ?? 0;
  }
  if (state.status !== "running" || state.sessionEndsAt === null) {
    return 0;
  }
  return remainingMs(state.sessionEndsAt, now);
}

export function getSessionProgress(state: SessionState, now: number): number {
  const total = state.routine.reduce(
    (sum, exercise, index) =>
      sum + (index === state.index ? state.exerciseDurationMs : durationForExercise(exercise, state.blockDurationMs)),
    0,
  );
  if (total <= 0) {
    return 0;
  }
  if (state.status === "completed") {
    return 1;
  }
  if (state.status === "idle" || state.status === "stopped") {
    return 0;
  }
  const remaining = getSessionRemainingMs(state, now);
  return Math.min(1, Math.max(0, 1 - remaining / total));
}

export function pauseSession(state: SessionState, now: number): SessionState {
  if (state.status !== "running" || state.exerciseEndsAt === null || state.sessionEndsAt === null) {
    return state;
  }

  const synced = syncSession(state, now);
  if (synced.status !== "running" || synced.exerciseEndsAt === null || synced.sessionEndsAt === null) {
    return synced;
  }

  return {
    ...synced,
    status: "paused",
    pausedExerciseRemainingMs: remainingMs(synced.exerciseEndsAt, now),
    pausedSessionRemainingMs: remainingMs(synced.sessionEndsAt, now),
    exerciseEndsAt: null,
    sessionEndsAt: null,
  };
}

export function resumeSession(state: SessionState, now: number): SessionState {
  if (state.status !== "paused") {
    return state;
  }

  const exerciseRemaining = state.pausedExerciseRemainingMs ?? 0;
  const sessionRemaining = state.pausedSessionRemainingMs ?? 0;

  if (sessionRemaining <= 0 || exerciseRemaining <= 0 && state.index >= state.routine.length - 1) {
    return completeSession(state);
  }

  return {
    ...state,
    status: "running",
    exerciseEndsAt: targetFromRemaining(exerciseRemaining, now),
    sessionEndsAt: targetFromRemaining(sessionRemaining, now),
    pausedExerciseRemainingMs: null,
    pausedSessionRemainingMs: null,
  };
}

function completeSession(state: SessionState): SessionState {
  return {
    ...state,
    status: "completed",
    exerciseEndsAt: null,
    sessionEndsAt: null,
    pausedExerciseRemainingMs: null,
    pausedSessionRemainingMs: null,
  };
}

function advanceToIndex(state: SessionState, index: number, now: number): SessionState {
  if (index >= state.routine.length) {
    return completeSession(state);
  }

  const nextDuration = durationForExercise(state.routine[index], state.blockDurationMs);
  const exerciseEndsAt = now + nextDuration;
  return {
    ...state,
    status: "running",
    index,
    exerciseDurationMs: nextDuration,
    exerciseEndsAt,
    sessionEndsAt: sessionEndFrom(exerciseEndsAt, index, state.routine, state.blockDurationMs),
    pausedExerciseRemainingMs: null,
    pausedSessionRemainingMs: null,
  };
}

export function skipExercise(state: SessionState, now: number): SessionState {
  if (state.status !== "running" && state.status !== "paused") {
    return state;
  }

  const active = state.status === "paused" ? resumeSession(state, now) : syncSession(state, now);
  if (active.status !== "running") {
    return active;
  }

  return advanceToIndex(active, active.index + 1, now);
}

export function stopSession(state: SessionState): SessionState {
  if (state.status === "idle") {
    return state;
  }

  return createIdleSession();
}

export function syncSession(state: SessionState, now: number): SessionState {
  if (state.status !== "running" || state.exerciseEndsAt === null) {
    return state;
  }

  let index = state.index;
  let exerciseEndsAt = state.exerciseEndsAt;

  while (now >= exerciseEndsAt) {
    if (index >= state.routine.length - 1) {
      return completeSession(state);
    }
    index += 1;
    exerciseEndsAt += durationForExercise(state.routine[index], state.blockDurationMs);
  }

  if (index === state.index && exerciseEndsAt === state.exerciseEndsAt) {
    return state;
  }

  return {
    ...state,
    index,
    exerciseEndsAt,
    exerciseDurationMs: durationForExercise(state.routine[index], state.blockDurationMs),
    sessionEndsAt: sessionEndFrom(exerciseEndsAt, index, state.routine, state.blockDurationMs),
  };
}
