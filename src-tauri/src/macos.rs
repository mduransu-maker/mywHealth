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

pub fn configure_app(app: &tauri::App) -> tauri::Result<()> {
    app.set_activation_policy(tauri::ActivationPolicy::Accessory);
    if let Some(window) = app.get_webview_window("main") {
        convert_main_window(&window)?;
    }
    Ok(())
}

fn convert_main_window(window: &WebviewWindow) -> tauri::Result<()> {
    let panel = window.to_panel::<MicroFitPanel>()?;
    panel.set_released_when_closed(false);
    panel.set_floating_panel(true);
    panel.set_hides_on_deactivate(false);
    panel.set_becomes_key_only_if_needed(true);
    panel.set_level(PanelLevel::Status.value());
    panel.set_collection_behavior(
        CollectionBehavior::new()
            .can_join_all_spaces()
            .full_screen_auxiliary()
            .stationary()
            .ignores_cycle()
            .value(),
    );
    if let Err(error) = panel.add_style_mask(StyleMask::empty().nonactivating_panel().value()) {
        eprintln!("MicroFit could not apply the non-activating panel style: {error:?}");
    }
    panel.order_front_regardless();
    Ok(())
}

pub fn show_panel(app: &AppHandle) -> bool {
    match app.get_webview_panel("main") {
        Ok(panel) => {
            panel.show();
            panel.order_front_regardless();
            true
        }
        Err(_) => false,
    }
}
