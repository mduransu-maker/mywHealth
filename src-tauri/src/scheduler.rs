use chrono::{Duration as ChronoDuration, Local, TimeZone, Timelike};
use serde::Serialize;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::menu::MenuItem;
use tauri::{AppHandle, Emitter, Manager, Wry};

use crate::presence::{display_held_awake, idle_ms, microphone_active};

pub const DEFAULT_INTERVAL_MS: u64 = 45 * 60 * 1000;
const AWAY_RESET_MS: u64 = 5 * 60 * 1000;
const CALL_GRACE_MS: u64 = 60 * 1000;
const AUTO_CALL_HOLD_MAX_MS: u64 = 20 * 60 * 1000;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SchedulerSnapshot {
    pub interval_ms: u64,
    pub next_break_at: Option<u64>,
    pub paused_until: Option<u64>,
    pub session_active: bool,
    pub away: bool,
    pub call_held: bool,
    pub manual_call_hold: bool,
    pub returned_recently: bool,
}

pub struct SchedulerState {
    pub interval_ms: u64,
    pub next_break_at: Option<u64>,
    pub paused_until: Option<u64>,
    pub session_active: bool,
    pub reset_after_away: bool,
    pub hold_during_calls: bool,
    pub active_start_hour: Option<u32>,
    pub active_end_hour: Option<u32>,
    pub away: bool,
    pub microphone_active: bool,
    pub display_held_awake: bool,
    pub manual_call_hold: bool,
    pub call_hold_until: Option<u64>,
    pub mic_hold_started_at: Option<u64>,
    pub returned_at: Option<u64>,
}

pub struct TrayStatusItem(pub MenuItem<Wry>);

