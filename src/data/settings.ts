import {
  isAppearancePreference,
  type AppearancePreference,
} from "../app/theme";
import {
  isWindowSizePreset,
  type WindowSizePreset,
} from "../app/windowSize";
import type { EquipmentChoice, ExerciseMode, Focus, SpaceChoice } from "./types";

export type DeskIntervalMinutes = 0 | 30 | 45 | 60;
export type DeskDurationMinutes = 3 | 5 | 8;
export type BlockSeconds = 20 | 30 | 45;
export type TrainingDurationMinutes = 5 | 10 | 15 | 20;

export interface DeskSettings {
  intervalMinutes: DeskIntervalMinutes;
  durationMinutes: DeskDurationMinutes;
  blockSeconds: BlockSeconds;
  sound: boolean;
}

export interface TrainingSettings {
  equipment: EquipmentChoice;
  focus: Focus;
  durationMinutes: TrainingDurationMinutes;
  space: SpaceChoice;
}

export interface AppSettings {
  mode: ExerciseMode;
  appearance: AppearancePreference;
  windowSize: WindowSizePreset;
  disabledExerciseIds: string[];
  desk: DeskSettings;
  training: TrainingSettings;
}

export const SETTINGS_STORAGE_KEY = "settings";

export const DEFAULT_SETTINGS: AppSettings = {
  mode: "desk",
  appearance: "system",
  windowSize: "normal",
  disabledExerciseIds: [],
  desk: {
    intervalMinutes: 45,
    durationMinutes: 5,
    blockSeconds: 30,
    sound: true,
  },
  training: {
    equipment: "none",
    focus: "full_body",
    durationMinutes: 10,
    space: "small",
  },
};

const INTERVALS: DeskIntervalMinutes[] = [0, 30, 45, 60];
const DESK_DURATIONS: DeskDurationMinutes[] = [3, 5, 8];
const BLOCKS: BlockSeconds[] = [20, 30, 45];
const TRAINING_DURATIONS: TrainingDurationMinutes[] = [5, 10, 15, 20];
const EQUIPMENT: EquipmentChoice[] = ["none", "band", "dumbbells", "both"];
const FOCUSES: Focus[] = ["full_body", "upper_body", "lower_body", "core", "mobility"];
const SPACES: SpaceChoice[] = ["standing", "small", "floor"];

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function normalizeDisabledIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return [...new Set(value.filter((id): id is string => typeof id === "string" && id.length > 0))];
}

export function normalizeSettings(value: unknown): AppSettings {
  const raw = value && typeof value === "object" ? (value as Partial<AppSettings>) : {};
  const desk = raw.desk && typeof raw.desk === "object" ? raw.desk : DEFAULT_SETTINGS.desk;
  const training =
    raw.training && typeof raw.training === "object" ? raw.training : DEFAULT_SETTINGS.training;

  return {
    mode: raw.mode === "training" ? "training" : "desk",
    appearance: isAppearancePreference(raw.appearance)
      ? raw.appearance
      : DEFAULT_SETTINGS.appearance,
    windowSize: isWindowSizePreset(raw.windowSize) ? raw.windowSize : DEFAULT_SETTINGS.windowSize,
    disabledExerciseIds: normalizeDisabledIds(raw.disabledExerciseIds),
    desk: {
      intervalMinutes: pick(desk.intervalMinutes, INTERVALS, DEFAULT_SETTINGS.desk.intervalMinutes),
      durationMinutes: pick(desk.durationMinutes, DESK_DURATIONS, DEFAULT_SETTINGS.desk.durationMinutes),
      blockSeconds: pick(desk.blockSeconds, BLOCKS, DEFAULT_SETTINGS.desk.blockSeconds),
      sound: typeof desk.sound === "boolean" ? desk.sound : DEFAULT_SETTINGS.desk.sound,
    },
    training: {
      equipment: pick(training.equipment, EQUIPMENT, DEFAULT_SETTINGS.training.equipment),
      focus: pick(training.focus, FOCUSES, DEFAULT_SETTINGS.training.focus),
      durationMinutes: pick(
        training.durationMinutes,
        TRAINING_DURATIONS,
        DEFAULT_SETTINGS.training.durationMinutes,
      ),
      space: pick(training.space, SPACES, DEFAULT_SETTINGS.training.space),
    },
  };
}

export function routineLength(settings: AppSettings): number {
  const durationMinutes =
    settings.mode === "desk" ? settings.desk.durationMinutes : settings.training.durationMinutes;
  const blockSeconds = settings.mode === "desk" ? settings.desk.blockSeconds : 30;
  return Math.max(1, Math.round((durationMinutes * 60) / blockSeconds));
}

export function blockDurationMs(settings: AppSettings): number {
  const seconds = settings.mode === "desk" ? settings.desk.blockSeconds : 30;
  return seconds * 1000;
}
