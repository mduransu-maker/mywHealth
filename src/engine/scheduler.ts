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

export function remindersEnabled(state: Pick<BreakSchedulerState, "intervalMs">): boolean {
  return state.intervalMs > 0;
}

export function disarmScheduler(state: BreakSchedulerState): BreakSchedulerState {
  return {
    ...state,
    intervalMs: 0,
    nextBreakAt: null,
  };
}

export function armScheduler(state: BreakSchedulerState, now: number): BreakSchedulerState {
  if (!remindersEnabled(state) || isPausedToday(state, now)) {
    return {
      ...state,
      nextBreakAt: null,
    };
  }
  return {
    ...state,
    nextBreakAt: now + state.intervalMs,
  };
}

/** Arm on launch/reboot unless reminders are off or paused for today. */
export function ensureSchedulerArmed(
  state: BreakSchedulerState,
  now: number,
  intervalMs = state.intervalMs,
): BreakSchedulerState {
  if (intervalMs <= 0) {
    return disarmScheduler({ ...state, intervalMs: 0 });
  }
  const next = { ...state, intervalMs };
  if (isPausedToday(next, now)) {
    return next;
  }
  if (state.intervalMs !== intervalMs || next.nextBreakAt === null) {
    return armScheduler(next, now);
  }
  return next;
}

export function applyIntervalMinutes(
  state: BreakSchedulerState,
  intervalMinutes: number,
  now: number,
): BreakSchedulerState {
  if (intervalMinutes <= 0) {
    return disarmScheduler(state);
  }
  return armScheduler(
    {
      ...state,
      intervalMs: intervalMinutes * 60 * 1000,
      pausedUntil: state.pausedUntil,
    },
    now,
  );
}

export function formatNextBreakLabel(
  state: Pick<BreakSchedulerState, "intervalMs" | "nextBreakAt" | "pausedUntil">,
  now: number,
): string {
  if (!remindersEnabled(state)) {
    return "Erinnerungen aus";
  }
  if (isPausedToday(state as BreakSchedulerState, now)) {
    return "Heute pausiert";
  }
  if (state.nextBreakAt === null) {
    return "Nächste Pause geplant";
  }
  const remainingMs = Math.max(0, state.nextBreakAt - now);
  if (remainingMs < 60_000) {
    return "Nächste Pause in < 1 Min";
  }
  return `Nächste Pause in ${Math.ceil(remainingMs / 60_000)} Min`;
}

export function pauseBreaksToday(state: BreakSchedulerState, now: number): BreakSchedulerState {
  return {
    ...state,
    pausedUntil: endOfLocalDay(now),
    nextBreakAt: null,
  };
}

export function resumeBreaksToday(state: BreakSchedulerState, now: number): BreakSchedulerState {
  if (!remindersEnabled(state)) {
    return {
      ...disarmScheduler(state),
      pausedUntil: null,
    };
  }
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
  if (!remindersEnabled(state) || isPausedToday(state, now)) {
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
  if (!remindersEnabled(clearedPause)) {
    return disarmScheduler(clearedPause);
  }
  return armScheduler(clearedPause, now);
}

export function remainingUntilBreakMs(state: BreakSchedulerState, now: number): number | null {
  if (!remindersEnabled(state) || isPausedToday(state, now) || state.nextBreakAt === null) {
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
      nextBreakAt: remindersEnabled(state) ? (state.nextBreakAt ?? now) : null,
    };
  }
  return state;
}
