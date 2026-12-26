import { useState, type ReactNode } from "react";
import { previewChime } from "../audio/chime";
import type { AppearancePreference } from "../app/theme";
import { WINDOW_SIZE_OPTIONS, type WindowSizePreset } from "../app/windowSize";
import type { AppSettings } from "../data/settings";
import type { EquipmentChoice, Exercise, ExerciseMode, Focus, SpaceChoice } from "../data/types";
import type { MovementBalance } from "../engine/dailyProgress";
import { enabledExercisesForSettings, toggleDisabledExercise } from "../engine/exercisePrefs";
import { ExerciseManager } from "./ExerciseManager";

interface SettingsSheetProps {
  exercises: readonly Exercise[];
  settings: AppSettings;
  pausedToday: boolean;
  autostartEnabled: boolean;
  nextBreakLabel: string;
  countdownPulse: boolean;
  exerciseManagerOpen: boolean;
  balance: MovementBalance;
  onExerciseManagerOpen: (open: boolean) => void;
  onOpenBalance: () => void;
  onChange: (settings: AppSettings) => void;
  onPauseToday: (paused: boolean) => void;
  onAutostartChange: (enabled: boolean) => void;
}

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 9a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </svg>
  );
}

function PowerIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3v8" />
      <path d="M7.2 6.4a7 7 0 1 0 9.6 0" />
    </svg>
  );
}

function MonitorIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="11" rx="2" />
      <path d="M8 19h8M12 16v3" />
    </svg>
  );
}

function DumbbellIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 9v6M18 9v6M4 10.5v3M20 10.5v3M6 12h12" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 19V10M12 19V5M19 19v-7" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 7h11M9 12h11M9 17h11" />
      <path d="M5 7h.01M5 12h.01M5 17h.01" />
    </svg>
  );
}

