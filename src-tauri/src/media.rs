use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use chrono::Utc;
use std::fs;
use std::path::PathBuf;

fn media_target_dir(is_video: bool) -> PathBuf {
    let sub = if is_video { "Videos" } else { "Pictures" };
    if let Some(profile) = std::env::var_os("USERPROFILE") {
        let dir = PathBuf::from(profile).join(sub).join("Vayu");
        let _ = fs::create_dir_all(&dir);
        return dir;
    }
    let dir = PathBuf::from(".").join(sub).join("Vayu");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn sanitize_filename(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        if ch.is_ascii_alphanumeric() || ch == '.' || ch == '_' || ch == '-' {
            out.push(ch);
        }
    }
    if out.is_empty() || out.starts_with('.') {
        let ts = Utc::now().format("%Y%m%d_%H%M%S_%3f");
        format!("vayu_viewonce_{ts}.bin")
    } else {
        out
    }
}

pub fn save_view_once_media(
    base64_data: &str,
    filename: &str,
    is_video: bool,
) -> Result<String, String> {
    let payload = if let Some((_, b64)) = base64_data.split_once(',') {
        b64
    } else {
        base64_data
    };
    let bytes = STANDARD
        .decode(payload.trim())
        .map_err(|e| format!("decode failed: {e}"))?;
    let dir = media_target_dir(is_video);
    let safe_name = sanitize_filename(filename);
    let mut target = dir.join(&safe_name);
    if target.exists() {
        let stem = target
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("vayu_viewonce")
            .to_string();
        let ext = target
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("bin")
            .to_string();
        let ts = Utc::now().format("%Y%m%d_%H%M%S_%3f");
        target = dir.join(format!("{stem}_{ts}.{ext}"));
    }
    fs::write(&target, &bytes).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}
