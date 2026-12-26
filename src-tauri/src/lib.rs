mod scheduler;

use scheduler::{
    quit_app, scheduler_acknowledge, scheduler_arm, scheduler_pause_today, scheduler_set_session_active,
    scheduler_snooze, scheduler_status, spawn_break_loop, SchedulerState,
};
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Emitter, Manager, WindowEvent,
};

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Mutex::new(SchedulerState::default()))
        .invoke_handler(tauri::generate_handler![
            scheduler_arm,
            scheduler_snooze,
            scheduler_pause_today,
            scheduler_acknowledge,
            scheduler_set_session_active,
            scheduler_status,
            quit_app
        ])
        .setup(|app| {
            let start = MenuItem::with_id(app, "start-break", "Pause starten", true, None::<&str>)?;
            let pause_today =
                MenuItem::with_id(app, "pause-today", "Heute pausieren", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Beenden", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&start, &pause_today, &quit])?;

            let mut tray = TrayIconBuilder::new()
                .menu(&menu)
                .show_menu_on_left_click(true)
                .tooltip("MicroFit")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "start-break" => {
                        show_main_window(app);
                        let _ = app.emit("tray-action", "start-break");
                    }
                    "pause-today" => {
                        let _ = app.emit("tray-action", "pause-today");
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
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
