import { describe, expect, it } from "vitest";
import {
  acknowledgeBreak,
  applyIntervalMinutes,
  armScheduler,
  createScheduler,
  ensureSchedulerArmed,
  formatNextBreakLabel,
  isBreakDue,
  pauseBreaksToday,
  remainingUntilBreakMs,
  resumeBreaksToday,
  snoozeBreak,
  syncScheduler,
} from "../src/engine/scheduler";
import { endOfLocalDay } from "../src/engine/time";

describe("break scheduler", () => {
  it("arms the next break from an absolute timestamp", () => {
    const armed = armScheduler(createScheduler(45 * 60 * 1000), 1_000);
    expect(armed.nextBreakAt).toBe(1_000 + 45 * 60 * 1000);
    expect(isBreakDue(armed, 1_000)).toBe(false);
    expect(remainingUntilBreakMs(armed, 1_000)).toBe(45 * 60 * 1000);
  });

  it("auto-arms on startup unless reminders are off or paused today", () => {
    const launched = ensureSchedulerArmed(createScheduler(45 * 60 * 1000), 5_000);
    expect(launched.nextBreakAt).toBe(5_000 + 45 * 60 * 1000);

    const alreadyArmed = ensureSchedulerArmed(launched, 8_000);
    expect(alreadyArmed.nextBreakAt).toBe(launched.nextBreakAt);

    const switched = ensureSchedulerArmed(launched, 9_000, 30 * 60 * 1000);
    expect(switched.intervalMs).toBe(30 * 60 * 1000);
    expect(switched.nextBreakAt).toBe(9_000 + 30 * 60 * 1000);

    const disabled = ensureSchedulerArmed(launched, 10_000, 0);
    expect(disabled.intervalMs).toBe(0);
    expect(disabled.nextBreakAt).toBeNull();
    expect(isBreakDue(disabled, 10_000 + 60 * 60 * 1000)).toBe(false);
  });

  it("treats a sleep/wake jump as due when the target time has passed", () => {
    const armed = armScheduler(createScheduler(1_000), 0);
    expect(isBreakDue(armed, 500)).toBe(false);
    expect(isBreakDue(armed, 1_500)).toBe(true);
  });

  it("formats the live next-break countdown labels", () => {
    const armed = armScheduler(createScheduler(45 * 60 * 1000), 0);
    expect(formatNextBreakLabel(armed, 7 * 60 * 1000)).toBe("Nächste Pause in 38 Min");
    expect(formatNextBreakLabel(armed, 45 * 60 * 1000 - 20_000)).toBe("Nächste Pause in < 1 Min");
    expect(formatNextBreakLabel({ ...armed, intervalMs: 0, nextBreakAt: null }, 0)).toBe(
      "Erinnerungen aus",
    );

    const now = new Date("2026-12-26T10:00:00").getTime();
    const paused = pauseBreaksToday(armScheduler(createScheduler(), now), now);
    expect(formatNextBreakLabel(paused, now)).toBe("Heute pausiert");
  });

  it("resets the countdown immediately when the interval is changed", () => {
    const armed = armScheduler(createScheduler(45 * 60 * 1000), 1_000);
    const next = applyIntervalMinutes(armed, 30, 4_000);
    expect(next.intervalMs).toBe(30 * 60 * 1000);
    expect(next.nextBreakAt).toBe(4_000 + 30 * 60 * 1000);
    expect(formatNextBreakLabel(next, 4_000)).toBe("Nächste Pause in 30 Min");
  });

  it("re-arms after snooze, pause-today, resume, and acknowledge", () => {
    const armed = armScheduler(createScheduler(45 * 60 * 1000), 1_000);
    const snoozed = snoozeBreak(armed, 2_000, 5 * 60 * 1000);
    expect(snoozed.nextBreakAt).toBe(2_000 + 5 * 60 * 1000);
    expect(isBreakDue(snoozed, 2_000)).toBe(false);
    expect(isBreakDue(snoozed, 2_000 + 5 * 60 * 1000)).toBe(true);
    expect(snoozed.intervalMs).toBe(armed.intervalMs);

    const now = new Date("2026-12-26T10:00:00").getTime();
    const paused = pauseBreaksToday(armed, now);
    expect(isBreakDue(paused, now + 60_000)).toBe(false);
    const resumed = resumeBreaksToday(paused, now + 60_000);
    expect(resumed.pausedUntil).toBeNull();
    expect(resumed.nextBreakAt).toBe(now + 60_000 + resumed.intervalMs);

    const acknowledged = acknowledgeBreak(armed, 9_000);
    expect(acknowledged.nextBreakAt).toBe(9_000 + armed.intervalMs);
  });

  it("suppresses reminders until the end of the local day", () => {
    const now = new Date("2026-12-26T10:00:00").getTime();
    const paused = pauseBreaksToday(armScheduler(createScheduler(), now), now);
    expect(paused.pausedUntil).toBe(endOfLocalDay(now));
    expect(isBreakDue(paused, now + 60_000)).toBe(false);

    const nextDay = endOfLocalDay(now) + 1;
    const synced = syncScheduler(paused, nextDay);
    expect(synced.pausedUntil).toBeNull();
    const rearmed = acknowledgeBreak(synced, nextDay);
    expect(rearmed.nextBreakAt).toBe(nextDay + rearmed.intervalMs);
  });
});
