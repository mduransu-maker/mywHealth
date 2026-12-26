import rawExercises from "./exercises.json";
import type { Exercise } from "./types";

export const exercises: Exercise[] = rawExercises as Exercise[];

export function getExerciseById(id: string): Exercise | undefined {
  return exercises.find((exercise) => exercise.id === id);
}
