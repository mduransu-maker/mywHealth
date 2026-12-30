import type { ActiveHoursPreset } from "../data/types";
import { activeHoursWindow } from "../data/settings";

export const AWAY_RESET_MS = 5 * 60 * 1000;
export const CALL_GRACE_MS = 60 * 1000;

export interface PresenceSnapshot {
  idleMs: number;
  microphoneActive: boolean;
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

export function shouldResetAfterAway(idleMs: number, enabled: boolean): boolean {
  return enabled && idleMs >= AWAY_RESET_MS;
}

export function callHoldActive(
  holdDuringCalls: boolean,
  microphoneActive: boolean,
  manualHold: boolean,
): boolean {
  return manualHold || (holdDuringCalls && microphoneActive);
}
