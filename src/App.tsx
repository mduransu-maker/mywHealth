import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyResolvedTheme,
  resolveAppearance,
  systemPrefersDark,
} from "./app/theme";
import {
  nextPausedToday,
  pauseSessionForSettings,
  sessionAfterStop,
  shouldHideWindowAfterStop,
  trayActionEffect,
} from "./app/uiFlow";
import { playChime, unlockAudio } from "./audio/chime";
import { DeskWidget } from "./components/DeskWidget";
import { exercises } from "./data/exercises";
import {
  blockDurationMs,
  DEFAULT_SETTINGS,
  normalizeSettings,
  routineLength,
  SETTINGS_STORAGE_KEY,
  type AppSettings,
} from "./data/settings";
import { generateModeRoutine } from "./engine/routineGenerator";
import {
  createIdleSession,
  pauseSession,
  resumeSession,
  skipExercise,
  startSession,
  syncSession,
  type SessionState,
} from "./engine/sessionEngine";
import { useNow } from "./hooks/useNow";
import { createPlatform, isTauriRuntime } from "./platform";
import { bindTauriWindowPersistence } from "./platform/tauri";

const COMPLETION_HIDE_MS = 2400;
const SNOOZE_MS = 5 * 60 * 1000;

export default function App() {
  const platform = useMemo(() => createPlatform(), []);
  const now = useNow();
  const [session, setSession] = useState<SessionState>(() => createIdleSession());
  const [hidden, setHidden] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pausedToday, setPausedToday] = useState(false);
  const [autostartEnabled, setAutostartEnabled] = useState(false);
  const sessionRef = useRef(session);
  const settingsRef = useRef(settings);
  const pausedTodayRef = useRef(pausedToday);
  const hideTimerRef = useRef<number | null>(null);
  const lastExerciseRef = useRef<string | null>(null);

  sessionRef.current = session;
  settingsRef.current = settings;
  pausedTodayRef.current = pausedToday;

  const previewExercise =
    exercises.find((exercise) => exercise.mode.includes(settings.mode)) ?? exercises[0];
  if (!previewExercise) {
    throw new Error("Übungsdatensatz ist leer.");
  }

  const persistSettings = useCallback(
    async (next: AppSettings) => {
      setSettings(next);
      await platform.persist(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      await platform.armBreakScheduler(next.desk.intervalMinutes * 60 * 1000);
    },
    [platform],
  );

  const startBreak = useCallback(async () => {
    const currentSettings = settingsRef.current;
    const routine = generateModeRoutine(exercises, currentSettings, routineLength(currentSettings));
    const next = startSession(routine, Date.now(), blockDurationMs(currentSettings), currentSettings.mode);
    setSession(next);
    setSettingsOpen(false);
    lastExerciseRef.current = routine[0]?.id ?? null;
    playChime(currentSettings.desk.sound);
    await platform.setSessionActive(true);
    await platform.showWindow();
    setHidden(false);
  }, [platform]);

  const finishAndArm = useCallback(async () => {
    await platform.setSessionActive(false);
    await platform.acknowledgeBreak();
  }, [platform]);

  const hideWidget = useCallback(async () => {
    const current = sessionRef.current;
    if (current.status === "running") {
      setSession(pauseSession(current, Date.now()));
    }
    await platform.hideWindow();
    setHidden(true);
  }, [platform]);

  const openSettings = useCallback(() => {
    setSession((current) => pauseSessionForSettings(current, Date.now()));
    setSettingsOpen(true);
  }, []);

  const toggleSettings = useCallback(() => {
    setSettingsOpen((open) => {
      if (!open) {
        setSession((current) => pauseSessionForSettings(current, Date.now()));
        return true;
      }
      return false;
    });
  }, []);

  const applyPausedToday = useCallback(
    async (paused: boolean) => {
      if (paused) {
        await platform.pauseBreaksToday();
      } else {
        await platform.resumeBreaksToday();
      }
      setPausedToday(paused);
    },
    [platform],
  );

  useEffect(() => {
    const apply = () => {
      applyResolvedTheme(resolveAppearance(settings.appearance, systemPrefersDark()));
    };
    apply();
    if (settings.appearance !== "system") {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [settings.appearance]);

  useEffect(() => {
    const unlock = () => {
      void unlockAudio();
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const unlisteners: Array<() => void> = [];

    const setup = async () => {
      const stored = await platform.load(SETTINGS_STORAGE_KEY);
      const loaded = stored ? normalizeSettings(JSON.parse(stored)) : DEFAULT_SETTINGS;
      if (!cancelled) {
        setSettings(loaded);
      }
      setPausedToday(await platform.isPausedToday());
      setAutostartEnabled(await platform.isAutostartEnabled());
      await platform.armBreakScheduler(loaded.desk.intervalMinutes * 60 * 1000);

      if (isTauriRuntime()) {
        unlisteners.push(await bindTauriWindowPersistence(platform));
      }

      unlisteners.push(
        await platform.onBreakDue(() => {
          if (sessionRef.current.status === "idle" || sessionRef.current.status === "stopped") {
            void startBreak();
          }
        }),
      );

      unlisteners.push(
        await platform.onTrayAction((action) => {
          const effect = trayActionEffect(action);
          if (effect.type === "start-break") {
            const status = sessionRef.current.status;
            if (status === "paused") {
              setSession(resumeSession(sessionRef.current, Date.now()));
              void platform.showWindow();
              setHidden(false);
              setSettingsOpen(false);
              return;
            }
            void startBreak();
            return;
          }
          if (effect.type === "toggle-pause-today") {
            void applyPausedToday(nextPausedToday(pausedTodayRef.current));
            void platform.showWindow();
            setHidden(false);
            return;
          }
          if (effect.type === "show") {
            void platform.showWindow();
            setHidden(false);
            return;
          }
          if (effect.type === "open-settings") {
            void platform.showWindow();
            setHidden(false);
            openSettings();
            return;
          }
          if (effect.type === "quit") {
            void platform.quitApp();
          }
        }),
      );

      unlisteners.push(
        await platform.onWindowHidden((value) => {
          if (!cancelled) {
            setHidden(value);
          }
        }),
      );
    };

    void setup();

    return () => {
      cancelled = true;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, [applyPausedToday, openSettings, platform, startBreak]);

  useEffect(() => {
    setSession((current) => syncSession(current, now));
  }, [now]);

  useEffect(() => {
    if (session.status !== "running") {
      return;
    }
    const exercise = session.routine[session.index];
    if (!exercise || exercise.id === lastExerciseRef.current) {
      return;
    }
    lastExerciseRef.current = exercise.id;
    playChime(settings.desk.sound);
  }, [session.index, session.routine, session.status, settings.desk.sound]);

  useEffect(() => {
    if (session.status !== "completed") {
      return;
    }

    playChime(settingsRef.current.desk.sound);
    void finishAndArm();
    hideTimerRef.current = window.setTimeout(() => {
      void platform.hideWindow();
      setHidden(true);
      setSession(createIdleSession());
    }, COMPLETION_HIDE_MS);

    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [finishAndArm, platform, session.status]);

  const handlePause = () => setSession((current) => pauseSession(current, Date.now()));
  const handleResume = () => setSession((current) => resumeSession(current, Date.now()));
  const handleSkip = () => setSession((current) => skipExercise(current, Date.now()));
  const handleStop = () => {
    setSession(sessionAfterStop(sessionRef.current));
    setSettingsOpen(false);
    void finishAndArm();
    if (shouldHideWindowAfterStop()) {
      void platform.hideWindow();
      setHidden(true);
    }
  };
  const handleSnooze = () => {
    setSession(sessionAfterStop(sessionRef.current));
    void platform.setSessionActive(false);
    void platform.snoozeBreak(SNOOZE_MS);
    setSettingsOpen(false);
  };
  const handleAutostartChange = (enabled: boolean) => {
    setAutostartEnabled(enabled);
    void platform.setAutostartEnabled(enabled).then(async () => {
      setAutostartEnabled(await platform.isAutostartEnabled());
    });
  };

  if (hidden && platform.kind === "browser") {
    return (
      <main className="app-shell browser">
        <section className="hidden-shell">
          <h1>MicroFit</h1>
          <div className="controls idle-controls">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void platform.showWindow();
                setHidden(false);
              }}
            >
              Einblenden
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className={platform.kind === "browser" ? "app-shell browser" : "app-shell"}>
      <DeskWidget
        platform={platform}
        session={session}
        now={now}
        previewExercise={previewExercise}
        settings={settings}
        pausedToday={pausedToday}
        autostartEnabled={autostartEnabled}
        settingsOpen={settingsOpen}
        onToggleSettings={toggleSettings}
        onSettingsChange={(next) => void persistSettings(next)}
        onPauseToday={(paused) => void applyPausedToday(paused)}
        onAutostartChange={handleAutostartChange}
        onStart={() => void startBreak()}
        onPause={handlePause}
        onResume={handleResume}
        onSkip={handleSkip}
        onSnooze={handleSnooze}
        onStop={handleStop}
        onHide={() => void hideWidget()}
      />
    </main>
  );
}
