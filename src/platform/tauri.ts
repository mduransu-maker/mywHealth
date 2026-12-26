import { invoke } from "@tauri-apps/api/core";
import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/dpi";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { STORAGE_KEYS, storageKey } from "./storage";
import type { PlatformAdapter, TrayAction, WindowPosition } from "./types";

function isTrayAction(value: string): value is TrayAction {
  return (
    value === "start-break" ||
    value === "pause-today" ||
    value === "quit" ||
    value === "show" ||
    value === "open-settings"
  );
}

export function createTauriPlatform(): PlatformAdapter {
  const appWindow = getCurrentWindow();

  return {
    kind: "tauri",
    async hideWindow() {
      await appWindow.hide();
    },
    async showWindow() {
      await invoke("show_overlay_window");
    },
    async setWindowSize(width, height) {
      const position = await appWindow.outerPosition();
      await appWindow.setSize(new LogicalSize(width, height));
      await appWindow.setPosition(position);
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
      localStorage.setItem(storageKey(STORAGE_KEYS.windowPosition), JSON.stringify(position));
    },
    async restoreWindowPosition() {
      const raw = localStorage.getItem(storageKey(STORAGE_KEYS.windowPosition));
      if (!raw) {
        return;
      }
      try {
        const position = JSON.parse(raw) as WindowPosition;
        await appWindow.setPosition(new PhysicalPosition(position.x, position.y));
      } catch {
        // Ignore invalid stored coordinates and keep the default placement.
      }
    },
    async armBreakScheduler(intervalMs) {
      await invoke("scheduler_arm", { intervalMs });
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
  const unlisten = await appWindow.onMoved(({ payload }) => {
    void platform.saveWindowPosition({ x: payload.x, y: payload.y });
  });
  return unlisten;
}
