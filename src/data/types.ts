export type ExerciseMode = "desk" | "training";
export type Equipment = "none" | "band" | "dumbbells";
export type Position = "seated" | "standing" | "floor";
export type Space = "small" | "medium" | "floor";
export type Intensity = "low" | "moderate";
export type Focus = "full_body" | "upper_body" | "lower_body" | "core" | "mobility";
export type EquipmentChoice = "none" | "band" | "dumbbells" | "both";
export type SpaceChoice = "standing" | "small" | "floor";

export interface ExerciseAnimation {
  source: "flow";
  sourceId: string;
  frames: [string, string, string];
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
