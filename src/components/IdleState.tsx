import type { AppSettings } from "../data/settings";
import type { EverydayRoutineId } from "../data/types";

interface IdleStateProps {
  settings: AppSettings;
  pausedToday: boolean;
  nextBreakLabel: string;
  callHeld: boolean;
  onOpenBalance: () => void;
  onStartEveryday: (id: EverydayRoutineId) => void;
  onToggleCallHold: () => void;
}

export function IdleState({
  settings,
  pausedToday,
  nextBreakLabel,
  callHeld,
  onOpenBalance,
  onStartEveryday,
  onToggleCallHold,
}: IdleStateProps) {
  const summary = pausedToday
    ? "Heute pausiert"
    : settings.mode === "alltag"
      ? "Alltag · ein Tipp genügt"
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
      <div className="idle-quick-row" role="group" aria-label="Alltag">
        <button type="button" onClick={() => onStartEveryday("quick")}>
          1 Min
        </button>
        <button type="button" onClick={() => onStartEveryday("walk")}>
          Gehen
        </button>
        <button type="button" onClick={() => onStartEveryday("morning")}>
          Morgen
        </button>
      </div>
      <button
        type="button"
        className={`idle-call-hold ${callHeld ? "is-active" : ""}`}
        onClick={onToggleCallHold}
      >
        {callHeld ? "Gespräch halten" : "Im Gespräch"}
      </button>
    </section>
  );
}
