mod presence;
mod scheduler;
#[cfg(target_os = "macos")]
mod macos;

use scheduler::{
    arm_scheduler_on_launch, quit_app, scheduler_acknowledge, scheduler_arm, scheduler_configure,
    scheduler_ensure_armed, scheduler_pause_today, scheduler_resume_today,
    scheduler_set_manual_call_hold, scheduler_set_session_active, scheduler_snooze, scheduler_status,
    spawn_break_loop, SchedulerState, TrayStatusItem,
};
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, RunEvent, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

fn run_on_main_thread(app: &AppHandle, work: impl FnOnce(&AppHandle) + Send + 'static) {
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || work(&handle));
}

pub(crate) fn present_overlay_window(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    {
        // Show only through the NSPanel. Tauri window.show()/set_focus() can
        // activate the app and pin a CanJoinAllSpaces panel to an older Space.
        let _ = macos::show_panel(app);
        return;
    }

    #[cfg(not(target_os = "macos"))]
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn hide_main_window(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    {
        let _ = macos::hide_panel(app);
        return;
    }

    #[cfg(not(target_os = "macos"))]
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

fn overlay_is_visible(app: &AppHandle) -> bool {
    #[cfg(target_os = "macos")]
    {
        if let Some(visible) = macos::panel_is_visible(app) {
            return visible;
        }
    }

    app.get_webview_window("main")
        .and_then(|window| window.is_visible().ok())
        .unwrap_or(false)
}

fn overlay_is_on_active_space(app: &AppHandle) -> bool {
    #[cfg(target_os = "macos")]
    {
        if let Some(on_active_space) = macos::panel_is_on_active_space(app) {
            return on_active_space;
        }
    }

    overlay_is_visible(app)
}

fn toggle_main_window(app: &AppHandle) {
    if overlay_is_visible(app) && overlay_is_on_active_space(app) {
        hide_main_window(app);
        return;
    }

    present_overlay_window(app);
    let _ = app.emit("tray-action", "show");
}

fn show_from_tray(app: &AppHandle, action: &str) {
    present_overlay_window(app);
    let _ = app.emit("tray-action", action);
}

#[tauri::command]
fn show_overlay_window(app: AppHandle) {
    run_on_main_thread(&app, |handle| present_overlay_window(handle));
}

#[tauri::command]
fn hide_overlay_window(app: AppHandle) {
    run_on_main_thread(&app, |handle| hide_main_window(handle));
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

    let app = builder
        .manage(Mutex::new(SchedulerState::default()))
        .invoke_handler(tauri::generate_handler![
            scheduler_arm,
            scheduler_ensure_armed,
            scheduler_configure,
            scheduler_set_manual_call_hold,
            scheduler_snooze,
            scheduler_pause_today,
            scheduler_resume_today,
            scheduler_acknowledge,
            scheduler_set_session_active,
            scheduler_status,
            show_overlay_window,
            hide_overlay_window,
            quit_app
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            macos::configure_app(app)?;

            let status = MenuItem::with_id(
                app,
                "next-break-status",
                "Nächste Pause in 45 Min",
                false,
                None::<&str>,
            )?;
            let open = MenuItem::with_id(app, "open", "MicroFit öffnen", true, None::<&str>)?;
            let settings = MenuItem::with_id(app, "open-settings", "Einstellungen", true, None::<&str>)?;
            let start = MenuItem::with_id(app, "start-break", "Pause starten", true, None::<&str>)?;
            let pause_today =
                MenuItem::with_id(app, "pause-today", "Heute pausieren", true, None::<&str>)?;
            let call_hold =
                MenuItem::with_id(app, "call-hold", "Im Gespräch", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Beenden", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[&status, &open, &settings, &start, &pause_today, &call_hold, &quit],
            )?;

            app.manage(TrayStatusItem(status));

            let mut tray = TrayIconBuilder::new()
                .menu(&menu)
                .show_menu_on_left_click(false)
                .tooltip("MicroFit")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_from_tray(app, "show"),
                    "open-settings" => show_from_tray(app, "open-settings"),
                    "start-break" => show_from_tray(app, "start-break"),
                    "pause-today" => show_from_tray(app, "pause-today"),
                    "call-hold" => {
                        let _ = app.emit("tray-action", "call-hold");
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
            arm_scheduler_on_launch(app.handle());
            spawn_break_loop(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                hide_main_window(window.app_handle());
            }
        })
        .build(tauri::generate_context!())
        .expect("error while running MicroFit");

    app.run(|_app, event| {
        if let RunEvent::ExitRequested { api, code, .. } = event {
            // Keep the tray process alive when the overlay is hidden or closed.
            // Explicit quit uses app.exit(0), which supplies an exit code.
            if code.is_none() {
                api.prevent_exit();
            }
        }
    });
}
