import { useEffect, useRef, useState } from "react";
import { SilhouettePlayer } from "../animation/SilhouettePlayer";
import { settingsAreAccessible } from "../app/uiFlow";
import {
  COLLAPSE_DELAY_MS,
  applyWindowLayout,
  resolveWidgetLayout,
} from "../app/widgetLayout";
import type { AppSettings } from "../data/settings";
import type { Exercise } from "../data/types";
import type { SessionState } from "../engine/sessionEngine";
import {
  currentExercise,
  getExerciseRemainingMs,
  getSessionProgress,
} from "../engine/sessionEngine";
import type { PlatformAdapter } from "../platform/types";
import { Completion } from "./Completion";
import { Controls } from "./Controls";
import { CountdownRing } from "./CountdownRing";
import { Header } from "./Header";
import { IdleState } from "./IdleState";
import { SettingsSheet } from "./SettingsSheet";

interface DeskWidgetProps {
  platform: PlatformAdapter;
  session: SessionState;
  now: number;
  previewExercise: Exercise;
  settings: AppSettings;
  pausedToday: boolean;
  autostartEnabled: boolean;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onSettingsChange: (settings: AppSettings) => void;
  onPauseToday: (paused: boolean) => void;
  onAutostartChange: (enabled: boolean) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
  onSnooze: () => void;
  onStop: () => void;
  onHide: () => void;
}

export function DeskWidget({
  platform,
  session,
  now,
  previewExercise,
  settings,
  pausedToday,
  autostartEnabled,
  settingsOpen,
  onToggleSettings,
  onSettingsChange,
  onPauseToday,
  onAutostartChange,
  onStart,
  onPause,
  onResume,
  onSkip,
  onSnooze,
  onStop,
  onHide,
}: DeskWidgetProps) {
  const [hovered, setHovered] = useState(false);
  const collapseTimerRef = useRef<number | null>(null);
  const showPlayer = session.status === "running" || session.status === "paused";
  const exercise = currentExercise(session) ?? previewExercise;
  const playing = session.status === "running";
  const counter = showPlayer && !settingsOpen ? `${session.index + 1} / ${session.routine.length}` : null;
  const canOpenSettings = settingsAreAccessible(session.status);
  const layout = resolveWidgetLayout({
    status: session.status,
    settingsOpen,
    hovered,
    mode: settings.mode,
  });

  useEffect(() => {
    void applyWindowLayout(platform, layout);
  }, [layout.height, layout.width, platform]);

  useEffect(() => {
    return () => {
      if (collapseTimerRef.current !== null) {
        window.clearTimeout(collapseTimerRef.current);
      }
    };
  }, []);

  const clearCollapseTimer = () => {
    if (collapseTimerRef.current !== null) {
      window.clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    clearCollapseTimer();
    setHovered(true);
  };

  const handleMouseLeave = () => {
    clearCollapseTimer();
    collapseTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      collapseTimerRef.current = null;
    }, COLLAPSE_DELAY_MS);
  };

  return (
    <article
      className={`desk-widget ${showPlayer ? "is-running" : "is-idle"} is-${layout.chrome}`}
      data-layout={layout.name}
      data-chrome={layout.chrome}
      style={{ ["--widget-height" as string]: `${layout.height}px` }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Header
        counter={counter}
        settingsOpen={settingsOpen}
        onToggleSettings={canOpenSettings ? onToggleSettings : () => undefined}
        onHide={onHide}
      />

      {settingsOpen && canOpenSettings ? (
        <SettingsSheet
          settings={settings}
          pausedToday={pausedToday}
          autostartEnabled={autostartEnabled}
          onChange={onSettingsChange}
          onPauseToday={onPauseToday}
          onAutostartChange={onAutostartChange}
        />
      ) : session.status === "completed" ? (
        <Completion />
      ) : showPlayer ? (
        <div className="exercise-stage" key={exercise.id}>
          <CountdownRing
            remainingMs={getExerciseRemainingMs(session, now)}
            durationMs={session.exerciseDurationMs}
          >
            <SilhouettePlayer
              animation={exercise.animation}
              playing={playing}
              label={exercise.nameDe}
            />
          </CountdownRing>
          <div className="exercise-copy">
            <h1>{exercise.nameDe}</h1>
            <p>{exercise.cue}</p>
          </div>
        </div>
      ) : (
        <IdleState settings={settings} pausedToday={pausedToday} />
      )}

      {settingsOpen ? null : (
        <div className={`controls-slot ${layout.showSessionControls ? "is-visible" : "is-collapsed"}`}>
          <Controls
            status={session.status}
            onStart={onStart}
            onPause={onPause}
            onResume={onResume}
            onSkip={onSkip}
            onSnooze={onSnooze}
            onStop={onStop}
          />
        </div>
      )}

      <div className="session-progress" aria-hidden={!showPlayer || settingsOpen}>
        <div
          className="session-progress-fill"
          style={{ width: `${getSessionProgress(session, now) * 100}%` }}
        />
      </div>
    </article>
  );
}
