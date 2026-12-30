export type ExerciseMode = "desk" | "training" | "alltag";
export type Equipment = "none" | "band" | "dumbbells";
export type Position = "seated" | "standing" | "floor";
export type Space = "small" | "medium" | "floor";
export type Intensity = "low" | "moderate";
export type Focus = "full_body" | "upper_body" | "lower_body" | "core" | "mobility";
export type EquipmentChoice = "none" | "band" | "dumbbells" | "both";
export type SpaceChoice = "standing" | "small" | "floor";
export type EverydayRoutineId = "quick" | "morning" | "unsit" | "walk" | "evening";
export type ActiveHoursPreset = "off" | "8-18" | "9-18" | "10-19";

export interface ExerciseAnimation {
  source: "flow" | "orb";
  sourceId: string;
  frames: string[];
  sequence: number[];
  frameDurationMs: number;
}

export interface Exercise {
  id: string;
  name: string;
  nameDe: string;
  mode: ExerciseMode[];
  equipment: Equipment[];
  movementPattern: string;
  primaryTargets: string[];
  secondaryTargets: string[];
  position: Position;
  space: Space;
  intensity: Intensity;
  focus: Focus[];
  durationSeconds: number;
  cue: string;
  animation: ExerciseAnimation;
}
