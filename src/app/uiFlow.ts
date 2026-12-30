import { pauseSession, stopSession, type SessionState } from "../engine/sessionEngine";
import type { TrayAction } from "../platform/types";

export type TrayUiEffect =
  | { type: "show" }
  | { type: "open-settings" }
  | { type: "start-break" }
  | { type: "toggle-pause-today" }
  | { type: "toggle-call-hold" }
  | { type: "quit" };

export function sessionAfterStop(session: SessionState): SessionState {
  return stopSession(session);
}

export function shouldHideWindowAfterStop(): boolean {
  return false;
}

export function shouldHideWindowAfterSnooze(): boolean {
  return true;
}

export function settingsAreAccessible(status: SessionState["status"]): boolean {
  return status !== "completed";
}

export function pauseSessionForSettings(session: SessionState, now: number): SessionState {
  if (session.status === "running") {
    return pauseSession(session, now);
  }
  return session;
}

export function trayActionEffect(action: TrayAction): TrayUiEffect {
  switch (action) {
    case "show":
      return { type: "show" };
    case "open-settings":
      return { type: "open-settings" };
    case "start-break":
      return { type: "start-break" };
    case "pause-today":
      return { type: "toggle-pause-today" };
    case "call-hold":
      return { type: "toggle-call-hold" };
    case "quit":
      return { type: "quit" };
  }
}

export function nextPausedToday(currentlyPaused: boolean): boolean {
  return !currentlyPaused;
}
