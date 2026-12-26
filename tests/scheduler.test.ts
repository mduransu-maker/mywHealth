import { describe, expect, it } from "vitest";
import {
  acknowledgeBreak,
  armScheduler,
  createScheduler,
  isBreakDue,
  pauseBreaksToday,
  remainingUntilBreakMs,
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

  it("treats a sleep/wake jump as due when the target time has passed", () => {
    const armed = armScheduler(createScheduler(1_000), 0);
    expect(isBreakDue(armed, 500)).toBe(false);
    expect(isBreakDue(armed, 1_500)).toBe(true);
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
