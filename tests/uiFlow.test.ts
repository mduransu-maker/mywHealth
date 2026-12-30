import { describe, expect, it } from "vitest";
import {
  nextPausedToday,
  pauseSessionForSettings,
  sessionAfterStop,
  settingsAreAccessible,
  shouldHideWindowAfterSnooze,
  shouldHideWindowAfterStop,
  trayActionEffect,
} from "../src/app/uiFlow";
import { exercises } from "../src/data/exercises";
import { createIdleSession, startSession } from "../src/engine/sessionEngine";

const routine = exercises.slice(0, 3);

describe("ui flow", () => {
  it("returns to idle and keeps the window open after stop", () => {
    const stopped = sessionAfterStop(startSession(routine, 0));
    expect(stopped.status).toBe("idle");
    expect(stopped.routine).toHaveLength(0);
    expect(shouldHideWindowAfterStop()).toBe(false);
    expect(createIdleSession().status).toBe("idle");
  });

  it("returns to idle and hides the window after a 5-minute snooze", () => {
    const snoozed = sessionAfterStop(startSession(routine, 0));
    expect(snoozed.status).toBe("idle");
    expect(snoozed.routine).toHaveLength(0);
    expect(shouldHideWindowAfterSnooze()).toBe(true);
  });

  it("keeps settings reachable from idle, running, and paused sessions", () => {
    expect(settingsAreAccessible("idle")).toBe(true);
    expect(settingsAreAccessible("running")).toBe(true);
    expect(settingsAreAccessible("paused")).toBe(true);
    expect(settingsAreAccessible("stopped")).toBe(true);
    expect(settingsAreAccessible("completed")).toBe(false);
  });

  it("pauses a running session when settings open", () => {
    const running = startSession(routine, 0);
    const paused = pauseSessionForSettings(running, 4_000);
    expect(paused.status).toBe("paused");
    expect(pauseSessionForSettings(paused, 5_000).status).toBe("paused");
  });

  it("maps tray menu actions onto window, settings, and reminder effects", () => {
    expect(trayActionEffect("show")).toEqual({ type: "show" });
    expect(trayActionEffect("open-settings")).toEqual({ type: "open-settings" });
    expect(trayActionEffect("start-break")).toEqual({ type: "start-break" });
    expect(trayActionEffect("pause-today")).toEqual({ type: "toggle-pause-today" });
    expect(trayActionEffect("call-hold")).toEqual({ type: "toggle-call-hold" });
    expect(trayActionEffect("quit")).toEqual({ type: "quit" });
    expect(nextPausedToday(false)).toBe(true);
    expect(nextPausedToday(true)).toBe(false);
  });
});
