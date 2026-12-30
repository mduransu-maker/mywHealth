export type TrayAction =
  | "start-break"
  | "pause-today"
  | "quit"
  | "show"
  | "open-settings"
  | "call-hold";

export interface WindowPosition {
  x: number;
  y: number;
}

export interface SchedulerStatus {
  intervalMs: number;
  nextBreakAt: number | null;
  pausedUntil: number | null;
  sessionActive: boolean;
  away?: boolean;
  callHeld?: boolean;
  manualCallHold?: boolean;
  returnedRecently?: boolean;
}

export interface ReminderConfig {
  resetAfterAway: boolean;
  holdDuringCalls: boolean;
  activeHours: "off" | "8-18" | "9-18" | "10-19";
}

export interface PlatformAdapter {
  kind: "tauri" | "browser";
  hideWindow(): Promise<void>;
  showWindow(): Promise<void>;
  setWindowSize(width: number, height: number): Promise<void>;
  quitApp(): Promise<void>;
  startDragging(): Promise<void>;
  persist(key: string, value: string): Promise<void>;
  load(key: string): Promise<string | null>;
  saveWindowPosition(position: WindowPosition): Promise<void>;
  restoreWindowPosition(): Promise<void>;
  armBreakScheduler(intervalMs: number): Promise<void>;
  ensureBreakScheduler(intervalMs: number): Promise<void>;
  configureReminders(config: ReminderConfig): Promise<void>;
  setManualCallHold(held: boolean): Promise<void>;
  getSchedulerStatus(): Promise<SchedulerStatus>;
  snoozeBreak(delayMs: number): Promise<void>;
  pauseBreaksToday(): Promise<void>;
  resumeBreaksToday(): Promise<void>;
  isPausedToday(): Promise<boolean>;
  isAutostartEnabled(): Promise<boolean>;
  setAutostartEnabled(enabled: boolean): Promise<void>;
  acknowledgeBreak(): Promise<void>;
  setSessionActive(active: boolean): Promise<void>;
  onTrayAction(handler: (action: TrayAction) => void): Promise<() => void>;
  onBreakDue(handler: () => void): Promise<() => void>;
  onWindowHidden(handler: (hidden: boolean) => void): Promise<() => void>;
}
