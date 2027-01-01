mod commands;
mod config;
mod crash;
mod media;
mod security;
mod storage;
mod telemetry;
mod updater;
mod win32;

use config::ConfigState;
use crash::install_panic_hook;
use storage::HistoryStore;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use telemetry::send_startup_ping_async;
use win32::{register_session_lock_listener, set_capture_shield};

pub fn run() {
    install_panic_hook();

    let cfg_state = ConfigState::load_or_default();
    let startup_cfg = cfg_state.0.lock().map(|g| g.clone()).unwrap_or_default();
    let history_store = HistoryStore::start();

    tauri::Builder::default()
        .manage(cfg_state)
        .manage(history_store)
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.unminimize();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::get_vayu_config,
            commands::save_vayu_config,
            commands::set_vayu_pin,
            commands::verify_vayu_pin,
            commands::clear_vayu_pin,
            commands::is_windows_hello_available,
            commands::verify_windows_hello,
            commands::set_screen_capture_shield,
            commands::save_deleted_message,
            commands::list_deleted_messages,
            commands::save_edit_history,
            commands::list_edit_history,
            commands::save_decoy_sent_message,
            commands::list_decoy_sent_messages,
            commands::record_chat_activity,
            commands::get_offline_analytics,
            commands::clear_vayu_history,
            commands::save_view_once_file,
            commands::send_native_notification,
            commands::get_pending_crash_report,
            commands::dismiss_crash_report,
            commands::send_crash_report,
            commands::report_renderer_error,
            commands::check_vayu_updates,
            commands::install_vayu_update,
            commands::window_minimize,
            commands::window_toggle_maximize,
            commands::window_hide_to_tray,
            commands::app_quit,
            commands::set_notifications_count,
            commands::open_new_window_cmd,
            commands::set_window_title,
            commands::take_pending_deep_links,
            commands::mark_title_bar_overlay,
            commands::update_tray_lock_state,
            commands::open_main_window,
        ])
        .setup(move |app| {
            let open_item = MenuItem::with_id(app, "open", "Open Vayu", true, None::<&str>)?;
            let lock_item = MenuItem::with_id(app, "lock", "Lock Chats", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &lock_item, &quit_item])?;

            let tray_image = Image::from_bytes(include_bytes!("../icons/tray.png"))?;
            let _tray = TrayIconBuilder::with_id("vayu-tray")
                .icon(tray_image)
                .tooltip("Vayu")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                    "lock" => {
                        let _ = app.emit("vayu://panic-lock", "tray");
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
                        let app = tray.app_handle();
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                })
                .build(app)?;

            if let Some(win) = app.get_webview_window("main") {
                if let Ok(Some(monitor)) = win.current_monitor() {
                    let scale = monitor.scale_factor();
                    let max_w = (monitor.size().width as f64 / scale * 0.94).max(640.0);
                    let max_h = (monitor.size().height as f64 / scale * 0.90).max(480.0);
                    if let Ok(cur) = win.outer_size() {
                        let cur_w = cur.width as f64 / scale;
                        let cur_h = cur.height as f64 / scale;
                        if cur_w > max_w || cur_h > max_h {
                            let target_w = cur_w.min(max_w).round();
                            let target_h = cur_h.min(max_h).round();
                            let _ = win.set_size(tauri::LogicalSize::new(target_w, target_h));
                            let _ = win.center();
                        }
                    }
                }
                let _ = register_session_lock_listener(&win, app.handle().clone());
                if startup_cfg.launch_minimized {
                    let _ = win.hide();
                }
            }

            let panic_shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyL);
            let app_handle_for_hotkey = app.handle().clone();
            let _ = app.global_shortcut().on_shortcut(panic_shortcut, move |_app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    let _ = app_handle_for_hotkey.emit("vayu://panic-lock", "hotkey");
                }
            });

            send_startup_ping_async(startup_cfg.clone());
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                let app = window.app_handle();
                let minimize_to_tray = app
                    .state::<ConfigState>()
                    .0
                    .lock()
                    .map(|g| g.minimize_to_tray)
                    .unwrap_or(true);
                let _ = app.emit("vayu://auto-relock", "close");
                if let Some(wv) = app.get_webview_window("main") {
                    let _ = set_capture_shield(&wv, false);
                }
                if minimize_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
            WindowEvent::Focused(false) => {
                let _ = window.app_handle().emit("vayu://window-blur", true);
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error running Vayu Desktop");
}
