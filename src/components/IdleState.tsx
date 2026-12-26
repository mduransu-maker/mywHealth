import type { AppSettings } from "../data/settings";

interface IdleStateProps {
  settings: AppSettings;
  pausedToday: boolean;
}

const EQUIPMENT_LABEL = {
  none: "Ohne Geräte",
  band: "Band",
  dumbbells: "Hanteln",
  both: "Band und Hanteln",
} as const;

export function IdleState({ settings, pausedToday }: IdleStateProps) {
  const summary =
    settings.mode === "desk"
      ? `${settings.desk.durationMinutes} Min · Schreibtisch`
      : `${settings.training.durationMinutes} Min · ${EQUIPMENT_LABEL[settings.training.equipment]}`;

  return (
    <section className="idle-state">
      <div className="idle-mark" aria-hidden="true">
        <span />
      </div>
      <h1>MicroFit</h1>
      <p>{pausedToday ? "Heute pausiert" : summary}</p>
    </section>
  );
}
