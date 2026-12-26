const PREFIX = "microfit:";

export function storageKey(key: string): string {
  return `${PREFIX}${key}`;
}

export const STORAGE_KEYS = {
  windowPosition: "window-position",
  scheduler: "scheduler",
  autostart: "autostart",
} as const;
