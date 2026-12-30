import type { ActiveHoursPreset } from "../data/types";
import {
  AWAY_RESET_MS,
  CALL_GRACE_MS,
  callHoldActive,
  isWithinActiveHours,
  nextActiveHoursStart,
} from "./presence";
import { endOfLocalDay } from "./time";

export const DEFAULT_BREAK_INTERVAL_MS = 45 * 60 * 1000;

export interface BreakSchedulerState {
  intervalMs: number;
  nextBreakAt: number | null;
  pausedUntil: number | null;
  resetAfterAway: boolean;
  holdDuringCalls: boolean;
  activeHours: ActiveHoursPreset;
  away: boolean;
  microphoneActive: boolean;
  displayHeldAwake: boolean;
  manualCallHold: boolean;
  callHoldUntil: number | null;
  micHoldStartedAt: number | null;
  returnedAt: number | null;
}

export function createScheduler(
  intervalMs = DEFAULT_BREAK_INTERVAL_MS,
): BreakSchedulerState {
  return {
    intervalMs,
    nextBreakAt: null,
    pausedUntil: null,
    resetAfterAway: true,
    holdDuringCalls: true,
    activeHours: "off",
    away: false,
    microphoneActive: false,
    displayHeldAwake: false,
    manualCallHold: false,
    callHoldUntil: null,
    micHoldStartedAt: null,
    returnedAt: null,
  };
}

