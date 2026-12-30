import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  closeBalance,
  closeSettings,
  openBalanceFromIdle,
  openBalanceFromSettings,
  type BalanceOrigin,
} from "./app/balanceNav";
import {
  applyResolvedTheme,
  resolveAppearance,
  systemPrefersDark,
} from "./app/theme";
import {
  nextPausedToday,
  pauseSessionForSettings,
  sessionAfterStop,
  shouldHideWindowAfterSnooze,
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
import {
  DAILY_PROGRESS_STORAGE_KEY,
  emptyDailyProgress,
  localDateKey,
  movementBalance,
  normalizeDailyProgress,
  recordCompletedExercise,
  recordCompletedSession,
  type BodyRegion,
  type DailyProgress,
} from "./engine/dailyProgress";
import { everydayRoutine, GAZE_EXERCISE } from "./engine/everydayRoutines";
import { enabledExercisesForSettings } from "./engine/exercisePrefs";
import { generateModeRoutine } from "./engine/routineGenerator";
import {
  emptyWeeklyProgress,
  normalizeWeeklyProgress,
  recordWeeklySession,
  weekOverview,
  WEEKLY_PROGRESS_STORAGE_KEY,
  type WeeklyProgress,
} from "./engine/weeklyProgress";
import type { EverydayRoutineId } from "./data/types";
import { formatNextBreakLabel } from "./engine/scheduler";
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
import type { SchedulerStatus } from "./platform/types";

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
  const [dailyProgress, setDailyProgress] = useState<DailyProgress>(() => emptyDailyProgress());
  const [weeklyProgress, setWeeklyProgress] = useState<WeeklyProgress>(() => emptyWeeklyProgress());
  const [balanceOrigin, setBalanceOrigin] = useState<BalanceOrigin | null>(null);
  const [everydayOpen, setEverydayOpen] = useState(false);
  const [manualCallHold, setManualCallHold] = useState(false);
  const [schedulerStatus, setSchedulerStatus] = useState<SchedulerStatus>({
    intervalMs: DEFAULT_SETTINGS.desk.intervalMinutes * 60 * 1000,
    nextBreakAt: null,
    pausedUntil: null,
    sessionActive: false,
  });
  const [countdownPulseAt, setCountdownPulseAt] = useState(0);
  const sessionRef = useRef(session);
  const settingsRef = useRef(settings);
  const pausedTodayRef = useRef(pausedToday);
  const dailyRef = useRef(dailyProgress);
  const weeklyRef = useRef(weeklyProgress);
  const hideTimerRef = useRef<number | null>(null);
  const lastExerciseRef = useRef<string | null>(null);
  const skipAdvanceRef = useRef(false);
  const recordedIndexRef = useRef<number | null>(null);
  const completionRecordedRef = useRef(false);

  sessionRef.current = session;
  settingsRef.current = settings;
  pausedTodayRef.current = pausedToday;
  dailyRef.current = dailyProgress;
  weeklyRef.current = weeklyProgress;

  const enabledPreview = enabledExercisesForSettings(exercises, settings);
  const previewExercise =
    enabledPreview[0] ??
    exercises.find((exercise) => exercise.mode.includes("desk")) ??
    exercises[0];
  if (!previewExercise) {
    throw new Error("Übungsdatensatz ist leer.");
  }

  const persistDaily = useCallback(
    async (next: DailyProgress) => {
      setDailyProgress(next);
      dailyRef.current = next;
      await platform.persist(DAILY_PROGRESS_STORAGE_KEY, JSON.stringify(next));
    },
    [platform],
  );

  const persistWeekly = useCallback(
    async (next: WeeklyProgress) => {
      setWeeklyProgress(next);
      weeklyRef.current = next;
      await platform.persist(WEEKLY_PROGRESS_STORAGE_KEY, JSON.stringify(next));
    },
    [platform],
  );

  const refreshSchedulerStatus = useCallback(async () => {
    setSchedulerStatus(await platform.getSchedulerStatus());
  }, [platform]);

  const persistSettings = useCallback(
    async (next: AppSettings) => {
      const previousInterval = settingsRef.current.desk.intervalMinutes;
      setSettings(next);
      settingsRef.current = next;
      await platform.persist(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      await platform.configureReminders(next.reminders);
      if (next.desk.intervalMinutes !== previousInterval) {
        await platform.armBreakScheduler(next.desk.intervalMinutes * 60 * 1000);
        if (next.desk.intervalMinutes > 0) {
          setCountdownPulseAt(Date.now());
        }
      }
      await refreshSchedulerStatus();
    },
    [platform, refreshSchedulerStatus],
  );

  const startEveryday = useCallback(
    async (id: EverydayRoutineId) => {
      const currentSettings = settingsRef.current;
      const built = everydayRoutine(id, currentSettings.disabledExerciseIds);
      const next = startSession(built.routine, Date.now(), built.blockMs, "alltag");
      setSession(next);
      setSettingsOpen(false);
      setBalanceOrigin(null);
      setEverydayOpen(false);
      lastExerciseRef.current = built.routine[0]?.id ?? null;
      recordedIndexRef.current = null;
      skipAdvanceRef.current = false;
      completionRecordedRef.current = false;
      playChime(currentSettings.desk.sound);
      await platform.setSessionActive(true);
      await platform.showWindow();
      setHidden(false);
    },
    [platform],
  );

  const startBreak = useCallback(async () => {
    const currentSettings = settingsRef.current;
    const today = normalizeDailyProgress(dailyRef.current, localDateKey());
    const routine = [
      ...generateModeRoutine(
        exercises,
        { ...currentSettings, mode: "desk" },
        routineLength({ ...currentSettings, mode: "desk" }),
        undefined,
        today,
      ),
      GAZE_EXERCISE,
    ];
    const next = startSession(routine, Date.now(), blockDurationMs({ ...currentSettings, mode: "desk" }), "desk");
    setSession(next);
    setSettingsOpen(false);
    setBalanceOrigin(null);
    setEverydayOpen(false);
    lastExerciseRef.current = routine[0]?.id ?? null;
    recordedIndexRef.current = null;
    skipAdvanceRef.current = false;
    completionRecordedRef.current = false;
    playChime(currentSettings.desk.sound);
    await platform.setSessionActive(true);
    await platform.showWindow();
    setHidden(false);
  }, [platform]);

  const finishAndArm = useCallback(async () => {
    await platform.setSessionActive(false);
    await platform.acknowledgeBreak();
    await refreshSchedulerStatus();
  }, [platform, refreshSchedulerStatus]);

  const hideWidget = useCallback(async () => {
    const current = sessionRef.current;
    if (current.status === "running" || current.status === "paused") {
      setSession(sessionAfterStop(current));
      await platform.setSessionActive(false);
      await platform.acknowledgeBreak();
      await refreshSchedulerStatus();
    }
    await platform.hideWindow();
    setHidden(true);
  }, [platform, refreshSchedulerStatus]);

  const openSettings = useCallback(() => {
    setSession((current) => pauseSessionForSettings(current, Date.now()));
    setSettingsOpen(true);
    setBalanceOrigin(null);
  }, []);

  const toggleSettings = useCallback(() => {
    setSettingsOpen((open) => {
      if (!open) {
        setSession((current) => pauseSessionForSettings(current, Date.now()));
        setBalanceOrigin(null);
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
      await refreshSchedulerStatus();
    },
    [platform, refreshSchedulerStatus],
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
      const storedDaily = await platform.load(DAILY_PROGRESS_STORAGE_KEY);
      const loadedDaily = storedDaily
        ? normalizeDailyProgress(JSON.parse(storedDaily), localDateKey())
        : emptyDailyProgress();
      const storedWeekly = await platform.load(WEEKLY_PROGRESS_STORAGE_KEY);
      const loadedWeekly = storedWeekly
        ? normalizeWeeklyProgress(JSON.parse(storedWeekly), localDateKey())
        : emptyWeeklyProgress();
      if (!cancelled) {
        setSettings(loaded);
        setDailyProgress(loadedDaily);
        setWeeklyProgress(loadedWeekly);
      }
      setPausedToday(await platform.isPausedToday());
      setAutostartEnabled(await platform.isAutostartEnabled());
      await platform.ensureBreakScheduler(loaded.desk.intervalMinutes * 60 * 1000);
      await platform.configureReminders(loaded.reminders);
      if (!cancelled) {
        setSchedulerStatus(await platform.getSchedulerStatus());
      }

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
          if (effect.type === "toggle-call-hold") {
            setManualCallHold((held) => {
              const next = !held;
              void platform.setManualCallHold(next).then(() => refreshSchedulerStatus());
              return next;
            });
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
    let cancelled = false;
    const refresh = async () => {
      const status = await platform.getSchedulerStatus();
      if (!cancelled) {
        setSchedulerStatus(status);
        setPausedToday(status.pausedUntil !== null && Date.now() < status.pausedUntil);
      }
    };
    void refresh();
    const id = window.setInterval(() => {
      void refresh();
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [platform]);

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
    if (session.status !== "running" && session.status !== "paused" && session.status !== "completed") {
      return;
    }

    const previousIndex = recordedIndexRef.current;
    if (session.status === "completed") {
      const last = session.routine[session.routine.length - 1];
      if (last && !skipAdvanceRef.current && !completionRecordedRef.current) {
        void persistDaily(recordCompletedExercise(dailyRef.current, last));
      }
      recordedIndexRef.current = session.routine.length - 1;
      skipAdvanceRef.current = false;
      return;
    }

    if (previousIndex === null) {
      recordedIndexRef.current = session.index;
      return;
    }

    if (session.index > previousIndex) {
      if (!skipAdvanceRef.current) {
        const finished = session.routine[previousIndex];
        if (finished) {
          void persistDaily(recordCompletedExercise(dailyRef.current, finished));
        }
      }
      skipAdvanceRef.current = false;
      recordedIndexRef.current = session.index;
    }
  }, [persistDaily, session.index, session.routine, session.status]);

  useEffect(() => {
    if (session.status !== "completed") {
      return;
    }

    playChime(settingsRef.current.desk.sound);
    if (!completionRecordedRef.current) {
      completionRecordedRef.current = true;
      void persistDaily(recordCompletedSession(dailyRef.current));
      void persistWeekly(recordWeeklySession(weeklyRef.current));
    }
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
  }, [finishAndArm, persistDaily, persistWeekly, platform, session.status]);

  const handlePause = () => setSession((current) => pauseSession(current, Date.now()));
  const handleResume = () => setSession((current) => resumeSession(current, Date.now()));
  const handleSkip = () => {
    skipAdvanceRef.current = true;
    setSession((current) => skipExercise(current, Date.now()));
  };
  const handleStop = () => {
    setSession(sessionAfterStop(sessionRef.current));
    setSettingsOpen(false);
    setBalanceOrigin(null);
    void finishAndArm();
    if (shouldHideWindowAfterStop()) {
      void platform.hideWindow();
      setHidden(true);
    }
  };
  const handleSnooze = () => {
    setSession(sessionAfterStop(sessionRef.current));
    setSettingsOpen(false);
    setBalanceOrigin(null);
    void (async () => {
      try {
        await platform.setSessionActive(false);
        await platform.snoozeBreak(SNOOZE_MS);
        await refreshSchedulerStatus();
      } finally {
        if (shouldHideWindowAfterSnooze()) {
          await platform.hideWindow();
          setHidden(true);
        }
      }
    })();
  };
  const handleAutostartChange = (enabled: boolean) => {
    setAutostartEnabled(enabled);
    void platform.setAutostartEnabled(enabled).then(async () => {
      setAutostartEnabled(await platform.isAutostartEnabled());
    });
  };

  const todayProgress = normalizeDailyProgress(dailyProgress, localDateKey());
  const sampleWeek =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("sampleWeek") === "1";
  const balanceProgress = sampleWeek
    ? {
        date: localDateKey(),
        sessionsCompleted: 3,
        completedExerciseIds: [
          "standing-calf-raise",
          "supported-squat",
          "neck-side-stretch",
          "dynamic-chest-stretch",
          "seated-lower-back-stretch",
          "side-wrist-stretch",
        ],
        coveredAreas: ["Beine & Füße", "Nacken", "Schulter & Brust", "Rumpf", "Arme"] as BodyRegion[],
      }
    : todayProgress;
  const balance = movementBalance(
    balanceProgress,
    enabledExercisesForSettings(exercises, { ...settings, mode: "desk" }),
  );
  const week = weekOverview(
    sampleWeek
      ? {
          days: [
            { date: "2026-12-24", sessionsCompleted: 2 },
            { date: "2026-12-25", sessionsCompleted: 1 },
            { date: "2026-12-26", sessionsCompleted: 3 },
            { date: "2026-12-27", sessionsCompleted: 0 },
            { date: "2026-12-28", sessionsCompleted: 4 },
            { date: "2026-12-29", sessionsCompleted: 2 },
            { date: localDateKey(), sessionsCompleted: 3 },
          ],
        }
      : normalizeWeeklyProgress(weeklyProgress, localDateKey()),
  );
  const nextBreakLabel = formatNextBreakLabel(
    {
      intervalMs: schedulerStatus.intervalMs,
      nextBreakAt: schedulerStatus.nextBreakAt,
      pausedUntil: schedulerStatus.pausedUntil,
      activeHours: settings.reminders.activeHours,
      holdDuringCalls: settings.reminders.holdDuringCalls,
      microphoneActive: Boolean(schedulerStatus.callHeld) && !manualCallHold,
      manualCallHold,
      callHoldUntil: null,
      away: Boolean(schedulerStatus.away),
      micHoldStartedAt: Boolean(schedulerStatus.callHeld) && !manualCallHold ? now : null,
    },
    now,
  );
  const countdownPulse = countdownPulseAt > 0 && now - countdownPulseAt < 900;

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
        exercises={exercises}
        settings={settings}
        pausedToday={pausedToday}
        autostartEnabled={autostartEnabled}
        nextBreakLabel={nextBreakLabel}
        countdownPulse={countdownPulse}
        settingsOpen={settingsOpen}
        balanceOpen={balanceOrigin !== null}
        balance={balance}
        week={week}
        everydayOpen={everydayOpen}
        returnedRecently={Boolean(schedulerStatus.returnedRecently)}
        sampleWeek={sampleWeek}
        onOpenEveryday={() => {
          setEverydayOpen(true);
          setSettingsOpen(false);
          setBalanceOrigin(null);
        }}
        onCloseEveryday={() => setEverydayOpen(false)}
        onStartEveryday={(id) => void startEveryday(id)}
        onOpenBalanceFromIdle={() => {
          const next = openBalanceFromIdle();
          setSettingsOpen(next.settingsOpen);
          setBalanceOrigin(next.balanceOrigin);
        }}
        onOpenBalanceFromSettings={() => {
          const next = openBalanceFromSettings();
          setSettingsOpen(next.settingsOpen);
          setBalanceOrigin(next.balanceOrigin);
        }}
        onCloseBalance={() => {
          const next = closeBalance({ settingsOpen, balanceOrigin });
          setSettingsOpen(next.settingsOpen);
          setBalanceOrigin(next.balanceOrigin);
        }}
        onToggleSettings={() => {
          if (everydayOpen) {
            setEverydayOpen(false);
            return;
          }
          if (settingsOpen || balanceOrigin) {
            const next = closeSettings();
            setSettingsOpen(next.settingsOpen);
            setBalanceOrigin(next.balanceOrigin);
            return;
          }
          toggleSettings();
        }}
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
