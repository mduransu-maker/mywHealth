import { useState } from "react";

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
  const [hint, setHint] = useState<string | null>(null);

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
    <div className="controls-wrap">
      <div className={`control-hint ${hint ? "is-visible" : ""}`} aria-hidden={!hint}>
        {hint ?? "Pause"}
      </div>
      <div className="controls" onMouseLeave={() => setHint(null)}>
        {status === "paused" ? (
          <button
            type="button"
            className="pill-button"
            onClick={onResume}
            onMouseEnter={() => setHint("Weiter")}
            onFocus={() => setHint("Weiter")}
            onBlur={() => setHint(null)}
            aria-label="Weiter"
          >
            <PlayIcon />
          </button>
        ) : (
          <button
            type="button"
            className="pill-button"
            onClick={onPause}
            onMouseEnter={() => setHint("Pause")}
            onFocus={() => setHint("Pause")}
            onBlur={() => setHint(null)}
            aria-label="Pause"
          >
            <PauseIcon />
          </button>
        )}
        <button
          type="button"
          className="pill-button snooze-button"
          onClick={onSnooze}
          onMouseEnter={() => setHint("+5 Min verschieben")}
          onFocus={() => setHint("+5 Min verschieben")}
          onBlur={() => setHint(null)}
          aria-label="+5 Min verschieben"
        >
          +5
        </button>
        <button
          type="button"
          className="pill-button"
          onClick={onSkip}
          onMouseEnter={() => setHint("Überspringen")}
          onFocus={() => setHint("Überspringen")}
          onBlur={() => setHint(null)}
          aria-label="Überspringen"
        >
          <SkipIcon />
        </button>
        <button
          type="button"
          className="pill-button"
          onClick={onStop}
          onMouseEnter={() => setHint("Beenden")}
          onFocus={() => setHint("Beenden")}
          onBlur={() => setHint(null)}
          aria-label="Beenden"
        >
          <StopIcon />
        </button>
      </div>
    </div>
  );
}
