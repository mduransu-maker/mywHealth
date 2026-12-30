import type { ActiveHoursPreset } from "../data/types";
import { activeHoursWindow } from "../data/settings";

export const AWAY_RESET_MS = 5 * 60 * 1000;
export const CALL_GRACE_MS = 60 * 1000;
export const AUTO_CALL_HOLD_MAX_MS = 20 * 60 * 1000;

export interface PresenceSnapshot {
  idleMs: number;
  microphoneActive: boolean;
  displayHeldAwake: boolean;
}

export function isWithinActiveHours(now: number, preset: ActiveHoursPreset): boolean {
  const window = activeHoursWindow(preset);
  if (!window) {
    return true;
  }
  const hour = new Date(now).getHours();
  return hour >= window.startHour && hour < window.endHour;
}

export function nextActiveHoursStart(now: number, preset: ActiveHoursPreset): number | null {
  const window = activeHoursWindow(preset);
  if (!window) {
    return null;
  }
  const date = new Date(now);
  const start = new Date(date);
  start.setHours(window.startHour, 0, 0, 0);
  if (date.getTime() < start.getTime()) {
    return start.getTime();
  }
  start.setDate(start.getDate() + 1);
  return start.getTime();
}

export function isGenuineAbsence(idleMs: number, displayHeldAwake: boolean): boolean {
  return idleMs >= AWAY_RESET_MS && !displayHeldAwake;
}

export function autoCallHoldActive(
  holdDuringCalls: boolean,
  microphoneActive: boolean,
  micHoldStartedAt: number | null,
  now: number,
): boolean {
  if (!holdDuringCalls || !microphoneActive || micHoldStartedAt === null) {
    return false;
  }
  return now - micHoldStartedAt < AUTO_CALL_HOLD_MAX_MS;
}

export function callHoldActive(
  holdDuringCalls: boolean,
  microphoneActive: boolean,
  manualHold: boolean,
  micHoldStartedAt: number | null = null,
  now = 0,
): boolean {
  return manualHold || autoCallHoldActive(holdDuringCalls, microphoneActive, micHoldStartedAt, now);
}
