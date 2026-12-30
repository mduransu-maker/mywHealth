import { everydayRoutineMeta } from "../engine/everydayRoutines";
import type { EverydayRoutineId } from "../data/types";

interface EverydaySheetProps {
  onStart: (id: EverydayRoutineId) => void;
}

export function EverydaySheet({ onStart }: EverydaySheetProps) {
  const routines = everydayRoutineMeta();
  return (
    <section className="everyday-sheet" aria-label="Alltag">
      <p className="everyday-lead">Was gerade passt.</p>
      <div className="everyday-grid">
        {routines
          .filter((routine) => routine.id !== "quick")
          .map((routine) => (
            <button
              key={routine.id}
              type="button"
              className="everyday-card"
              onClick={() => onStart(routine.id)}
            >
              <strong>{routine.title}</strong>
              <span>{routine.subtitle}</span>
              <small>{routine.durationLabel}</small>
            </button>
          ))}
      </div>
      <button type="button" className="everyday-quick" onClick={() => onStart("quick")}>
        Eine Minute
      </button>
    </section>
  );
}
