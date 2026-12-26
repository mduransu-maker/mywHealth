use chrono::{Duration as ChronoDuration, Local, TimeZone};
use serde::Serialize;
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SchedulerSnapshot {
    pub interval_ms: u64,
    pub next_break_at: Option<u64>,
    pub paused_until: Option<u64>,
    pub session_active: bool,
}

pub struct SchedulerState {
    pub interval_ms: u64,
    pub next_break_at: Option<u64>,
    pub paused_until: Option<u64>,
    pub session_active: bool,
}

impl Default for SchedulerState {
    fn default() -> Self {
        Self {
            interval_ms: 45 * 60 * 1000,
            next_break_at: None,
            paused_until: None,
            session_active: false,
        }
    }
}

impl SchedulerState {
    pub fn snapshot(&self) -> SchedulerSnapshot {
        SchedulerSnapshot {
            interval_ms: self.interval_ms,
            next_break_at: self.next_break_at,
            paused_until: self.paused_until,
            session_active: self.session_active,
        }
    }
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

pub fn end_of_local_day_ms() -> u64 {
    let now = Local::now();
    let tomorrow = now.date_naive() + ChronoDuration::days(1);
    let midnight = tomorrow
        .and_hms_opt(0, 0, 0)
        .expect("midnight is a valid local time");
    Local
        .from_local_datetime(&midnight)
        .single()
        .map(|dt| dt.timestamp_millis() as u64)
        .unwrap_or_else(|| now_ms() + 24 * 60 * 60 * 1000)
}

fn is_due(state: &SchedulerState, now: u64) -> bool {
    if state.session_active {
        return false;
    }
    if let Some(paused_until) = state.paused_until {
        if now < paused_until {
            return false;
        }
    }
    matches!(state.next_break_at, Some(target) if now >= target)
}

pub fn spawn_break_loop(app: AppHandle) {
    thread::spawn(move || loop {
        thread::sleep(Duration::from_millis(500));

        let mut should_emit = false;
        {
            let state = app.state::<Mutex<SchedulerState>>();
            let mut guard = match state.lock() {
                Ok(guard) => guard,
                Err(_) => continue,
            };
            let now = now_ms();

            if let Some(paused_until) = guard.paused_until {
                if now >= paused_until {
                    guard.paused_until = None;
                    if guard.next_break_at.is_none() {
                        guard.next_break_at = Some(now + guard.interval_ms);
                    }
                }
            }

            if is_due(&guard, now) {
                guard.next_break_at = Some(now + guard.interval_ms);
                should_emit = true;
            }
        }

        if should_emit {
            let _ = app.emit("break-due", ());
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }
    });
}

#[tauri::command]
pub fn scheduler_arm(
    interval_ms: u64,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = state.lock().map_err(|err| err.to_string())?;
    guard.interval_ms = interval_ms;
    guard.next_break_at = Some(now_ms() + interval_ms);
    Ok(guard.snapshot())
}

#[tauri::command]
pub fn scheduler_snooze(
    delay_ms: u64,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = state.lock().map_err(|err| err.to_string())?;
    guard.paused_until = None;
    guard.next_break_at = Some(now_ms() + delay_ms);
    Ok(guard.snapshot())
}

#[tauri::command]
pub fn scheduler_pause_today(
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = state.lock().map_err(|err| err.to_string())?;
    guard.paused_until = Some(end_of_local_day_ms());
    guard.next_break_at = None;
    Ok(guard.snapshot())
}

#[tauri::command]
pub fn scheduler_resume_today(
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = state.lock().map_err(|err| err.to_string())?;
    guard.paused_until = None;
    if guard.next_break_at.is_none() {
        guard.next_break_at = Some(now_ms() + guard.interval_ms);
    }
    Ok(guard.snapshot())
}

#[tauri::command]
pub fn scheduler_acknowledge(
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = state.lock().map_err(|err| err.to_string())?;
    let now = now_ms();
    if let Some(paused_until) = guard.paused_until {
        if now >= paused_until {
            guard.paused_until = None;
        }
    }
    if guard.paused_until.is_none() {
        guard.next_break_at = Some(now + guard.interval_ms);
    }
    Ok(guard.snapshot())
}

#[tauri::command]
pub fn scheduler_set_session_active(
    active: bool,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = state.lock().map_err(|err| err.to_string())?;
    guard.session_active = active;
    Ok(guard.snapshot())
}

#[tauri::command]
pub fn scheduler_status(
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let guard = state.lock().map_err(|err| err.to_string())?;
    Ok(guard.snapshot())
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}
