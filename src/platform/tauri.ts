import { invoke } from "@tauri-apps/api/core";
import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/dpi";
import { listen } from "@tauri-apps/api/event";
import { availableMonitors, getCurrentWindow } from "@tauri-apps/api/window";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import {
  clampWindowPosition,
  monitorBoundsFromWorkArea,
  WINDOW_POSITION_SAVE_DEBOUNCE_MS,
} from "../app/windowPosition";
import { STORAGE_KEYS, storageKey } from "./storage";
import type {
  PlatformAdapter,
  ReminderConfig,
  SchedulerStatus,
  TrayAction,
  WindowPosition,
} from "./types";

function isTrayAction(value: string): value is TrayAction {
  return (
    value === "start-break" ||
    value === "pause-today" ||
    value === "quit" ||
    value === "show" ||
    value === "open-settings" ||
    value === "call-hold"
  );
}

async function clampedPosition(position: WindowPosition): Promise<WindowPosition> {
  const appWindow = getCurrentWindow();
  const [size, monitors] = await Promise.all([appWindow.outerSize(), availableMonitors()]);
  return clampWindowPosition(
    position,
    { width: size.width, height: size.height },
    monitors.map(monitorBoundsFromWorkArea),
  );
}

export function createTauriPlatform(): PlatformAdapter {
  const appWindow = getCurrentWindow();

  return {
    kind: "tauri",
    async hideWindow() {
      await invoke("hide_overlay_window");
    },
    async showWindow() {
      await invoke("show_overlay_window");
    },
    async setWindowSize(width, height) {
      const position = await appWindow.outerPosition();
      await appWindow.setSize(new LogicalSize(width, height));
      const next = await clampedPosition({ x: position.x, y: position.y });
      await appWindow.setPosition(new PhysicalPosition(next.x, next.y));
    },
    async quitApp() {
      await invoke("quit_app");
    },
    async startDragging() {
      await appWindow.startDragging();
    },
    async persist(key, value) {
      localStorage.setItem(storageKey(key), value);
    },
    async load(key) {
      return localStorage.getItem(storageKey(key));
    },
    async saveWindowPosition(position: WindowPosition) {
      const next = await clampedPosition(position);
      localStorage.setItem(storageKey(STORAGE_KEYS.windowPosition), JSON.stringify(next));
    },
    async restoreWindowPosition() {
      const raw = localStorage.getItem(storageKey(STORAGE_KEYS.windowPosition));
      if (!raw) {
        return;
      }
      try {
        const position = JSON.parse(raw) as WindowPosition;
        const next = await clampedPosition(position);
        await appWindow.setPosition(new PhysicalPosition(next.x, next.y));
        localStorage.setItem(storageKey(STORAGE_KEYS.windowPosition), JSON.stringify(next));
      } catch {
        // Ignore invalid stored coordinates and keep the default placement.
      }
    },
    async armBreakScheduler(intervalMs) {
      await invoke("scheduler_arm", { intervalMs });
    },
    async ensureBreakScheduler(intervalMs) {
      await invoke("scheduler_ensure_armed", { intervalMs });
    },
    async configureReminders(config: ReminderConfig) {
      await invoke("scheduler_configure", {
        resetAfterAway: config.resetAfterAway,
        holdDuringCalls: config.holdDuringCalls,
        activeHours: config.activeHours,
      });
    },
    async setManualCallHold(held: boolean) {
      await invoke("scheduler_set_manual_call_hold", { held });
    },
    async getSchedulerStatus() {
      return invoke<SchedulerStatus>("scheduler_status");
    },
    async snoozeBreak(delayMs) {
      await invoke("scheduler_snooze", { delayMs });
    },
    async pauseBreaksToday() {
      await invoke("scheduler_pause_today");
    },
    async resumeBreaksToday() {
      await invoke("scheduler_resume_today");
    },
    async isPausedToday() {
      const snapshot = await invoke<{ pausedUntil: number | null }>("scheduler_status");
      return snapshot.pausedUntil !== null && Date.now() < snapshot.pausedUntil;
    },
    async isAutostartEnabled() {
      return isEnabled();
    },
    async setAutostartEnabled(enabled) {
      if (enabled) {
        await enable();
      } else {
        await disable();
      }
    },
    async acknowledgeBreak() {
      await invoke("scheduler_acknowledge");
    },
    async setSessionActive(active) {
      await invoke("scheduler_set_session_active", { active });
    },
    async onTrayAction(handler) {
      const unlisten = await listen<string>("tray-action", (event) => {
        if (isTrayAction(event.payload)) {
          handler(event.payload);
        }
      });
      return unlisten;
    },
    async onBreakDue(handler) {
      const unlisten = await listen("break-due", () => {
        handler();
      });
      return unlisten;
    },
    async onWindowHidden(handler) {
      handler(false);
      return () => undefined;
    },
  };
}

export async function bindTauriWindowPersistence(platform: PlatformAdapter): Promise<() => void> {
  const appWindow = getCurrentWindow();
  await platform.restoreWindowPosition();
  let timer: number | null = null;
  const unlisten = await appWindow.onMoved(({ payload }) => {
    if (timer !== null) {
      window.clearTimeout(timer);
    }
    timer = window.setTimeout(() => {
      timer = null;
      void platform.saveWindowPosition({ x: payload.x, y: payload.y });
    }, WINDOW_POSITION_SAVE_DEBOUNCE_MS);
  });
  return () => {
    if (timer !== null) {
      window.clearTimeout(timer);
    }
    unlisten();
  };
}
