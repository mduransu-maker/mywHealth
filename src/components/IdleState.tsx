import type { AppSettings } from "../data/settings";

interface IdleStateProps {
  settings: AppSettings;
  pausedToday: boolean;
  onOpenBalance: () => void;
}

const EQUIPMENT_LABEL = {
  none: "Ohne Geräte",
  band: "Band",
  dumbbells: "Hanteln",
  both: "Band und Hanteln",
} as const;

export function IdleState({ settings, pausedToday, onOpenBalance }: IdleStateProps) {
  const summary =
    settings.mode === "desk"
      ? `${settings.desk.durationMinutes} Min · Schreibtisch`
      : `${settings.training.durationMinutes} Min · ${EQUIPMENT_LABEL[settings.training.equipment]}`;

  return (
    <section className="idle-state">
      <button
        type="button"
        className="idle-mark"
        aria-label="Tagesbilanz anzeigen"
        onClick={onOpenBalance}
      >
        <span />
      </button>
      <h1>MicroFit</h1>
      <p>{pausedToday ? "Heute pausiert" : summary}</p>
    </section>
  );
}
