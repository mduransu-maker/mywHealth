import {
  acknowledgeBreak,
  applyIntervalMinutes,
  applyPresence,
  applyReminderSettings,
  createScheduler,
  ensureSchedulerArmed,
  isBreakDue,
  isPausedToday,
  normalizeSchedulerState,
  pauseBreaksToday,
  resumeBreaksToday,
  setManualCallHold,
  snoozeBreak,
  syncScheduler,
  type BreakSchedulerState,
} from "../engine/scheduler";
import { readBrowserAutostart, writeBrowserAutostart } from "./autostart";
import { STORAGE_KEYS, storageKey } from "./storage";
import type {
  PlatformAdapter,
  ReminderConfig,
  SchedulerStatus,
  TrayAction,
  WindowPosition,
} from "./types";

type Listener<T> = (value: T) => void;

function readScheduler(): BreakSchedulerState {
  const raw = localStorage.getItem(storageKey(STORAGE_KEYS.scheduler));
  if (!raw) {
    return createScheduler();
  }
  try {
    return normalizeSchedulerState(JSON.parse(raw));
  } catch {
    return createScheduler();
  }
}

function writeScheduler(state: BreakSchedulerState): void {
  localStorage.setItem(storageKey(STORAGE_KEYS.scheduler), JSON.stringify(state));
}

export function createBrowserPlatform(): PlatformAdapter {
  const trayListeners = new Set<Listener<TrayAction>>();
  const breakListeners = new Set<Listener<void>>();
  const hiddenListeners = new Set<Listener<boolean>>();
  let hidden = false;
  let sessionActive = false;
  let timer: number | null = null;
  let lastActivityAt = Date.now();

  const markActivity = () => {
    lastActivityAt = Date.now();
  };

  const emitHidden = (value: boolean) => {
    hidden = value;
    hiddenListeners.forEach((listener) => listener(value));
  };

  const tick = () => {
    const now = Date.now();
    const idleMs = Math.max(0, now - lastActivityAt);
    const state = applyPresence(syncScheduler(readScheduler(), now), now, idleMs, false);
    writeScheduler(state);
    if (!sessionActive && isBreakDue(state, now)) {
      breakListeners.forEach((listener) => listener());
    }
  };

  const ensureTicker = () => {
    if (timer !== null) {
      return;
    }
    timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    window.addEventListener("pointerdown", markActivity);
    window.addEventListener("keydown", markActivity);
    window.addEventListener("mousemove", markActivity);
  };

  return {
    kind: "browser",
    async hideWindow() {
      emitHidden(true);
    },
    async showWindow() {
      emitHidden(false);
    },
    async setWindowSize() {
      // Browser preview resizes the widget with CSS instead of a native window.
    },
    async quitApp() {
      emitHidden(true);
    },
    async startDragging() {
      // Browser preview has no native window chrome.
    },
    async persist(key, value) {
      localStorage.setItem(storageKey(key), value);
    },
    async load(key) {
      return localStorage.getItem(storageKey(key));
    },
    async saveWindowPosition(position: WindowPosition) {
      localStorage.setItem(storageKey(STORAGE_KEYS.windowPosition), JSON.stringify(position));
    },
    async restoreWindowPosition() {
      // Browser preview stays centered.
    },
    async armBreakScheduler(intervalMs) {
      const now = Date.now();
      writeScheduler(applyIntervalMinutes(readScheduler(), intervalMs / 60_000, now));
      ensureTicker();
    },
    async ensureBreakScheduler(intervalMs) {
      const now = Date.now();
      writeScheduler(ensureSchedulerArmed(syncScheduler(readScheduler(), now), now, intervalMs));
      ensureTicker();
    },
    async configureReminders(config: ReminderConfig) {
      const now = Date.now();
      writeScheduler(applyReminderSettings(readScheduler(), config, now));
      ensureTicker();
    },
    async setManualCallHold(held: boolean) {
      writeScheduler(setManualCallHold(readScheduler(), held, Date.now()));
      ensureTicker();
    },
    async getSchedulerStatus(): Promise<SchedulerStatus> {
      const now = Date.now();
      const idleMs = Math.max(0, now - lastActivityAt);
      const state = applyPresence(syncScheduler(readScheduler(), now), now, idleMs, false);
      writeScheduler(state);
      return {
        intervalMs: state.intervalMs,
        nextBreakAt: state.nextBreakAt,
        pausedUntil: state.pausedUntil,
        sessionActive,
        away: state.away,
        callHeld: state.manualCallHold || (state.callHoldUntil !== null && now < state.callHoldUntil),
        manualCallHold: state.manualCallHold,
        returnedRecently: state.returnedAt !== null && now - state.returnedAt < 8 * 60 * 1000,
      };
    },
    async snoozeBreak(delayMs) {
      sessionActive = false;
      writeScheduler(snoozeBreak(readScheduler(), Date.now(), delayMs));
      ensureTicker();
    },
    async pauseBreaksToday() {
      writeScheduler(pauseBreaksToday(readScheduler(), Date.now()));
    },
    async resumeBreaksToday() {
      writeScheduler(resumeBreaksToday(readScheduler(), Date.now()));
    },
    async isPausedToday() {
      const now = Date.now();
      return isPausedToday(syncScheduler(readScheduler(), now), now);
    },
    async isAutostartEnabled() {
      return readBrowserAutostart();
    },
    async setAutostartEnabled(enabled) {
      writeBrowserAutostart(enabled);
    },
    async acknowledgeBreak() {
      writeScheduler(acknowledgeBreak(readScheduler(), Date.now()));
    },
    async setSessionActive(active) {
      sessionActive = active;
    },
    async onTrayAction(handler) {
      trayListeners.add(handler);
      return () => {
        trayListeners.delete(handler);
      };
    },
    async onBreakDue(handler) {
      breakListeners.add(() => handler());
      ensureTicker();
      return () => {
        breakListeners.clear();
      };
    },
    async onWindowHidden(handler) {
      hiddenListeners.add(handler);
      handler(hidden);
      return () => {
        hiddenListeners.delete(handler);
      };
    },
  };
}
