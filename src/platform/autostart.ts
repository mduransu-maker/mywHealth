import { STORAGE_KEYS, storageKey } from "./storage";

let memoryEnabled = false;

function canUseLocalStorage(): boolean {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
}

export function readBrowserAutostart(): boolean {
  if (!canUseLocalStorage()) {
    return memoryEnabled;
  }
  return localStorage.getItem(storageKey(STORAGE_KEYS.autostart)) === "1";
}

export function writeBrowserAutostart(enabled: boolean): void {
  memoryEnabled = enabled;
  if (!canUseLocalStorage()) {
    return;
  }
  localStorage.setItem(storageKey(STORAGE_KEYS.autostart), enabled ? "1" : "0");
}
