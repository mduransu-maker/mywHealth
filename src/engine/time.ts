export function remainingMs(targetAt: number, now: number): number {
  return Math.max(0, targetAt - now);
}

export function targetFromRemaining(remaining: number, now: number): number {
  return now + Math.max(0, remaining);
}

export function clampProgress(elapsedMs: number, durationMs: number): number {
  if (durationMs <= 0) {
    return 1;
  }
  return Math.min(1, Math.max(0, elapsedMs / durationMs));
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatRingCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function endOfLocalDay(now: number): number {
  const date = new Date(now);
  date.setHours(24, 0, 0, 0);
  return date.getTime();
}

export interface PauseSnapshot {
  remainingMs: number;
  pausedAt: number;
}

export function pauseTimer(targetAt: number, now: number): PauseSnapshot {
  return {
    remainingMs: remainingMs(targetAt, now),
    pausedAt: now,
  };
}

export function resumeTimer(snapshot: PauseSnapshot, now: number): number {
  return targetFromRemaining(snapshot.remainingMs, now);
}

/** After sleep/wake, remaining time is recomputed from the absolute target. */
export function remainingAfterWake(targetAt: number, wakeAt: number): number {
  return remainingMs(targetAt, wakeAt);
}
