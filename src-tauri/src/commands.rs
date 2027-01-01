use crate::config::{persist_config, ConfigState, VayuConfig};
use crate::crash::{dismiss_pending_crash, read_pending_crash, record_renderer_crash, send_pending_crash, CrashReport};
use crate::media::save_view_once_media;
use crate::security::{check_pin_collision, evaluate_pin, hash_pin};
use crate::storage::{ChatAnalyticsRow, DecoyMessageRecord, DeletedMessageRecord, EditHistoryRecord, HistoryStore};
use crate::telemetry::reset_install_id;
use crate::updater::{check_for_updates, download_verify_and_launch, UpdateCheckResult};
use crate::win32::{request_windows_hello, set_capture_shield, windows_hello_available};
use chrono::Utc;
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};
use tauri_plugin_notification::NotificationExt;

#[tauri::command]
pub fn get_vayu_config(state: State<'_, ConfigState>) -> Result<VayuConfig, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    Ok(guard.clone())
}

#[tauri::command]
pub fn save_vayu_config(
    state: State<'_, ConfigState>,
    config: VayuConfig,
) -> Result<VayuConfig, String> {
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    let prev_stats = guard.anonymous_usage_stats;
    let mut next = config;
    next.unified_real_pin_hash = guard.unified_real_pin_hash.clone();
    next.unified_decoy_pin_hash = guard.unified_decoy_pin_hash.clone();
    next.per_chat_real_pin_hashes = guard.per_chat_real_pin_hashes.clone();
    next.per_chat_decoy_pin_hashes = guard.per_chat_decoy_pin_hashes.clone();
    next.default_theme_seeded = true;
    persist_config(&next)?;
    if prev_stats && !next.anonymous_usage_stats {
        reset_install_id();
    }
    *guard = next.clone();
    Ok(next)
}

#[tauri::command]
pub fn set_vayu_pin(
    state: State<'_, ConfigState>,
    pin: String,
    is_decoy: bool,
    chat_id: Option<String>,
) -> Result<(), String> {
    let trimmed = pin.trim();
    if trimmed.len() < 4 || !trimmed.chars().all(|c| c.is_ascii_digit()) {
        return Err("PIN must be at least 4 digits".to_string());
    }
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    if check_pin_collision(&guard, is_decoy, chat_id.as_deref(), trimmed) {
        return Err(if is_decoy {
            "Decoy PIN cannot match a Real PIN".to_string()
        } else {
            "Real PIN cannot match a Decoy PIN".to_string()
        });
    }
    let hashed = hash_pin(trimmed);
    if let Some(cid) = chat_id {
        if is_decoy {
            guard.per_chat_decoy_pin_hashes.insert(cid, hashed);
        } else {
            guard.per_chat_real_pin_hashes.insert(cid, hashed);
        }
    } else if is_decoy {
        guard.unified_decoy_pin_hash = hashed;
    } else {
        guard.unified_real_pin_hash = hashed;
    }
    persist_config(&guard)?;
    Ok(())
}

#[tauri::command]
pub fn verify_vayu_pin(
    state: State<'_, ConfigState>,
    chat_id: String,
    pin: String,
) -> Result<String, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    Ok(evaluate_pin(&guard, &chat_id, pin.trim()).to_string())
}

#[tauri::command]
pub fn clear_vayu_pin(
    state: State<'_, ConfigState>,
    is_decoy: bool,
    chat_id: Option<String>,
) -> Result<(), String> {
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    if let Some(cid) = chat_id {
        if is_decoy {
            guard.per_chat_decoy_pin_hashes.remove(&cid);
        } else {
            guard.per_chat_real_pin_hashes.remove(&cid);
        }
    } else if is_decoy {
        guard.unified_decoy_pin_hash.clear();
    } else {
        guard.unified_real_pin_hash.clear();
    }
    persist_config(&guard)?;
    Ok(())
}

#[tauri::command]
pub fn is_windows_hello_available() -> bool {
    windows_hello_available()
}

#[tauri::command]
pub fn verify_windows_hello(prompt: String) -> Result<bool, String> {
    request_windows_hello(prompt)
}

#[tauri::command]
pub fn set_screen_capture_shield(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    set_capture_shield(&window, enabled)
}

#[tauri::command]
pub fn save_deleted_message(
    store: State<'_, HistoryStore>,
    chat_id: String,
    message_id: i64,
    sender_name: String,
    text: String,
    media_type: String,
) {
    store.save_deleted(
        chat_id,
        message_id,
        sender_name,
        text,
        media_type,
        Utc::now().timestamp_millis(),
    );
}

#[tauri::command]
pub fn list_deleted_messages(
    store: State<'_, HistoryStore>,
    chat_id: Option<String>,
    limit: Option<i64>,
) -> Result<Vec<DeletedMessageRecord>, String> {
    store.list_deleted(chat_id, limit.unwrap_or(100))
}

#[tauri::command]
pub fn save_edit_history(
    store: State<'_, HistoryStore>,
    chat_id: String,
    message_id: i64,
    previous_text: String,
    new_text: String,
) {
    store.save_edit(
        chat_id,
        message_id,
        previous_text,
        new_text,
        Utc::now().timestamp_millis(),
    );
}

