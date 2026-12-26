import type { AppSettings } from "../data/settings";
import type { Exercise } from "../data/types";
import { canDisableExercise, exercisesForMode } from "../engine/exercisePrefs";

interface ExerciseManagerProps {
  exercises: readonly Exercise[];
  settings: AppSettings;
  onToggle: (exerciseId: string, enabled: boolean) => void;
}

export function ExerciseManager({ exercises, settings, onToggle }: ExerciseManagerProps) {
  const list = exercisesForMode(exercises, settings.mode);

  return (
    <section className="exercise-manager" aria-label="Übungen verwalten">
      <div className="exercise-manager-list">
        {list.map((exercise) => {
          const enabled = !settings.disabledExerciseIds.includes(exercise.id);
          const locked = enabled && !canDisableExercise(exercises, settings, exercise.id);
          return (
            <label key={exercise.id} className={`toggle-row ${locked ? "is-locked" : ""}`}>
              <span>{exercise.nameDe}</span>
              <input
                type="checkbox"
                role="switch"
                checked={enabled}
                disabled={locked}
                onChange={(event) => onToggle(exercise.id, event.target.checked)}
              />
            </label>
          );
        })}
      </div>
    </section>
  );
}
