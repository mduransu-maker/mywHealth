import { SilhouettePlayer } from "../animation/SilhouettePlayer";
import type { AppSettings } from "../data/settings";
import type { Exercise } from "../data/types";
import type { SessionState } from "../engine/sessionEngine";
import {
  currentExercise,
  getExerciseRemainingMs,
  getSessionProgress,
} from "../engine/sessionEngine";
import { Completion } from "./Completion";
import { Controls } from "./Controls";
import { CountdownRing } from "./CountdownRing";
import { Header } from "./Header";
import { IdleState } from "./IdleState";
import { SettingsSheet } from "./SettingsSheet";

interface DeskWidgetProps {
  session: SessionState;
  now: number;
  previewExercise: Exercise;
  settings: AppSettings;
  pausedToday: boolean;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onSettingsChange: (settings: AppSettings) => void;
  onPauseToday: (paused: boolean) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
  onSnooze: () => void;
  onStop: () => void;
  onHide: () => void;
}

export function DeskWidget({
  session,
  now,
  previewExercise,
  settings,
  pausedToday,
  settingsOpen,
  onToggleSettings,
  onSettingsChange,
  onPauseToday,
  onStart,
  onPause,
  onResume,
  onSkip,
  onSnooze,
  onStop,
  onHide,
}: DeskWidgetProps) {
  const showPlayer = session.status === "running" || session.status === "paused";
  const exercise = currentExercise(session) ?? previewExercise;
  const playing = session.status === "running";
  const counter = showPlayer ? `${session.index + 1} / ${session.routine.length}` : null;

  return (
    <article className={`desk-widget ${showPlayer ? "is-running" : "is-idle"}`}>
      <Header
        counter={counter}
        settingsOpen={settingsOpen}
        onToggleSettings={onToggleSettings}
        onHide={onHide}
      />

      {settingsOpen && !showPlayer ? (
        <SettingsSheet
          settings={settings}
          pausedToday={pausedToday}
          onChange={onSettingsChange}
          onPauseToday={onPauseToday}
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

      <Controls
        status={session.status}
        onStart={onStart}
        onPause={onPause}
        onResume={onResume}
        onSkip={onSkip}
        onSnooze={onSnooze}
        onStop={onStop}
      />

      <div className="session-progress" aria-hidden={!showPlayer}>
        <div
          className="session-progress-fill"
          style={{ width: `${getSessionProgress(session, now) * 100}%` }}
        />
      </div>
    </article>
  );
}