export function normalizeSchedulerState(value: unknown): BreakSchedulerState {
  const fallback = createScheduler();
  if (!value || typeof value !== "object") {
    return fallback;
  }
  const raw = value as Partial<BreakSchedulerState>;
  return {
    ...fallback,
    intervalMs: typeof raw.intervalMs === "number" ? raw.intervalMs : fallback.intervalMs,
    nextBreakAt: typeof raw.nextBreakAt === "number" ? raw.nextBreakAt : null,
    pausedUntil: typeof raw.pausedUntil === "number" ? raw.pausedUntil : null,
    resetAfterAway: typeof raw.resetAfterAway === "boolean" ? raw.resetAfterAway : true,
    holdDuringCalls: typeof raw.holdDuringCalls === "boolean" ? raw.holdDuringCalls : true,
    activeHours:
      raw.activeHours === "8-18" || raw.activeHours === "9-18" || raw.activeHours === "10-19"
        ? raw.activeHours
        : "off",
    away: Boolean(raw.away),
    microphoneActive: Boolean(raw.microphoneActive),
    displayHeldAwake: Boolean(raw.displayHeldAwake),
    manualCallHold: Boolean(raw.manualCallHold),
    callHoldUntil: typeof raw.callHoldUntil === "number" ? raw.callHoldUntil : null,
    micHoldStartedAt: typeof raw.micHoldStartedAt === "number" ? raw.micHoldStartedAt : null,
    returnedAt: typeof raw.returnedAt === "number" ? raw.returnedAt : null,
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

function heldForCall(state: BreakSchedulerState, now: number): boolean {
  if (
    callHoldActive(
      state.holdDuringCalls,
      state.microphoneActive,
      state.manualCallHold,
      state.micHoldStartedAt,
      now,
    )
  ) {
    return true;
  }
  return state.callHoldUntil !== null && now < state.callHoldUntil;
}

export function armScheduler(state: BreakSchedulerState, now: number): BreakSchedulerState {
  if (!remindersEnabled(state) || isPausedToday(state, now)) {
    return {
      ...state,
      nextBreakAt: null,
    };
  }
  if (!isWithinActiveHours(now, state.activeHours)) {
    return {
      ...state,
      nextBreakAt: nextActiveHoursStart(now, state.activeHours),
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

export function applyReminderSettings(
  state: BreakSchedulerState,
  settings: Pick<BreakSchedulerState, "resetAfterAway" | "holdDuringCalls" | "activeHours">,
  now: number,
): BreakSchedulerState {
  const next = {
    ...state,
    resetAfterAway: settings.resetAfterAway,
    holdDuringCalls: settings.holdDuringCalls,
    activeHours: settings.activeHours,
  };
  if (!remindersEnabled(next) || isPausedToday(next, now)) {
    return next;
  }
  if (!isWithinActiveHours(now, next.activeHours)) {
    return {
      ...next,
      nextBreakAt: nextActiveHoursStart(now, next.activeHours),
    };
  }
  if (next.nextBreakAt === null) {
    return armScheduler(next, now);
  }
  return next;
}

export function formatNextBreakLabel(
  state: Pick<
    BreakSchedulerState,
    | "intervalMs"
    | "nextBreakAt"
    | "pausedUntil"
    | "activeHours"
    | "holdDuringCalls"
    | "microphoneActive"
    | "manualCallHold"
    | "callHoldUntil"
    | "away"
    | "micHoldStartedAt"
  >,
  now: number,
): string {
  if (!remindersEnabled(state)) {
    return "Erinnerungen aus";
  }
  if (isPausedToday(state as BreakSchedulerState, now)) {
    return "Heute pausiert";
  }
  if (state.away) {
    return "Abwesend · Timer ruht";
  }
  if (
    callHoldActive(
      state.holdDuringCalls,
      state.microphoneActive,
      state.manualCallHold,
      state.micHoldStartedAt,
      now,
    ) ||
    (state.callHoldUntil !== null && now < state.callHoldUntil)
  ) {
    return "Gespräch · Pause wartet";
  }
  if (!isWithinActiveHours(now, state.activeHours)) {
    return "Außerhalb der aktiven Stunden";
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
  if (!remindersEnabled(state) || isPausedToday(state, now) || state.away) {
    return false;
  }
  if (heldForCall(state, now) || !isWithinActiveHours(now, state.activeHours)) {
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
  let next = state;
  if (next.pausedUntil !== null && now >= next.pausedUntil) {
    next = {
      ...next,
      pausedUntil: null,
      nextBreakAt: remindersEnabled(next) ? (next.nextBreakAt ?? now) : null,
    };
  }
  if (next.callHoldUntil !== null && now >= next.callHoldUntil && !heldForCall({ ...next, callHoldUntil: null }, now)) {
    next = { ...next, callHoldUntil: null };
  }
  if (
    remindersEnabled(next) &&
    !isPausedToday(next, now) &&
    !isWithinActiveHours(now, next.activeHours)
  ) {
    next = {
      ...next,
      nextBreakAt: nextActiveHoursStart(now, next.activeHours),
    };
  }
  return next;
}

export function applyPresence(
  state: BreakSchedulerState,
  now: number,
  idleMs: number,
  microphoneActive: boolean,
  displayHeldAwake = false,
): BreakSchedulerState {
  let micHoldStartedAt = state.micHoldStartedAt;
  if (microphoneActive && micHoldStartedAt === null) {
    micHoldStartedAt = now;
  }
  if (!microphoneActive) {
    micHoldStartedAt = null;
  }

  let next = syncScheduler(
    { ...state, microphoneActive, displayHeldAwake, micHoldStartedAt },
    now,
  );
  const wasHeld = heldForCall(state, now);
  const nowHeld = callHoldActive(
    next.holdDuringCalls,
    microphoneActive,
    next.manualCallHold,
    next.micHoldStartedAt,
    now,
  );

  const genuineAway = next.resetAfterAway && idleMs >= AWAY_RESET_MS && !displayHeldAwake;
  if (genuineAway) {
    next = { ...next, away: true };
  } else if (next.away && (idleMs < 2_000 || displayHeldAwake)) {
    next = { ...armScheduler({ ...next, away: false }, now), returnedAt: now };
  } else if (!next.resetAfterAway) {
    next = { ...next, away: false };
  }

  if (wasHeld && !nowHeld) {
    next = {
      ...next,
      callHoldUntil: now + CALL_GRACE_MS,
    };
  }
  if (nowHeld) {
    next = { ...next, callHoldUntil: null };
  }
  return next;
}

export function setManualCallHold(
  state: BreakSchedulerState,
  held: boolean,
  now: number,
): BreakSchedulerState {
  const wasHeld = heldForCall(state, now);
  const next = { ...state, manualCallHold: held };
  const nowHeld = heldForCall(next, now);
  if (wasHeld && !nowHeld) {
    return { ...next, callHoldUntil: now + CALL_GRACE_MS };
  }
  return next;
}
