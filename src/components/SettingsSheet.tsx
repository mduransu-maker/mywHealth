import type { AppSettings } from "../data/settings";
import type { EquipmentChoice, ExerciseMode, Focus, SpaceChoice } from "../data/types";

interface SettingsSheetProps {
  settings: AppSettings;
  pausedToday: boolean;
  onChange: (settings: AppSettings) => void;
  onPauseToday: (paused: boolean) => void;
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  wrap = false,
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (value: T) => void;
  wrap?: boolean;
}) {
  return (
    <div className="setting-block">
      <div className="setting-label">{label}</div>
      <div className={`segmented ${wrap ? "is-wrap" : ""}`} role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={option.id === value ? "is-selected" : ""}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SettingsSheet({ settings, pausedToday, onChange, onPauseToday }: SettingsSheetProps) {
  const setMode = (mode: ExerciseMode) => onChange({ ...settings, mode });

  return (
    <section className="settings-sheet" aria-label="Einstellungen">
      <div className="segmented mode-switch" role="tablist" aria-label="Modus">
        <button
          type="button"
          role="tab"
          aria-selected={settings.mode === "desk"}
          className={settings.mode === "desk" ? "is-selected" : ""}
          onClick={() => setMode("desk")}
        >
          Schreibtisch
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={settings.mode === "training"}
          className={settings.mode === "training" ? "is-selected" : ""}
          onClick={() => setMode("training")}
        >
          Training
        </button>
      </div>

      {settings.mode === "desk" ? (
        <>
          <Segmented
            label="Intervall"
            value={String(settings.desk.intervalMinutes)}
            options={[
              { id: "30", label: "30 Min" },
              { id: "45", label: "45 Min" },
              { id: "60", label: "60 Min" },
            ]}
            onChange={(value) =>
              onChange({
                ...settings,
                desk: { ...settings.desk, intervalMinutes: Number(value) as 30 | 45 | 60 },
              })
            }
          />
          <Segmented
            label="Dauer"
            value={String(settings.desk.durationMinutes)}
            options={[
              { id: "3", label: "3 Min" },
              { id: "5", label: "5 Min" },
              { id: "8", label: "8 Min" },
            ]}
            onChange={(value) =>
              onChange({
                ...settings,
                desk: { ...settings.desk, durationMinutes: Number(value) as 3 | 5 | 8 },
              })
            }
          />
          <Segmented
            label="Block"
            value={String(settings.desk.blockSeconds)}
            options={[
              { id: "20", label: "20 s" },
              { id: "30", label: "30 s" },
              { id: "45", label: "45 s" },
            ]}
            onChange={(value) =>
              onChange({
                ...settings,
                desk: { ...settings.desk, blockSeconds: Number(value) as 20 | 30 | 45 },
              })
            }
          />
          <label className="toggle-row">
            <span>Ton</span>
            <input
              type="checkbox"
              checked={settings.desk.sound}
              onChange={(event) =>
                onChange({ ...settings, desk: { ...settings.desk, sound: event.target.checked } })
              }
            />
          </label>
          <label className="toggle-row">
            <span>Heute pausieren</span>
            <input
              type="checkbox"
              checked={pausedToday}
              onChange={(event) => onPauseToday(event.target.checked)}
            />
          </label>
        </>
      ) : (
        <>
          <Segmented
            label="Geräte"
            value={settings.training.equipment}
            options={[
              { id: "none", label: "Ohne" },
              { id: "band", label: "Band" },
              { id: "dumbbells", label: "Hanteln" },
              { id: "both", label: "Beides" },
            ]}
            onChange={(equipment: EquipmentChoice) =>
              onChange({ ...settings, training: { ...settings.training, equipment } })
            }
          />
          <Segmented
            label="Fokus"
            value={settings.training.focus}
            wrap
            options={[
              { id: "full_body", label: "Ganzkörper" },
              { id: "upper_body", label: "Oberkörper" },
              { id: "lower_body", label: "Unterkörper" },
              { id: "core", label: "Core" },
              { id: "mobility", label: "Mobilität" },
            ]}
            onChange={(focus: Focus) =>
              onChange({ ...settings, training: { ...settings.training, focus } })
            }
          />
          <Segmented
            label="Dauer"
            value={String(settings.training.durationMinutes)}
            options={[
              { id: "5", label: "5" },
              { id: "10", label: "10" },
              { id: "15", label: "15" },
              { id: "20", label: "20" },
            ]}
            onChange={(value) =>
              onChange({
                ...settings,
                training: {
                  ...settings.training,
                  durationMinutes: Number(value) as 5 | 10 | 15 | 20,
                },
              })
            }
          />
          <Segmented
            label="Platz"
            value={settings.training.space}
            wrap
            options={[
              { id: "standing", label: "Stehend" },
              { id: "small", label: "Kleiner Bereich" },
              { id: "floor", label: "Boden erlaubt" },
            ]}
            onChange={(space: SpaceChoice) =>
              onChange({ ...settings, training: { ...settings.training, space } })
            }
          />
        </>
      )}
    </section>
  );
}
