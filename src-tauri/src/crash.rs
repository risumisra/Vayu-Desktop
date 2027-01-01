use crate::config::{app_data_dir, DISPLAY_VERSION};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::backtrace::Backtrace;
use std::fs;
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::{Duration, Instant};

const MAX_STACK_CHARS: usize = 16_384;
const LAUNCH_LOOP_GUARD_MS: u128 = 1_500;

static START_INSTANT: OnceLock<Instant> = OnceLock::new();

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrashReport {
    pub timestamp: i64,
    pub platform: String,
    pub app_version: String,
    pub version_code: i64,
    pub android_sdk: i64,
    pub device_model: String,
    pub thread_name: String,
    pub exception_class: String,
    pub exception_message: String,
    pub stack_trace: String,
}

pub fn crash_path() -> PathBuf {
    app_data_dir().join("vayu_last_crash.json")
}

fn truncate_str(value: &str, max_len: usize) -> String {
    value.chars().take(max_len).collect()
}

pub fn install_panic_hook() {
    let _ = START_INSTANT.set(Instant::now());
    let default_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        if let Some(start) = START_INSTANT.get() {
            if start.elapsed().as_millis() < LAUNCH_LOOP_GUARD_MS {
                default_hook(info);
                return;
            }
        }
        let thread_name = std::thread::current()
            .name()
            .unwrap_or("unnamed")
            .to_string();
        let message = if let Some(s) = info.payload().downcast_ref::<&str>() {
            (*s).to_string()
        } else if let Some(s) = info.payload().downcast_ref::<String>() {
            s.clone()
        } else {
            "panic".to_string()
        };
        let location = info
            .location()
            .map(|l| format!("{}:{}:{}", l.file(), l.line(), l.column()))
            .unwrap_or_else(|| "unknown".to_string());
        let bt = Backtrace::force_capture().to_string();
        let combined = format!("location: {location}\n{bt}");
        let report = CrashReport {
            timestamp: Utc::now().timestamp_millis(),
            platform: "windows".to_string(),
            app_version: truncate_str(DISPLAY_VERSION, 32),
            version_code: 30248,
            android_sdk: 0,
            device_model: truncate_str(&format!("Windows {}", std::env::consts::ARCH), 96),
            thread_name: truncate_str(&thread_name, 64),
            exception_class: truncate_str("RustPanic", 160),
            exception_message: truncate_str(&message, 512),
            stack_trace: truncate_str(&combined, MAX_STACK_CHARS),
        };
        if let Ok(json) = serde_json::to_string_pretty(&report) {
            let _ = fs::write(crash_path(), json);
        }
        default_hook(info);
    }));
}

pub fn record_renderer_crash(
    exception_class: String,
    exception_message: String,
    stack_trace: String,
) {
    if let Some(start) = START_INSTANT.get() {
        if start.elapsed().as_millis() < LAUNCH_LOOP_GUARD_MS {
            return;
        }
    }
    let trace = if stack_trace.trim().is_empty() {
        exception_message.clone()
    } else {
        stack_trace
    };
    let report = CrashReport {
        timestamp: Utc::now().timestamp_millis(),
        platform: "windows".to_string(),
        app_version: truncate_str(DISPLAY_VERSION, 32),
        version_code: 30248,
        android_sdk: 0,
        device_model: truncate_str(&format!("Windows {}", std::env::consts::ARCH), 96),
        thread_name: "renderer".to_string(),
        exception_class: truncate_str(&exception_class, 160),
        exception_message: truncate_str(&exception_message, 512),
        stack_trace: truncate_str(&trace, MAX_STACK_CHARS),
    };
    if let Ok(json) = serde_json::to_string_pretty(&report) {
        let _ = fs::write(crash_path(), json);
    }
}

pub fn read_pending_crash() -> Option<CrashReport> {
    fs::read_to_string(crash_path())
        .ok()
        .and_then(|raw| serde_json::from_str::<CrashReport>(&raw).ok())
}

pub fn dismiss_pending_crash() {
    let _ = fs::remove_file(crash_path());
}

pub async fn send_pending_crash() -> Result<bool, String> {
    let Some(report) = read_pending_crash() else {
        return Ok(false);
    };
    dismiss_pending_crash();

    let Some(endpoint) = option_env!("VAYU_CRASH_ENDPOINT") else {
        return Ok(false);
    };
    let endpoint = endpoint.trim();
    if endpoint.is_empty() {
        return Ok(false);
    }
    let token = option_env!("VAYU_STATS_TOKEN").unwrap_or("").trim().to_string();
    let url = if endpoint.ends_with("/crash-report") {
        endpoint.to_string()
    } else {
        format!("{}/crash-report", endpoint.trim_end_matches('/'))
    };

    let client = reqwest::Client::builder()
        .timeout(Duration::from_millis(8000))
        .build()
        .map_err(|e| e.to_string())?;
    let mut req = client.post(url).json(&report);
    if !token.is_empty() {
        req = req.header("X-Vayu-Token", token);
    }
    let resp = req.send().await.map_err(|e| e.to_string())?;
    Ok(resp.status().is_success())
}
