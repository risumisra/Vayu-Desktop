use crate::config::{app_data_dir, VayuConfig, DISPLAY_VERSION};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::Duration;
use uuid::Uuid;

const DAILY_MS: i64 = 86_400_000;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct StatsState {
    install_id: String,
    first_open_sent: bool,
    last_daily_ping_ms: i64,
}

#[derive(Debug, Serialize)]
struct CollectPayload {
    install_id: String,
    platform: &'static str,
    event: &'static str,
    app_version: &'static str,
    version_code: i64,
    android_sdk: i64,
    theme_mode: u8,
    bottom_pill_mode: u8,
    chat_lock_in_use: bool,
    decoy_configured: bool,
    quiet_view_once: bool,
    stay_offline: bool,
    plain_fonts: bool,
    custom_emojis: bool,
}

fn stats_path() -> PathBuf {
    app_data_dir().join("vayu_stats.json")
}

fn load_state() -> StatsState {
    fs::read_to_string(stats_path())
        .ok()
        .and_then(|s| serde_json::from_str::<StatsState>(&s).ok())
        .unwrap_or_default()
}

fn save_state(state: &StatsState) {
    if let Ok(json) = serde_json::to_string_pretty(state) {
        let _ = fs::write(stats_path(), json);
    }
}

pub fn reset_install_id() {
    let mut state = load_state();
    state.install_id = String::new();
    state.first_open_sent = false;
    state.last_daily_ping_ms = 0;
    save_state(&state);
}

pub fn send_startup_ping_async(cfg: VayuConfig) {
    if !cfg.anonymous_usage_stats {
        return;
    }
    let Some(endpoint) = option_env!("VAYU_STATS_ENDPOINT") else {
        return;
    };
    let endpoint = endpoint.trim();
    if endpoint.is_empty() {
        return;
    }
    let token = option_env!("VAYU_STATS_TOKEN").unwrap_or("").trim().to_string();

    tauri::async_runtime::spawn(async move {
        let mut state = load_state();
        if state.install_id.is_empty() {
            state.install_id = Uuid::new_v4().to_string();
        }
        let now_ms = Utc::now().timestamp_millis();
        let event = if !state.first_open_sent {
            "first_open"
        } else if now_ms - state.last_daily_ping_ms >= DAILY_MS {
            "daily_active"
        } else {
            return;
        };

        let payload = CollectPayload {
            install_id: state.install_id.clone(),
            platform: "windows",
            event,
            app_version: DISPLAY_VERSION,
            version_code: 30248,
            android_sdk: 0,
            theme_mode: cfg.theme_mode,
            bottom_pill_mode: cfg.bottom_tab_display_mode,
            chat_lock_in_use: !cfg.locked_chat_ids.is_empty() || !cfg.unified_real_pin_hash.is_empty(),
            decoy_configured: cfg.enable_decoy_pin && !cfg.unified_decoy_pin_hash.is_empty(),
            quiet_view_once: cfg.quiet_view_once,
            stay_offline: cfg.stay_offline,
            plain_fonts: cfg.plain_fonts_names || cfg.plain_fonts_messages,
            custom_emojis: cfg.custom_emojis_enabled,
        };

        let url = if endpoint.ends_with("/collect") {
            endpoint.to_string()
        } else {
            format!("{}/collect", endpoint.trim_end_matches('/'))
        };

        let Ok(client) = reqwest::Client::builder()
            .timeout(Duration::from_millis(5000))
            .build()
        else {
            return;
        };

        let mut req = client.post(url).json(&payload);
        if !token.is_empty() {
            req = req.header("X-Vayu-Token", token);
        }

        if let Ok(resp) = req.send().await {
            if resp.status().is_success() {
                if event == "first_open" {
                    state.first_open_sent = true;
                }
                state.last_daily_ping_ms = now_ms;
                save_state(&state);
            }
        }
    });
}
