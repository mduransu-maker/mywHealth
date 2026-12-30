import { useState } from "react";

interface ControlsProps {
  status: "idle" | "running" | "paused" | "completed" | "stopped";
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
  onSnooze: () => void;
  onStop: () => void;
  onOpenEveryday?: () => void;
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6.6" y="5.4" width="3.6" height="13.2" rx="1.8" />
      <rect x="13.8" y="5.4" width="3.6" height="13.2" rx="1.8" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.4 6.35c0-.78.86-1.25 1.52-.83l8.05 5.15c.62.4.62 1.3 0 1.7l-8.05 5.15c-.66.42-1.52-.05-1.52-.83V6.35z" />
    </svg>
  );
}

function SkipIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.5 6.45c0-.74.82-1.18 1.44-.78l7.05 4.55c.58.37.58 1.22 0 1.59l-7.05 4.55c-.62.4-1.44-.04-1.44-.78V6.45z" />
      <rect x="16.15" y="6.2" width="2.5" height="11.6" rx="1.25" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="7" y="7" width="10" height="10" rx="2.5" />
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
  onOpenEveryday,
}: ControlsProps) {
  const [hint, setHint] = useState<string | null>(null);

  if (status === "idle" || status === "stopped") {
    return (
      <div className="controls idle-controls">
        <button type="button" className="btn btn-primary" onClick={onStart}>
          Pause starten
        </button>
        {onOpenEveryday ? (
          <button type="button" className="btn btn-quiet" onClick={onOpenEveryday}>
            Alltag
          </button>
        ) : null}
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