#[tauri::command]
pub fn list_edit_history(
    store: State<'_, HistoryStore>,
    chat_id: String,
    message_id: Option<i64>,
) -> Result<Vec<EditHistoryRecord>, String> {
    store.list_edits(chat_id, message_id)
}

#[tauri::command]
pub fn save_decoy_sent_message(
    store: State<'_, HistoryStore>,
    chat_id: String,
    text: String,
) -> Result<i64, String> {
    store.save_decoy_message(chat_id, text, Utc::now().timestamp_millis())
}

#[tauri::command]
pub fn list_decoy_sent_messages(
    store: State<'_, HistoryStore>,
    chat_id: String,
) -> Result<Vec<DecoyMessageRecord>, String> {
    store.list_decoy_messages(chat_id)
}

#[tauri::command]
pub fn record_chat_activity(store: State<'_, HistoryStore>, chat_id: String) {
    store.record_metric(chat_id, false, false, Utc::now().timestamp_millis());
}

#[tauri::command]
pub fn get_offline_analytics(
    store: State<'_, HistoryStore>,
) -> Result<Vec<ChatAnalyticsRow>, String> {
    store.get_analytics()
}

#[tauri::command]
pub fn clear_vayu_history(store: State<'_, HistoryStore>) -> Result<(), String> {
    store.clear_history()
}

#[tauri::command]
pub fn save_view_once_file(
    base64_data: String,
    filename: String,
    is_video: bool,
) -> Result<String, String> {
    save_view_once_media(&base64_data, &filename, is_video)
}

#[tauri::command]
pub fn send_native_notification(
    app: AppHandle,
    state: State<'_, ConfigState>,
    chat_id: String,
    title: String,
    body: String,
) -> Result<(), String> {
    let (is_hidden, is_locked, is_snoozed) = {
        let guard = state.0.lock().map_err(|e| e.to_string())?;
        let now_ms = Utc::now().timestamp_millis();
        let hidden = guard.hidden_chat_ids.iter().any(|id| id == &chat_id);
        let locked = guard.locked_chat_ids.iter().any(|id| id == &chat_id);
        let snoozed = guard
            .snoozed_chats
            .get(&chat_id)
            .map(|until| *until > now_ms)
            .unwrap_or(false);
        (hidden, locked, snoozed)
    };
    if is_hidden || is_snoozed {
        return Ok(());
    }
    let (safe_title, safe_body) = if is_locked {
        ("Vayu".to_string(), "New message".to_string())
    } else {
        (title, body)
    };
    app.notification()
        .builder()
        .title(safe_title)
        .body(safe_body)
        .show()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_pending_crash_report() -> Option<CrashReport> {
    read_pending_crash()
}

#[tauri::command]
pub fn dismiss_crash_report() {
    dismiss_pending_crash();
}

#[tauri::command]
pub async fn send_crash_report() -> Result<bool, String> {
    send_pending_crash().await
}

#[tauri::command]
pub fn report_renderer_error(
    exception_class: String,
    exception_message: String,
    stack_trace: String,
) {
    record_renderer_crash(exception_class, exception_message, stack_trace);
}

#[tauri::command]
pub async fn check_vayu_updates() -> Result<UpdateCheckResult, String> {
    check_for_updates().await
}

#[tauri::command]
pub async fn install_vayu_update(
    installer_url: String,
    installer_name: String,
    sha256_url: String,
    expected_sha256: String,
) -> Result<String, String> {
    download_verify_and_launch(installer_url, installer_name, sha256_url, expected_sha256).await
}

#[tauri::command]
pub fn window_minimize(window: WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn window_toggle_maximize(window: WebviewWindow) -> Result<bool, String> {
    let maximized = window.is_maximized().map_err(|e| e.to_string())?;
    if maximized {
        window.unmaximize().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        window.maximize().map_err(|e| e.to_string())?;
        Ok(true)
    }
}

#[tauri::command]
pub fn window_hide_to_tray(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    let _ = app.emit("vayu://auto-relock", "hide");
    let _ = set_capture_shield(&window, false);
    window.hide().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn app_quit(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
pub fn set_notifications_count(app: AppHandle, amount: u32, _is_muted: Option<bool>) {
    if let Some(tray) = app.tray_by_id("vayu-tray") {
        let tooltip = if amount > 0 {
            format!("Vayu ({amount} unread)")
        } else {
            "Vayu".to_string()
        };
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

#[tauri::command]
pub fn open_new_window_cmd(_url: String) -> bool {
    false
}

#[tauri::command]
pub fn set_window_title(window: WebviewWindow, _title: String) {
    let _ = window.set_title("Vayu");
}

#[tauri::command]
pub fn take_pending_deep_links() -> Vec<String> {
    Vec::new()
}

#[tauri::command]
pub fn mark_title_bar_overlay(_is_overlay: bool, _is_mobile: Option<bool>) {}

#[tauri::command]
pub fn update_tray_lock_state(app: AppHandle, locked: bool) {
    if let Some(tray) = app.tray_by_id("vayu-tray") {
        let bytes: &[u8] = if locked {
            include_bytes!("../icons/tray-locked.png")
        } else {
            include_bytes!("../icons/tray.png")
        };
        if let Ok(img) = tauri::image::Image::from_bytes(bytes) {
            let _ = tray.set_icon(Some(img));
        }
    }
}

#[tauri::command]
pub fn open_main_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}
