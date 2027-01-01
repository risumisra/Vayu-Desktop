use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

pub const DISPLAY_VERSION: &str = "03.02.48";
pub const PROTOCOL_BASELINE_VERSION: &str = "13.2.2";
pub const APP_DATA_FOLDER: &str = "Vayu";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VayuConfig {
    pub default_theme_seeded: bool,
    pub theme_mode: u8,
    pub theme_accent_preset: u8,
    pub custom_wallpaper: String,
    pub auto_night_disabled: bool,
    pub bottom_tab_display_mode: u8,
    pub show_contacts_tab: bool,
    pub chat_lock_pin_mode: u8,
    pub unified_real_pin_hash: String,
    pub unified_decoy_pin_hash: String,
    pub per_chat_real_pin_hashes: HashMap<String, String>,
    pub per_chat_decoy_pin_hashes: HashMap<String, String>,
    pub locked_chat_ids: Vec<String>,
    pub hidden_chat_ids: Vec<String>,
    pub windows_hello_enabled: bool,
    pub mask_locked_chat_previews: bool,
    pub enable_decoy_pin: bool,
    pub decoy_pin_action: u8,
    pub decoy_visible_recent_messages: u8,
    pub keep_decoy_sent_messages: bool,
    pub auto_relock_idle_minutes: u32,
    pub screen_capture_shield: bool,
    pub quiet_view_once: bool,
    pub read_receipt_mode: u8,
    pub stay_offline: bool,
    pub pulse_online_scheduler: bool,
    pub pulse_window_start_hour: u8,
    pub pulse_window_end_hour: u8,
    pub pulse_interval_minutes: u16,
    pub hide_typing_and_recording: bool,
    pub hide_story_views: bool,
    pub keep_deleted_messages: bool,
    pub keep_edited_history: bool,
    pub save_ttl_secret_media: bool,
    pub local_telegram_premium: bool,
    pub regex_message_filters_enabled: bool,
    pub regex_message_filters: Vec<String>,
    pub allow_copy_and_save_media: bool,
    pub allow_forwarding_clean_copy: bool,
    pub allow_protected_screenshots: bool,
    pub allow_secret_chat_screenshots: bool,
    pub plain_fonts_scope: u8,
    pub plain_fonts_names: bool,
    pub plain_fonts_messages: bool,
    pub strip_emojis_from_names: bool,
    pub strip_extra_spaces: bool,
    pub strip_extra_signs: bool,
    pub aggressive_lookalike_filter: bool,
    pub wrong_chat_guard_ids: Vec<String>,
    pub snoozed_chats: HashMap<String, i64>,
    pub panic_triple_tap_avatar: bool,
    pub panic_double_tap_header: bool,
    pub panic_shake_enabled: bool,
    pub panic_shake_sensitivity: f32,
    pub panic_action: u8,
    pub rich_formatting_without_premium: bool,
    pub custom_emojis_enabled: bool,
    pub local_emoji_status_doc_id: String,
    pub idle_chat_memory_eviction: bool,
    pub send_message_fly_animation: bool,
    pub auto_check_updates: bool,
    pub anonymous_usage_stats: bool,
    pub crash_reports_enabled: bool,
    pub minimize_to_tray: bool,
    pub launch_minimized: bool,
}

impl Default for VayuConfig {
    fn default() -> Self {
        Self {
            default_theme_seeded: true,
            theme_mode: 2,
            theme_accent_preset: 0,
            custom_wallpaper: "#000000".to_string(),
            auto_night_disabled: true,
            bottom_tab_display_mode: 0,
            show_contacts_tab: true,
            chat_lock_pin_mode: 0,
            unified_real_pin_hash: String::new(),
            unified_decoy_pin_hash: String::new(),
            per_chat_real_pin_hashes: HashMap::new(),
            per_chat_decoy_pin_hashes: HashMap::new(),
            locked_chat_ids: Vec::new(),
            hidden_chat_ids: Vec::new(),
            windows_hello_enabled: true,
            mask_locked_chat_previews: false,
            enable_decoy_pin: false,
            decoy_pin_action: 0,
            decoy_visible_recent_messages: 1,
            keep_decoy_sent_messages: true,
            auto_relock_idle_minutes: 5,
            screen_capture_shield: true,
            quiet_view_once: false,
            read_receipt_mode: 0,
            stay_offline: false,
            pulse_online_scheduler: false,
            pulse_window_start_hour: 9,
            pulse_window_end_hour: 22,
            pulse_interval_minutes: 30,
            hide_typing_and_recording: false,
            hide_story_views: false,
            keep_deleted_messages: true,
            keep_edited_history: true,
            save_ttl_secret_media: true,
            local_telegram_premium: false,
            regex_message_filters_enabled: false,
            regex_message_filters: Vec::new(),
            allow_copy_and_save_media: false,
            allow_forwarding_clean_copy: false,
            allow_protected_screenshots: false,
            allow_secret_chat_screenshots: false,
            plain_fonts_scope: 0,
            plain_fonts_names: false,
            plain_fonts_messages: false,
            strip_emojis_from_names: false,
            strip_extra_spaces: false,
            strip_extra_signs: false,
            aggressive_lookalike_filter: false,
            wrong_chat_guard_ids: Vec::new(),
            snoozed_chats: HashMap::new(),
            panic_triple_tap_avatar: false,
            panic_double_tap_header: false,
            panic_shake_enabled: false,
            panic_shake_sensitivity: 15.0,
            panic_action: 0,
            rich_formatting_without_premium: true,
            custom_emojis_enabled: true,
            local_emoji_status_doc_id: "0".to_string(),
            idle_chat_memory_eviction: true,
            send_message_fly_animation: true,
            auto_check_updates: true,
            anonymous_usage_stats: true,
            crash_reports_enabled: true,
            minimize_to_tray: true,
            launch_minimized: false,
        }
    }
}

pub fn app_data_dir() -> PathBuf {
    if let Some(appdata) = std::env::var_os("APPDATA") {
        let dir = PathBuf::from(appdata).join(APP_DATA_FOLDER);
        let _ = fs::create_dir_all(&dir);
        return dir;
    }
    if let Some(home) = std::env::var_os("USERPROFILE") {
        let dir = PathBuf::from(home).join("AppData").join("Roaming").join(APP_DATA_FOLDER);
        let _ = fs::create_dir_all(&dir);
        return dir;
    }
    let dir = PathBuf::from(".").join(APP_DATA_FOLDER);
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn config_path() -> PathBuf {
    app_data_dir().join("vayu_config.json")
}

pub struct ConfigState(pub Mutex<VayuConfig>);

impl ConfigState {
    pub fn load_or_default() -> Self {
        let path = config_path();
        let cfg = match fs::read_to_string(&path) {
            Ok(raw) => serde_json::from_str::<VayuConfig>(&raw).unwrap_or_else(|_| {
                let def = VayuConfig::default();
                let _ = persist_config(&def);
                def
            }),
            Err(_) => {
                let def = VayuConfig::default();
                let _ = persist_config(&def);
                def
            }
        };
        Self(Mutex::new(cfg))
    }
}

pub fn persist_config(cfg: &VayuConfig) -> Result<(), String> {
    let path = config_path();
    let json = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| {
        let _ = fs::remove_file(&path);
        fs::rename(&tmp, &path).map_err(|e2| e2.to_string()).err().unwrap_or_else(|| e.to_string())
    }).or_else(|_| {
        fs::write(&path, json.as_bytes()).map_err(|e| e.to_string())
    })
}
