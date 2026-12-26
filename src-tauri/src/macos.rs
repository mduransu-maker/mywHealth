use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_nspanel::{
    tauri_panel, CollectionBehavior, ManagerExt, Panel, PanelLevel, StyleMask, WebviewWindowExt,
};

tauri_panel! {
    panel!(MicroFitPanel {
        config: {
            can_become_key_window: true,
            is_floating_panel: true
        }
    })
}

fn overlay_collection_behavior() -> objc2_app_kit::NSWindowCollectionBehavior {
    // CanJoinAllSpaces and MoveToActiveSpace are mutually exclusive. Combining
    // them raises an Objective-C exception and can abort the process.
    // MoveToActiveSpace relocates the panel onto the Space the user is on now,
    // including fullscreen Spaces, without activating MicroFit or switching Spaces.
    CollectionBehavior::new()
        .move_to_active_space()
        .full_screen_auxiliary()
        .stationary()
        .ignores_cycle()
        .value()
}

fn apply_overlay_behavior(panel: &dyn Panel) {
    panel.set_collection_behavior(overlay_collection_behavior());
    panel.set_level(PanelLevel::Status.value());
    panel.set_floating_panel(true);
    panel.set_hides_on_deactivate(false);
}

pub fn configure_app(app: &mut tauri::App) -> tauri::Result<()> {
    app.set_activation_policy(tauri::ActivationPolicy::Accessory);
    if let Some(window) = app.get_webview_window("main") {
        convert_main_window(&window)?;
    }
    Ok(())
}

fn convert_main_window(window: &WebviewWindow) -> tauri::Result<()> {
    let panel = window.to_panel::<MicroFitPanel>()?;
    panel.set_released_when_closed(false);
    panel.set_becomes_key_only_if_needed(true);
    apply_overlay_behavior(panel.as_ref());
    if let Err(error) = panel.add_style_mask(StyleMask::empty().nonactivating_panel().value()) {
        eprintln!("MicroFit could not apply the non-activating panel style: {error:?}");
    }
    panel.order_front_regardless();
    Ok(())
}

pub fn show_panel(app: &AppHandle) -> bool {
    match app.get_webview_panel("main") {
        Ok(panel) => {
            apply_overlay_behavior(panel.as_ref());
            // orderFrontRegardless is enough for a non-activating panel and does
            // not call Tauri window.show()/set_focus(), which can pin the window
            // to the Space where it was last ordered in.
            panel.show();
            panel.order_front_regardless();
            true
        }
        Err(_) => false,
    }
}

pub fn hide_panel(app: &AppHandle) -> bool {
    match app.get_webview_panel("main") {
        Ok(panel) => {
            panel.hide();
            true
        }
        Err(_) => false,
    }
}

pub fn panel_is_visible(app: &AppHandle) -> Option<bool> {
    app.get_webview_panel("main")
        .ok()
        .map(|panel| panel.is_visible())
}

pub fn panel_is_on_active_space(app: &AppHandle) -> Option<bool> {
    let panel = app.get_webview_panel("main").ok()?;
    let ns_panel = panel.as_panel();
    let on_active_space: objc2::runtime::Bool =
        unsafe { objc2::msg_send![ns_panel, isOnActiveSpace] };
    Some(on_active_space.as_bool())
}
