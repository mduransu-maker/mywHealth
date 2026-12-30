import type { AppSettings } from "../data/settings";
import type { EverydayRoutineId } from "../data/types";
import { daySuggestion } from "../engine/everydayRoutines";

interface IdleStateProps {
  settings: AppSettings;
  pausedToday: boolean;
  nextBreakLabel: string;
  returnedRecently: boolean;
  now: number;
  onOpenBalance: () => void;
  onStartEveryday: (id: EverydayRoutineId) => void;
}

export function IdleState({
  settings,
  pausedToday,
  nextBreakLabel,
  returnedRecently,
  now,
  onOpenBalance,
  onStartEveryday,
}: IdleStateProps) {
  const suggestion = daySuggestion(new Date(now), returnedRecently);
  const summary = pausedToday
    ? "Heute pausiert"
    : returnedRecently
      ? "Wieder da"
      : settings.mode === "alltag"
        ? "Ruhig weiter"
        : `${settings.desk.durationMinutes} Min · Schreibtisch`;

  return (
    <section className="idle-state">
      <button
        type="button"
        className="idle-mark"
        aria-label="Wochenbilanz anzeigen"
        onClick={onOpenBalance}
      >
        <span />
      </button>
      <h1>MicroFit</h1>
      <p>{summary}</p>
      <p className="idle-next">{nextBreakLabel}</p>
      <button
        type="button"
        className="idle-suggestion"
        onClick={() => onStartEveryday(suggestion.id)}
      >
        {suggestion.label}
      </button>
    </section>
  );
}
