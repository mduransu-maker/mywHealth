import type { Exercise } from "../data/types";

export const DAILY_PROGRESS_STORAGE_KEY = "daily-progress";

export const BODY_REGIONS = [
  "Nacken",
  "Schulter & Brust",
  "Rumpf",
  "Beine & Füße",
  "Arme",
] as const;

export type BodyRegion = (typeof BODY_REGIONS)[number];

export interface DailyProgress {
  date: string;
  sessionsCompleted: number;
  completedExerciseIds: string[];
  coveredAreas: BodyRegion[];
}

const TARGET_REGION: Record<string, BodyRegion> = {
  neck: "Nacken",
  chest: "Schulter & Brust",
  shoulders: "Schulter & Brust",
  rear_delts: "Schulter & Brust",
  pectorals: "Schulter & Brust",
  deltoids: "Schulter & Brust",
  upper_back: "Schulter & Brust",
  lats: "Schulter & Brust",
  back: "Rumpf",
  lower_back: "Rumpf",
  obliques: "Rumpf",
  core: "Rumpf",
  abs: "Rumpf",
  hip_flexors: "Rumpf",
  calves: "Beine & Füße",
  hamstrings: "Beine & Füße",
  quads: "Beine & Füße",
  quadriceps: "Beine & Füße",
  glutes: "Beine & Füße",
  ankles: "Beine & Füße",
  wrists: "Arme",
  triceps: "Arme",
  biceps: "Arme",
  forearms: "Arme",
};

export function localDateKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function emptyDailyProgress(date = localDateKey()): DailyProgress {
  return {
    date,
    sessionsCompleted: 0,
    completedExerciseIds: [],
    coveredAreas: [],
  };
}

export function bodyRegionForExercise(exercise: Exercise): BodyRegion {
  for (const target of exercise.primaryTargets) {
    const region = TARGET_REGION[target];
    if (region) {
      return region;
    }
  }
  if (exercise.focus.includes("lower_body")) {
    return "Beine & Füße";
  }
  if (exercise.focus.includes("core")) {
    return "Rumpf";
  }
  if (exercise.focus.includes("upper_body") || exercise.focus.includes("mobility")) {
    return "Schulter & Brust";
  }
  return "Rumpf";
}

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}

export function normalizeDailyProgress(value: unknown, today = localDateKey()): DailyProgress {
  if (!value || typeof value !== "object") {
    return emptyDailyProgress(today);
  }

  const raw = value as Partial<DailyProgress>;
  if (raw.date !== today) {
    return emptyDailyProgress(today);
  }

  const completedExerciseIds = Array.isArray(raw.completedExerciseIds)
    ? unique(raw.completedExerciseIds.filter((id): id is string => typeof id === "string"))
    : [];
  const coveredAreas = Array.isArray(raw.coveredAreas)
    ? unique(
        raw.coveredAreas.filter((area): area is BodyRegion =>
          BODY_REGIONS.includes(area as BodyRegion),
        ),
      )
    : [];

  return {
    date: today,
    sessionsCompleted:
      typeof raw.sessionsCompleted === "number" && Number.isFinite(raw.sessionsCompleted)
        ? Math.max(0, Math.round(raw.sessionsCompleted))
        : 0,
    completedExerciseIds,
    coveredAreas,
  };
}

export function recordCompletedExercise(
  progress: DailyProgress,
  exercise: Exercise,
  today = localDateKey(),
): DailyProgress {
  const current = progress.date === today ? progress : emptyDailyProgress(today);
  const completedExerciseIds = unique([...current.completedExerciseIds, exercise.id]);
  const coveredAreas = unique([...current.coveredAreas, bodyRegionForExercise(exercise)]);
  return {
    ...current,
    completedExerciseIds,
    coveredAreas,
  };
}

export function recordCompletedSession(
  progress: DailyProgress,
  today = localDateKey(),
): DailyProgress {
  const current = progress.date === today ? progress : emptyDailyProgress(today);
  return {
    ...current,
    sessionsCompleted: current.sessionsCompleted + 1,
  };
}

export interface RegionProgress {
  region: BodyRegion;
  completed: number;
  total: number;
  ratio: number;
  covered: boolean;
}

export interface MovementBalance {
  sessionsCompleted: number;
  completedCount: number;
  enabledCount: number;
  coveredAreas: BodyRegion[];
  regions: RegionProgress[];
  summary: string;
  settingsSubtitle: string;
  heroCaption: string;
}

export function regionProgress(
  progress: DailyProgress,
  enabledExercises: readonly Exercise[],
): RegionProgress[] {
  const completed = new Set(progress.completedExerciseIds);
  return BODY_REGIONS.map((region) => {
    const inRegion = enabledExercises.filter((exercise) => bodyRegionForExercise(exercise) === region);
    const done = inRegion.filter((exercise) => completed.has(exercise.id)).length;
    const total = inRegion.length;
    return {
      region,
      completed: done,
      total,
      ratio: total === 0 ? 0 : done / total,
      covered: done > 0,
    };
  });
}

export function movementBalance(
  progress: DailyProgress,
  enabledExercises: readonly Exercise[],
): MovementBalance {
  const enabledIds = new Set(enabledExercises.map((exercise) => exercise.id));
  const completedCount = progress.completedExerciseIds.filter((id) => enabledIds.has(id)).length;
  const pauseLabel = progress.sessionsCompleted === 1 ? "Pause" : "Pausen";
  const regions = regionProgress(progress, enabledExercises);
  return {
    sessionsCompleted: progress.sessionsCompleted,
    completedCount,
    enabledCount: enabledExercises.length,
    coveredAreas: regions.filter((region) => region.covered).map((region) => region.region),
    regions,
    summary: `Heute · ${progress.sessionsCompleted} ${pauseLabel} · ${completedCount} / ${enabledExercises.length} Übungen`,
    settingsSubtitle: `Heute: ${progress.sessionsCompleted} ${pauseLabel} · ${completedCount} / ${enabledExercises.length} Übungen`,
    heroCaption: `Heute · ${progress.sessionsCompleted} ${pauseLabel}`,
  };
}
