import { useEffect, useRef, useState } from "react";
import { SilhouettePlayer } from "../animation/SilhouettePlayer";
import { settingsAreAccessible } from "../app/uiFlow";
import {
  COLLAPSE_DELAY_MS,
  WINDOW_SHRINK_DELAY_MS,
  applyWindowLayout,
  resolveWidgetLayout,
  windowResizePhase,
  type WidgetLayout,
} from "../app/widgetLayout";
import type { AppSettings } from "../data/settings";
import type { Exercise } from "../data/types";
import type { MovementBalance, OrbBalanceView } from "../engine/dailyProgress";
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
  exercises: readonly Exercise[];
  settings: AppSettings;
  pausedToday: boolean;
  autostartEnabled: boolean;
  settingsOpen: boolean;
  balance: MovementBalance;
  balanceView: OrbBalanceView;
  onToggleBalance: () => void;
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
  exercises,
  settings,
  pausedToday,
  autostartEnabled,
  settingsOpen,
  balance,
  balanceView,
  onToggleBalance,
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
  const [exerciseManagerOpen, setExerciseManagerOpen] = useState(false);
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
    windowSize: settings.windowSize,
    balanceOpen: balanceView === "balance" && (session.status === "idle" || session.status === "stopped"),
    exerciseManagerOpen: settingsOpen && exerciseManagerOpen,
  });
  const [chromeLayout, setChromeLayout] = useState<WidgetLayout>(layout);
  const windowSizeRef = useRef({ width: layout.width, height: layout.height });
  const resizeGenerationRef = useRef(0);
  const shrinkTimerRef = useRef<number | null>(null);
  const expandFrameRef = useRef<number | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!settingsOpen) {
      setExerciseManagerOpen(false);
    }
  }, [settingsOpen]);

  useEffect(() => {
    const clearPendingResize = () => {
      if (shrinkTimerRef.current !== null) {
        window.clearTimeout(shrinkTimerRef.current);
        shrinkTimerRef.current = null;
      }
      if (expandFrameRef.current !== null) {
        window.cancelAnimationFrame(expandFrameRef.current);
        expandFrameRef.current = null;
      }
    };

    clearPendingResize();
    const generation = ++resizeGenerationRef.current;

    if (!mountedRef.current) {
      mountedRef.current = true;
      setChromeLayout(layout);
      windowSizeRef.current = { width: layout.width, height: layout.height };
      void applyWindowLayout(platform, layout);
      return clearPendingResize;
    }

    const phase = windowResizePhase(
      windowSizeRef.current.height,
      layout.height,
      windowSizeRef.current.width,
      layout.width,
    );
    if (phase === "immediate") {
      void applyWindowLayout(platform, layout).then(() => {
        if (generation !== resizeGenerationRef.current) {
          return;
        }
        windowSizeRef.current = { width: layout.width, height: layout.height };
        expandFrameRef.current = window.requestAnimationFrame(() => {
          if (generation !== resizeGenerationRef.current) {
            return;
          }
          setChromeLayout(layout);
          expandFrameRef.current = null;
        });
      });
      return clearPendingResize;
    }

    setChromeLayout(layout);
    shrinkTimerRef.current = window.setTimeout(() => {
      shrinkTimerRef.current = null;
      void applyWindowLayout(platform, layout).then(() => {
        if (generation !== resizeGenerationRef.current) {
          return;
        }
        windowSizeRef.current = { width: layout.width, height: layout.height };
      });
    }, WINDOW_SHRINK_DELAY_MS);

    return clearPendingResize;
  }, [
    layout.chrome,
    layout.height,
    layout.name,
    layout.scale,
    layout.showSessionControls,
    layout.width,
    platform,
  ]);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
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
      className={`desk-widget ${showPlayer ? "is-running" : "is-idle"} is-${chromeLayout.chrome}`}
      data-layout={chromeLayout.name}
      data-chrome={chromeLayout.chrome}
      data-size={settings.windowSize}
      style={{
        ["--widget-height" as string]: `${chromeLayout.height}px`,
        ["--widget-width" as string]: `${chromeLayout.width}px`,
        ["--widget-scale" as string]: String(chromeLayout.scale),
      }}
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
          exercises={exercises}
          settings={settings}
          pausedToday={pausedToday}
          autostartEnabled={autostartEnabled}
          exerciseManagerOpen={exerciseManagerOpen}
          onExerciseManagerOpen={setExerciseManagerOpen}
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
        <IdleState
          settings={settings}
          pausedToday={pausedToday}
          balance={balance}
          balanceView={balanceView}
          onToggleBalance={onToggleBalance}
        />
      )}

      {settingsOpen ? null : (
        <div className={`controls-slot ${chromeLayout.showSessionControls ? "is-visible" : "is-collapsed"}`}>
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
