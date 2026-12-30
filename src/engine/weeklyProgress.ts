import { localDateKey } from "./dailyProgress";

export const WEEKLY_PROGRESS_STORAGE_KEY = "weekly-progress";

export interface DayBucket {
  date: string;
  sessionsCompleted: number;
}

export interface WeeklyProgress {
  days: DayBucket[];
}

export function emptyWeeklyProgress(): WeeklyProgress {
  return { days: [] };
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  date.setDate(date.getDate() + deltaDays);
  return localDateKey(date);
}

export function lastSevenDateKeys(today = localDateKey()): string[] {
  return Array.from({ length: 7 }, (_, index) => shiftDateKey(today, index - 6));
}

export function normalizeWeeklyProgress(value: unknown, today = localDateKey()): WeeklyProgress {
  const keep = new Set(lastSevenDateKeys(today).concat(shiftDateKey(today, -7)));
  if (!value || typeof value !== "object") {
    return emptyWeeklyProgress();
  }
  const raw = value as Partial<WeeklyProgress>;
  const days = Array.isArray(raw.days)
    ? raw.days
        .filter((entry): entry is DayBucket => {
          return (
            Boolean(entry) &&
            typeof entry === "object" &&
            typeof entry.date === "string" &&
            typeof entry.sessionsCompleted === "number"
          );
        })
        .map((entry) => ({
          date: entry.date,
          sessionsCompleted: Math.max(0, Math.round(entry.sessionsCompleted)),
        }))
        .filter((entry) => keep.has(entry.date))
    : [];
  return { days };
}

export function recordWeeklySession(
  progress: WeeklyProgress,
  today = localDateKey(),
): WeeklyProgress {
  const current = normalizeWeeklyProgress(progress, today);
  const existing = current.days.find((day) => day.date === today);
  const days = existing
    ? current.days.map((day) =>
        day.date === today ? { ...day, sessionsCompleted: day.sessionsCompleted + 1 } : day,
      )
    : [...current.days, { date: today, sessionsCompleted: 1 }];
  return { days };
}

export interface WeekOverview {
  days: Array<DayBucket & { weekday: string; isToday: boolean }>;
  sessionsCompleted: number;
  caption: string;
}

const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

export function weekOverview(progress: WeeklyProgress, today = localDateKey()): WeekOverview {
  const normalized = normalizeWeeklyProgress(progress, today);
  const byDate = new Map(normalized.days.map((day) => [day.date, day.sessionsCompleted]));
  const days = lastSevenDateKeys(today).map((date) => {
    const [year, month, day] = date.split("-").map(Number);
    const weekday = WEEKDAYS[new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1).getDay()] ?? "";
    return {
      date,
      weekday,
      isToday: date === today,
      sessionsCompleted: byDate.get(date) ?? 0,
    };
  });
  const sessionsCompleted = days.reduce((sum, day) => sum + day.sessionsCompleted, 0);
  const pauseLabel = sessionsCompleted === 1 ? "Pause" : "Pausen";
  return {
    days,
    sessionsCompleted,
    caption: `Diese Woche · ${sessionsCompleted} ${pauseLabel}`,
  };
}
