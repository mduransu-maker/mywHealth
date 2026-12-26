interface HeaderProps {
  counter: string | null;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onHide: () => void;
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
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h10" />
          </svg>
        </button>
      </div>
      <span className="drag-handle" data-tauri-drag-region aria-hidden="true" />
      <div className="header-meta" data-tauri-drag-region>
        {counter ? (
          <span className="exercise-counter" data-tauri-drag-region>
            {counter}
          </span>
        ) : (
          <span className="exercise-counter is-placeholder" data-tauri-drag-region>
            MicroFit
          </span>
        )}
        <button type="button" className="icon-button" onClick={onHide} aria-label="Fenster ausblenden">
          ×
        </button>
      </div>
    </header>
  );
}
