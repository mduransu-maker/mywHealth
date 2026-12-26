interface ControlsProps {
  status: "idle" | "running" | "paused" | "completed" | "stopped";
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
  onSnooze: () => void;
  onStop: () => void;
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="7" y="6" width="3.2" height="12" rx="1" />
      <rect x="13.8" y="6" width="3.2" height="12" rx="1" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 7.2v9.6L17 12 9 7.2z" />
    </svg>
  );
}

function SkipIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 7.2v9.6L14.2 12 7 7.2z" />
      <rect x="15.4" y="7" width="2.2" height="10" rx="0.8" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="7.5" y="7.5" width="9" height="9" rx="1.6" />
    </svg>
  );
}

export function Controls({
  status,
  onStart,
  onPause,
  onResume,
  onSkip,
  onSnooze,
  onStop,
}: ControlsProps) {
  if (status === "idle" || status === "stopped") {
    return (
      <div className="controls idle-controls">
        <button type="button" className="btn btn-primary" onClick={onStart}>
          Pause starten
        </button>
      </div>
    );
  }

  if (status === "completed") {
    return null;
  }

  return (
    <div className="controls">
      {status === "paused" ? (
        <button type="button" className="pill-button" onClick={onResume} aria-label="Weiter">
          <PlayIcon />
        </button>
      ) : (
        <button type="button" className="pill-button" onClick={onPause} aria-label="Pause">
          <PauseIcon />
        </button>
      )}
      <button type="button" className="pill-button snooze-button" onClick={onSnooze} aria-label="5 Minuten später">
        +5
      </button>
      <button type="button" className="pill-button" onClick={onSkip} aria-label="Überspringen">
        <SkipIcon />
      </button>
      <button type="button" className="pill-button" onClick={onStop} aria-label="Beenden">
        <StopIcon />
      </button>
    </div>
  );
}
