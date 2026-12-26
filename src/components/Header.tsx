interface HeaderProps {
  counter: string | null;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onHide: () => void;
}

function SliderIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
      <circle cx="9" cy="7" r="1.7" />
      <circle cx="15" cy="12" r="1.7" />
      <circle cx="11" cy="17" r="1.7" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 7l10 10M17 7L7 17" />
    </svg>
  );
}

export function Header({ counter, settingsOpen, onToggleSettings, onHide }: HeaderProps) {
  return (
    <header className="widget-header" data-tauri-drag-region>
      <div className="header-leading">
        <button
          type="button"
          className={`icon-button ${settingsOpen ? "is-active" : ""}`}
          onClick={onToggleSettings}
          aria-label="Einstellungen"
          aria-pressed={settingsOpen}
        >
          <SliderIcon />
        </button>
      </div>
      <span className="drag-handle" data-tauri-drag-region aria-hidden="true" />
      <div className="header-meta" data-tauri-drag-region>
        {counter ? (
          <span className="exercise-counter" data-tauri-drag-region>
            {counter}
          </span>
        ) : (
          <span
            className={`exercise-counter ${settingsOpen ? "" : "is-placeholder"}`}
            data-tauri-drag-region
          >
            {settingsOpen ? "Einstellungen" : "MicroFit"}
          </span>
        )}
        <button type="button" className="icon-button" onClick={onHide} aria-label="Fenster ausblenden">
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}
