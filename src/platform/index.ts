import { createBrowserPlatform } from "./browser";
import { createTauriPlatform } from "./tauri";
import type { PlatformAdapter } from "./types";

export type { PlatformAdapter, SchedulerStatus, TrayAction, WindowPosition } from "./types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function createPlatform(): PlatformAdapter {
  return isTauriRuntime() ? createTauriPlatform() : createBrowserPlatform();
}