impl Default for SchedulerState {
    fn default() -> Self {
        Self {
            interval_ms: DEFAULT_INTERVAL_MS,
            next_break_at: None,
            paused_until: None,
            session_active: false,
            reset_after_away: true,
            hold_during_calls: true,
            active_start_hour: None,
            active_end_hour: None,
            away: false,
            microphone_active: false,
            display_held_awake: false,
            manual_call_hold: false,
            call_hold_until: None,
            mic_hold_started_at: None,
            returned_at: None,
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
            away: self.away,
            call_held: call_held(self, now_ms()),
            manual_call_hold: self.manual_call_hold,
            returned_recently: matches!(self.returned_at, Some(at) if now_ms().saturating_sub(at) < 8 * 60 * 1000),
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
    match tomorrow.and_hms_opt(0, 0, 0) {
        Some(midnight) => Local
            .from_local_datetime(&midnight)
            .single()
            .map(|dt| dt.timestamp_millis() as u64)
            .unwrap_or_else(|| now_ms() + 24 * 60 * 60 * 1000),
        None => now_ms() + 24 * 60 * 60 * 1000,
    }
}

fn lock_state(state: &Mutex<SchedulerState>) -> std::sync::MutexGuard<'_, SchedulerState> {
    state.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn is_paused(state: &SchedulerState, now: u64) -> bool {
    matches!(state.paused_until, Some(paused_until) if now < paused_until)
}

fn reminders_enabled(state: &SchedulerState) -> bool {
    state.interval_ms > 0
}

fn within_active_hours(state: &SchedulerState) -> bool {
    match (state.active_start_hour, state.active_end_hour) {
        (Some(start), Some(end)) => {
            let hour = Local::now().hour();
            hour >= start && hour < end
        }
        _ => true,
    }
}

fn next_active_start_ms(state: &SchedulerState) -> Option<u64> {
    let start = state.active_start_hour?;
    let now = Local::now();
    let today = now.date_naive().and_hms_opt(start, 0, 0)?;
    let today_ms = Local.from_local_datetime(&today).single()?.timestamp_millis() as u64;
    if now_ms() < today_ms {
        return Some(today_ms);
    }
    let tomorrow = (now.date_naive() + ChronoDuration::days(1)).and_hms_opt(start, 0, 0)?;
    Local
        .from_local_datetime(&tomorrow)
        .single()
        .map(|dt| dt.timestamp_millis() as u64)
}

fn auto_mic_hold(state: &SchedulerState, now: u64) -> bool {
    if !state.hold_during_calls || !state.microphone_active {
        return false;
    }
    match state.mic_hold_started_at {
        Some(started) => now.saturating_sub(started) < AUTO_CALL_HOLD_MAX_MS,
        None => true,
    }
}

fn call_held(state: &SchedulerState, now: u64) -> bool {
    if state.manual_call_hold || auto_mic_hold(state, now) {
        return true;
    }
    matches!(state.call_hold_until, Some(until) if now < until)
}

fn is_due(state: &SchedulerState, now: u64) -> bool {
    if !reminders_enabled(state)
        || state.session_active
        || is_paused(state, now)
        || state.away
        || call_held(state, now)
        || !within_active_hours(state)
    {
        return false;
    }
    matches!(state.next_break_at, Some(target) if now >= target)
}

pub fn format_next_break_label(state: &SchedulerState, now: u64) -> String {
    if !reminders_enabled(state) {
        return "Erinnerungen aus".to_string();
    }
    if is_paused(state, now) {
        return "Heute pausiert".to_string();
    }
    if state.away {
        return "Abwesend · Timer ruht".to_string();
    }
    if call_held(state, now) {
        return "Gespräch · Pause wartet".to_string();
    }
    if !within_active_hours(state) {
        return "Außerhalb der aktiven Stunden".to_string();
    }
    match state.next_break_at {
        Some(target) if target > now => {
            let remaining = target - now;
            if remaining < 60_000 {
                "Nächste Pause in < 1 Min".to_string()
            } else {
                let minutes = remaining.div_ceil(60_000);
                format!("Nächste Pause in {minutes} Min")
            }
        }
        Some(_) => "Nächste Pause in < 1 Min".to_string(),
        None => "Nächste Pause geplant".to_string(),
    }
}

fn disarm(state: &mut SchedulerState) {
    state.interval_ms = 0;
    state.next_break_at = None;
}

fn arm_from_now(state: &mut SchedulerState, now: u64) {
    if !reminders_enabled(state) || is_paused(state, now) {
        state.next_break_at = None;
        return;
    }
    if !within_active_hours(state) {
        state.next_break_at = next_active_start_ms(state);
        return;
    }
    state.next_break_at = Some(now + state.interval_ms);
}

fn arm_if_needed(state: &mut SchedulerState, now: u64) {
    if !reminders_enabled(state) {
        state.next_break_at = None;
        return;
    }
    if is_paused(state, now) {
        return;
    }
    if let Some(paused_until) = state.paused_until {
        if now >= paused_until {
            state.paused_until = None;
        }
    }
    if !within_active_hours(state) {
        state.next_break_at = next_active_start_ms(state);
        return;
    }
    if state.next_break_at.is_none() {
        state.next_break_at = Some(now + state.interval_ms);
    }
}

fn apply_presence(state: &mut SchedulerState, now: u64) {
    let idle = idle_ms();
    let mic = microphone_active();
    let display_awake = display_held_awake();
    let was_held = call_held(state, now);
    if mic && state.mic_hold_started_at.is_none() {
        state.mic_hold_started_at = Some(now);
    }
    if !mic {
        state.mic_hold_started_at = None;
    }
    state.microphone_active = mic;
    state.display_held_awake = display_awake;
    let now_held = state.manual_call_hold || auto_mic_hold(state, now);

    if state.reset_after_away && idle >= AWAY_RESET_MS && !display_awake {
        state.away = true;
    } else if state.away && (idle < 2_000 || display_awake) {
        state.away = false;
        state.returned_at = Some(now);
        arm_from_now(state, now);
    } else if !state.reset_after_away {
        state.away = false;
    }

    if was_held && !now_held {
        state.call_hold_until = Some(now + CALL_GRACE_MS);
    }
    if now_held {
        state.call_hold_until = None;
    }
    if let Some(until) = state.call_hold_until {
        if now >= until {
            state.call_hold_until = None;
        }
    }
}

fn apply_snooze(state: &mut SchedulerState, now: u64, delay_ms: u64) {
    state.paused_until = None;
    state.session_active = false;
    state.next_break_at = Some(now + delay_ms);
}

fn apply_interval(state: &mut SchedulerState, interval_ms: u64, now: u64, reset: bool) {
    if interval_ms == 0 {
        disarm(state);
        return;
    }
    let interval_changed = state.interval_ms != interval_ms;
    state.interval_ms = interval_ms;
    if is_paused(state, now) {
        return;
    }
    if reset || interval_changed || state.next_break_at.is_none() {
        arm_from_now(state, now);
    }
}

pub fn arm_scheduler_on_launch(app: &AppHandle) {
    let state = app.state::<Mutex<SchedulerState>>();
    let mut guard = lock_state(&state);
    arm_if_needed(&mut guard, now_ms());
    drop(guard);
    update_tray_status(app);
}

pub fn update_tray_status(app: &AppHandle) {
    let label = {
        let state = app.state::<Mutex<SchedulerState>>();
        let guard = lock_state(&state);
        format_next_break_label(&guard, now_ms())
    };
    if let Some(item) = app.try_state::<TrayStatusItem>() {
        let _ = item.0.set_text(label);
    }
}

fn present_due_break(app: &AppHandle) {
    let handle = app.clone();
    if app
        .run_on_main_thread(move || {
            crate::present_overlay_window(&handle);
        })
        .is_err()
    {
        crate::present_overlay_window(app);
    }
}

pub fn spawn_break_loop(app: AppHandle) {
    thread::spawn(move || loop {
        thread::sleep(Duration::from_millis(500));

        let tick = catch_unwind(AssertUnwindSafe(|| {
            let mut should_emit = false;
            {
                let state = app.state::<Mutex<SchedulerState>>();
                let mut guard = lock_state(&state);
                let now = now_ms();
                apply_presence(&mut guard, now);
                arm_if_needed(&mut guard, now);

                if is_due(&guard, now) {
                    guard.next_break_at = Some(now + guard.interval_ms);
                    should_emit = true;
                }
            }

            update_tray_status(&app);

            if should_emit {
                let _ = app.emit("break-due", ());
                present_due_break(&app);
            }
        }));

        if tick.is_err() {
            eprintln!("MicroFit scheduler tick panicked and was recovered");
        }
    });
}

#[tauri::command]
pub fn scheduler_arm(
    interval_ms: u64,
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    apply_interval(&mut guard, interval_ms, now_ms(), true);
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_ensure_armed(
    interval_ms: u64,
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    apply_interval(&mut guard, interval_ms, now_ms(), false);
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_configure(
    reset_after_away: bool,
    hold_during_calls: bool,
    active_hours: String,
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    guard.reset_after_away = reset_after_away;
    guard.hold_during_calls = hold_during_calls;
    match active_hours.as_str() {
        "8-18" => {
            guard.active_start_hour = Some(8);
            guard.active_end_hour = Some(18);
        }
        "9-18" => {
            guard.active_start_hour = Some(9);
            guard.active_end_hour = Some(18);
        }
        "10-19" => {
            guard.active_start_hour = Some(10);
            guard.active_end_hour = Some(19);
        }
        _ => {
            guard.active_start_hour = None;
            guard.active_end_hour = None;
        }
    }
    arm_if_needed(&mut guard, now_ms());
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_set_manual_call_hold(
    held: bool,
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    let now = now_ms();
    let was_held = call_held(&guard, now);
    guard.manual_call_hold = held;
    let now_held = call_held(&guard, now);
    if was_held && !now_held {
        guard.call_hold_until = Some(now + CALL_GRACE_MS);
    }
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_snooze(
    delay_ms: u64,
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    apply_snooze(&mut guard, now_ms(), delay_ms);
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_pause_today(
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    guard.paused_until = Some(end_of_local_day_ms());
    guard.next_break_at = None;
    guard.session_active = false;
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_resume_today(
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    guard.paused_until = None;
    if reminders_enabled(&guard) && guard.next_break_at.is_none() {
        guard.next_break_at = Some(now_ms() + guard.interval_ms);
    }
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_acknowledge(
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    let now = now_ms();
    if let Some(paused_until) = guard.paused_until {
        if now >= paused_until {
            guard.paused_until = None;
        }
    }
    guard.session_active = false;
    if guard.paused_until.is_none() && reminders_enabled(&guard) {
        arm_from_now(&mut guard, now);
    } else if !reminders_enabled(&guard) {
        guard.next_break_at = None;
    }
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_set_session_active(
    active: bool,
    app: AppHandle,
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let mut guard = lock_state(&state);
    guard.session_active = active;
    let snapshot = guard.snapshot();
    drop(guard);
    update_tray_status(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn scheduler_status(
    state: tauri::State<'_, Mutex<SchedulerState>>,
) -> Result<SchedulerSnapshot, String> {
    let guard = lock_state(&state);
    Ok(guard.snapshot())
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn launch_arms_when_idle_and_unpaused() {
        let mut state = SchedulerState::default();
        arm_if_needed(&mut state, 1_000);
        assert_eq!(state.next_break_at, Some(1_000 + DEFAULT_INTERVAL_MS));
    }

    #[test]
    fn launch_does_not_arm_when_paused_today() {
        let mut state = SchedulerState::default();
        state.paused_until = Some(10_000);
        arm_if_needed(&mut state, 1_000);
        assert_eq!(state.next_break_at, None);
    }

    #[test]
    fn formats_remaining_minutes_and_paused_label() {
        let mut state = SchedulerState::default();
        state.next_break_at = Some(1_000 + 38 * 60 * 1000);
        assert_eq!(
            format_next_break_label(&state, 1_000),
            "Nächste Pause in 38 Min"
        );
        state.next_break_at = Some(1_000 + 20_000);
        assert_eq!(
            format_next_break_label(&state, 1_000),
            "Nächste Pause in < 1 Min"
        );
        state.paused_until = Some(50_000);
        assert_eq!(format_next_break_label(&state, 1_000), "Heute pausiert");
        state.interval_ms = 0;
        state.paused_until = None;
        assert_eq!(format_next_break_label(&state, 1_000), "Erinnerungen aus");
    }

    #[test]
    fn aus_interval_disarms_automatic_reminders() {
        let mut state = SchedulerState::default();
        apply_interval(&mut state, 0, 1_000, true);
        assert_eq!(state.interval_ms, 0);
        assert_eq!(state.next_break_at, None);
        arm_if_needed(&mut state, 2_000);
        assert!(!is_due(&state, 10_000));
    }

    #[test]
    fn due_break_requires_armed_timestamp() {
        let mut state = SchedulerState::default();
        assert!(!is_due(&state, 10_000));
        state.next_break_at = Some(5_000);
        assert!(is_due(&state, 10_000));
        state.session_active = true;
        assert!(!is_due(&state, 10_000));
    }

    #[test]
    fn snooze_clears_session_and_becomes_due_after_the_delay() {
        let mut state = SchedulerState::default();
        state.session_active = true;
        state.paused_until = Some(50_000);
        state.next_break_at = Some(1_000);
        apply_snooze(&mut state, 2_000, 5 * 60 * 1000);
        assert!(!state.session_active);
        assert_eq!(state.paused_until, None);
        assert_eq!(state.next_break_at, Some(2_000 + 5 * 60 * 1000));
        assert!(!is_due(&state, 2_000));
        assert!(is_due(&state, 2_000 + 5 * 60 * 1000));
    }

    #[test]
    fn call_hold_blocks_due_breaks() {
        let mut state = SchedulerState::default();
        state.next_break_at = Some(5_000);
        state.manual_call_hold = true;
        assert!(!is_due(&state, 10_000));
        assert_eq!(format_next_break_label(&state, 10_000), "Gespräch · Pause wartet");
    }
}