function ToggleRow({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span className="toggle-leading">
        <span className="toggle-icon">{icon}</span>
        {label}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

function PillGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  wrap = false,
  compact = false,
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (value: T) => void;
  wrap?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="setting-block">
      <div className="setting-label">{label}</div>
      <div
        className={`pill-row ${wrap ? "is-wrap" : ""} ${compact ? "is-interval" : ""}`}
        role="group"
        aria-label={label}
      >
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

function ModeCard({
  active,
  title,
  subtitle,
  icon,
  onClick,
}: {
  active: boolean;
  title: string;
  subtitle: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={`mode-card ${active ? "is-active" : ""}`}
      onClick={onClick}
    >
      {active ? (
        <span className="mode-check" aria-hidden="true">
          ✓
        </span>
      ) : null}
      <span className="mode-card-icon">{icon}</span>
      <strong>{title}</strong>
      <span>{subtitle}</span>
    </button>
  );
}

export function SettingsSheet({
  exercises,
  settings,
  pausedToday,
  autostartEnabled,
  nextBreakLabel,
  countdownPulse,
  exerciseManagerOpen,
  balance,
  onExerciseManagerOpen,
  onOpenBalance,
  onChange,
  onPauseToday,
  onAutostartChange,
}: SettingsSheetProps) {
  const [internalManagerOpen, setInternalManagerOpen] = useState(false);
  const managerOpen = exerciseManagerOpen ?? internalManagerOpen;
  const setMode = (mode: ExerciseMode) => onChange({ ...settings, mode });
  const enabledCount = enabledExercisesForSettings(exercises, settings).length;

  if (managerOpen) {
    return (
      <ExerciseManager
        exercises={exercises}
        settings={settings}
        onToggle={(exerciseId, enabled) =>
          onChange(toggleDisabledExercise(exercises, settings, exerciseId, !enabled))
        }
      />
    );
  }

  return (
    <section className="settings-sheet" aria-label="Einstellungen">
      <p className={`settings-next-break ${countdownPulse ? "is-pulsing" : ""}`}>{nextBreakLabel}</p>
      <div className="setting-block">
        <div className="setting-label">Modus</div>
        <div className="mode-cards" role="tablist" aria-label="Modus">
          <ModeCard
            active={settings.mode === "desk"}
            title="Desk Mode"
            subtitle="Am Schreibtisch"
            icon={<MonitorIcon />}
            onClick={() => setMode("desk")}
          />
          <ModeCard
            active={settings.mode === "training"}
            title="Training Mode"
            subtitle="Mit Equipment"
            icon={<DumbbellIcon />}
            onClick={() => setMode("training")}
          />
        </div>
      </div>

      {settings.mode === "desk" ? (
        <>
          <PillGroup
            label="Intervall"
            value={String(settings.desk.intervalMinutes)}
            compact
            options={[
              { id: "0", label: "Aus" },
              { id: "30", label: "30 Min" },
              { id: "45", label: "45 Min" },
              { id: "60", label: "60 Min" },
            ]}
            onChange={(value) =>
              onChange({
                ...settings,
                desk: { ...settings.desk, intervalMinutes: Number(value) as 0 | 30 | 45 | 60 },
              })
            }
          />
          <PillGroup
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
          <PillGroup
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
        </>
      ) : (
        <>
          <PillGroup
            label="Equipment"
            value={settings.training.equipment}
            wrap
            options={[
              { id: "none", label: "Ohne Geräte" },
              { id: "band", label: "Band" },
              { id: "dumbbells", label: "Hanteln" },
              { id: "both", label: "Beides" },
            ]}
            onChange={(equipment: EquipmentChoice) =>
              onChange({ ...settings, training: { ...settings.training, equipment } })
            }
          />
          <PillGroup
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
          <PillGroup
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
          <PillGroup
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

      <PillGroup
        label="Darstellung"
        value={settings.appearance}
        options={[
          { id: "system", label: "System" },
          { id: "light", label: "Hell" },
          { id: "dark", label: "Dunkel" },
        ]}
        onChange={(appearance: AppearancePreference) => onChange({ ...settings, appearance })}
      />

      <PillGroup
        label="Größe"
        value={settings.windowSize}
        options={WINDOW_SIZE_OPTIONS.map((option) => ({ id: option.id, label: option.label }))}
        onChange={(windowSize: WindowSizePreset) => onChange({ ...settings, windowSize })}
      />

      <div className="settings-group">
        {settings.mode === "desk" ? (
          <>
            <ToggleRow
              icon={<BellIcon />}
              label="Ton"
              checked={settings.desk.sound}
              onChange={(sound) => {
                onChange({ ...settings, desk: { ...settings.desk, sound } });
                if (sound) {
                  previewChime();
                }
              }}
            />
            <ToggleRow
              icon={<ClockIcon />}
              label="Heute pausieren"
              checked={pausedToday}
              onChange={onPauseToday}
            />
          </>
        ) : null}
        <ToggleRow
          icon={<PowerIcon />}
          label="Beim Start öffnen"
          checked={autostartEnabled}
          onChange={onAutostartChange}
        />
      </div>

      <button type="button" className="settings-nav-card" onClick={onOpenBalance}>
        <span className="settings-nav-icon">
          <ChartIcon />
        </span>
        <span className="settings-nav-copy">
          <strong>Deine Bewegungsbilanz</strong>
          <small>{balance.settingsSubtitle}</small>
        </span>
        <span className="settings-nav-chevron" aria-hidden="true">
          ›
        </span>
      </button>

      <button
        type="button"
        className="settings-nav-card"
        onClick={() => {
          setInternalManagerOpen(true);
          onExerciseManagerOpen(true);
        }}
      >
        <span className="settings-nav-icon">
          <ListIcon />
        </span>
        <span className="settings-nav-copy">
          <strong>Übungen verwalten</strong>
          <small>{enabledCount} aktiv</small>
        </span>
        <span className="settings-nav-chevron" aria-hidden="true">
          ›
        </span>
      </button>
    </section>
  );
}
