mod scheduler;
#[cfg(target_os = "macos")]
mod macos;

use scheduler::{
    quit_app, scheduler_acknowledge, scheduler_arm, scheduler_pause_today, scheduler_resume_today,
    scheduler_set_session_active, scheduler_snooze, scheduler_status, spawn_break_loop, SchedulerState,
};
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

pub(crate) fn present_overlay_window(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    {
        if macos::show_panel(app) {
            return;
        }
    }

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        #[cfg(not(target_os = "macos"))]
        {
            let _ = window.set_focus();
        }
    }
}

fn hide_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

fn toggle_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        match window.is_visible() {
            Ok(true) => hide_main_window(app),
            _ => {
                present_overlay_window(app);
                let _ = app.emit("tray-action", "show");
            }
        }
    }
}

#[tauri::command]
fn show_overlay_window(app: AppHandle) {
    present_overlay_window(&app);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ));

    #[cfg(target_os = "macos")]
    let builder = builder.plugin(tauri_nspanel::init());

    builder
        .manage(Mutex::new(SchedulerState::default()))
        .invoke_handler(tauri::generate_handler![
            scheduler_arm,
            scheduler_snooze,
            scheduler_pause_today,
            scheduler_resume_today,
            scheduler_acknowledge,
            scheduler_set_session_active,
            scheduler_status,
            show_overlay_window,
            quit_app
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            macos::configure_app(app)?;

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
                        present_overlay_window(app);
                        let _ = app.emit("tray-action", "show");
                    }
                    "open-settings" => {
                        present_overlay_window(app);
                        let _ = app.emit("tray-action", "open-settings");
                    }
                    "start-break" => {
                        present_overlay_window(app);
                        let _ = app.emit("tray-action", "start-break");
                    }
                    "pause-today" => {
                        present_overlay_window(app);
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
