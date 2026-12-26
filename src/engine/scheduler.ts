import { endOfLocalDay } from "./time";

export const DEFAULT_BREAK_INTERVAL_MS = 45 * 60 * 1000;

export interface BreakSchedulerState {
  intervalMs: number;
  nextBreakAt: number | null;
  pausedUntil: number | null;
}

export function createScheduler(
  intervalMs = DEFAULT_BREAK_INTERVAL_MS,
): BreakSchedulerState {
  return {
    intervalMs,
    nextBreakAt: null,
    pausedUntil: null,
  };
}

export function armScheduler(state: BreakSchedulerState, now: number): BreakSchedulerState {
  return {
    ...state,
    nextBreakAt: now + state.intervalMs,
  };
}

export function pauseBreaksToday(state: BreakSchedulerState, now: number): BreakSchedulerState {
  return {
    ...state,
    pausedUntil: endOfLocalDay(now),
    nextBreakAt: null,
  };
}

export function resumeBreaksToday(state: BreakSchedulerState, now: number): BreakSchedulerState {
  return {
    ...state,
    pausedUntil: null,
    nextBreakAt: state.nextBreakAt ?? now + state.intervalMs,
  };
}

export function isPausedToday(state: BreakSchedulerState, now: number): boolean {
  return state.pausedUntil !== null && now < state.pausedUntil;
}

export function isBreakDue(state: BreakSchedulerState, now: number): boolean {
  if (isPausedToday(state, now)) {
    return false;
  }
  if (state.pausedUntil !== null && now >= state.pausedUntil) {
    return state.nextBreakAt !== null && now >= state.nextBreakAt;
  }
  return state.nextBreakAt !== null && now >= state.nextBreakAt;
}

export function snoozeBreak(
  state: BreakSchedulerState,
  now: number,
  delayMs: number,
): BreakSchedulerState {
  return {
    ...state,
    pausedUntil: null,
    nextBreakAt: now + delayMs,
  };
}

export function acknowledgeBreak(state: BreakSchedulerState, now: number): BreakSchedulerState {
  const clearedPause =
    state.pausedUntil !== null && now >= state.pausedUntil
      ? { ...state, pausedUntil: null }
      : state;
  return armScheduler(clearedPause, now);
}

export function remainingUntilBreakMs(state: BreakSchedulerState, now: number): number | null {
  if (isPausedToday(state, now) || state.nextBreakAt === null) {
    return null;
  }
  return Math.max(0, state.nextBreakAt - now);
}

/** Recompute due state from the stored absolute timestamp after sleep/wake. */
export function syncScheduler(state: BreakSchedulerState, now: number): BreakSchedulerState {
  if (state.pausedUntil !== null && now >= state.pausedUntil) {
    return {
      ...state,
      pausedUntil: null,
      nextBreakAt: state.nextBreakAt ?? now,
    };
  }
  return state;
}
