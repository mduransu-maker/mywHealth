interface HeaderProps {
  counter: string | null;
  settingsOpen: boolean;
  balanceOpen: boolean;
  managerOpen: boolean;
  everydayOpen: boolean;
  onToggleSettings: () => void;
  onBack: () => void;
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

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

export function Header({
  counter,
  settingsOpen,
  balanceOpen,
  managerOpen,
  everydayOpen,
  onToggleSettings,
  onBack,
  onHide,
}: HeaderProps) {
  if (everydayOpen) {
    return (
      <header className="widget-header is-panel" data-tauri-drag-region>
        <div className="header-leading">
          <button type="button" className="icon-button" onClick={onBack} aria-label="Zurück">
            <BackIcon />
          </button>
          <span className="header-title" data-tauri-drag-region>
            Alltag
          </span>
        </div>
        <button type="button" className="icon-button" onClick={onHide} aria-label="Fenster ausblenden">
          <CloseIcon />
        </button>
      </header>
    );
  }

  if (balanceOpen) {
    return (
      <header className="widget-header is-panel" data-tauri-drag-region>
        <div className="header-leading">
          <button type="button" className="icon-button" onClick={onBack} aria-label="Zurück">
            <BackIcon />
          </button>
          <span className="header-title" data-tauri-drag-region>
            Diese Woche
          </span>
        </div>
        <button type="button" className="icon-button" onClick={onHide} aria-label="Fenster ausblenden">
          <CloseIcon />
        </button>
      </header>
    );
  }

  if (settingsOpen) {
    return (
      <header className="widget-header is-panel" data-tauri-drag-region>
        <div className="header-leading">
          {managerOpen ? (
            <button type="button" className="icon-button" onClick={onBack} aria-label="Zurück">
              <BackIcon />
            </button>
          ) : (
            <button
              type="button"
              className="icon-button is-active"
              onClick={onToggleSettings}
              aria-label="Einstellungen"
              aria-pressed="true"
            >
              <SliderIcon />
            </button>
          )}
          <span className="header-title" data-tauri-drag-region>
            {managerOpen ? "Übungen verwalten" : "Einstellungen"}
          </span>
        </div>
        <button type="button" className="icon-button" onClick={onHide} aria-label="Fenster ausblenden">
          <CloseIcon />
        </button>
      </header>
    );
  }

  return (
    <header className="widget-header" data-tauri-drag-region>
      <div className="header-leading">
        <button
          type="button"
          className="icon-button"
          onClick={onToggleSettings}
          aria-label="Einstellungen"
          aria-pressed="false"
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
          <span className="exercise-counter is-placeholder" data-tauri-drag-region>
            MicroFit
          </span>
        )}
        <button type="button" className="icon-button" onClick={onHide} aria-label="Fenster ausblenden">
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}
