mod scheduler;

use scheduler::{
    quit_app, scheduler_acknowledge, scheduler_arm, scheduler_pause_today, scheduler_resume_today,
    scheduler_set_session_active, scheduler_snooze, scheduler_status, spawn_break_loop, SchedulerState,
};
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn toggle_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        match window.is_visible() {
            Ok(true) => {
                let _ = window.hide();
            }
            _ => {
                let _ = window.show();
                let _ = window.set_focus();
                let _ = app.emit("tray-action", "show");
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .manage(Mutex::new(SchedulerState::default()))
        .invoke_handler(tauri::generate_handler![
            scheduler_arm,
            scheduler_snooze,
            scheduler_pause_today,
            scheduler_resume_today,
            scheduler_acknowledge,
            scheduler_set_session_active,
            scheduler_status,
            quit_app
        ])
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "MicroFit öffnen", true, None::<&str>)?;
            let settings = MenuItem::with_id(app, "open-settings", "Einstellungen", true, None::<&str>)?;
            let start = MenuItem::with_id(app, "start-break", "Pause starten", true, None::<&str>)?;
            let pause_today =
                MenuItem::with_id(app, "pause-today", "Heute pausieren", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Beenden", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &settings, &start, &pause_today, &quit])?;

            let mut tray = TrayIconBuilder::new()
                .menu(&menu)
                .show_menu_on_left_click(false)
                .tooltip("MicroFit")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => {
                        show_main_window(app);
                        let _ = app.emit("tray-action", "show");
                    }
                    "open-settings" => {
                        show_main_window(app);
                        let _ = app.emit("tray-action", "open-settings");
                    }
                    "start-break" => {
                        show_main_window(app);
                        let _ = app.emit("tray-action", "start-break");
                    }
                    "pause-today" => {
                        show_main_window(app);
                        let _ = app.emit("tray-action", "pause-today");
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }

            tray.build(app)?;
            spawn_break_loop(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running MicroFit");
}
