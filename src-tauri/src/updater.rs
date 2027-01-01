use crate::config::{app_data_dir, DISPLAY_VERSION};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs;
use std::process::Command;
use std::time::Duration;

const RELEASES_URL: &str = "https://api.github.com/repos/risumisra/Vayu-Desktop/releases/latest";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub has_update: bool,
    pub current_version: String,
    pub latest_version: String,
    pub release_tag: String,
    pub release_url: String,
    pub installer_url: String,
    pub installer_name: String,
    pub sha256_url: String,
    pub expected_sha256: String,
    pub notes: String,
}

#[derive(Debug, Deserialize)]
struct GhAsset {
    name: String,
    browser_download_url: String,
}

#[derive(Debug, Deserialize)]
struct GhRelease {
    tag_name: String,
    html_url: String,
    body: Option<String>,
    assets: Vec<GhAsset>,
}

fn parse_numeric_version(tag: &str) -> (u64, u64, u64, u64) {
    let cleaned = tag.trim().trim_start_matches(['v', 'V']);
    let mut split_dash = cleaned.split('-');
    let semver_part = split_dash.next().unwrap_or("0.0.0");
    let build_part = split_dash.next().unwrap_or("0");
    let mut nums = semver_part.split('.').map(|s| s.parse::<u64>().unwrap_or(0));
    let major = nums.next().unwrap_or(0);
    let minor = nums.next().unwrap_or(0);
    let patch = nums.next().unwrap_or(0);
    let build = build_part.parse::<u64>().unwrap_or(0);
    (major, minor, patch, build)
}

fn extract_sha256_from_body(body: &str) -> String {
    for token in body.split(|c: char| !c.is_ascii_hexdigit()) {
        if token.len() == 64 {
            return token.to_lowercase();
        }
    }
    String::new()
}

pub async fn check_for_updates() -> Result<UpdateCheckResult, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_millis(8000))
        .user_agent("Vayu-Desktop-Updater")
        .build()
        .map_err(|e| e.to_string())?;
    let release = client
        .get(RELEASES_URL)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .json::<GhRelease>()
        .await
        .map_err(|e| e.to_string())?;

    let latest_version = release
        .tag_name
        .trim_start_matches(['v', 'V'])
        .split('-')
        .next()
        .unwrap_or(DISPLAY_VERSION)
        .to_string();

    let current_tuple = parse_numeric_version(DISPLAY_VERSION);
    let latest_tuple = parse_numeric_version(&release.tag_name);
    let has_update = latest_tuple.0 > current_tuple.0
        || (latest_tuple.0 == current_tuple.0 && latest_tuple.1 > current_tuple.1)
        || (latest_tuple.0 == current_tuple.0
            && latest_tuple.1 == current_tuple.1
            && latest_tuple.2 > current_tuple.2)
        || (latest_tuple.0 == current_tuple.0
            && latest_tuple.1 == current_tuple.1
            && latest_tuple.2 == current_tuple.2
            && latest_tuple.3 > 0);

    let exe_asset = release
        .assets
        .iter()
        .find(|a| a.name.to_ascii_lowercase().ends_with(".exe"));
    let (installer_name, installer_url) = match exe_asset {
        Some(a) => (a.name.clone(), a.browser_download_url.clone()),
        None => (String::new(), String::new()),
    };
    let sha_name = format!("{installer_name}.sha256");
    let sha256_url = release
        .assets
        .iter()
        .find(|a| a.name.eq_ignore_ascii_case(&sha_name))
        .map(|a| a.browser_download_url.clone())
        .unwrap_or_default();
    let notes = release.body.unwrap_or_default();
    let expected_sha256 = extract_sha256_from_body(&notes);

    Ok(UpdateCheckResult {
        has_update: has_update && !installer_url.is_empty(),
        current_version: DISPLAY_VERSION.to_string(),
        latest_version,
        release_tag: release.tag_name,
        release_url: release.html_url,
        installer_url,
        installer_name,
        sha256_url,
        expected_sha256,
        notes,
    })
}

pub async fn download_verify_and_launch(
    installer_url: String,
    installer_name: String,
    sha256_url: String,
    expected_sha256: String,
) -> Result<String, String> {
    if !installer_url.starts_with("https://github.com/risumisra/Vayu-Desktop/") {
        return Err("Untrusted installer URL".to_string());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(120))
        .user_agent("Vayu-Desktop-Updater")
        .build()
        .map_err(|e| e.to_string())?;

    let mut target_hash = expected_sha256.trim().to_lowercase();
    if target_hash.len() != 64 && !sha256_url.is_empty() {
        let sidecar = client
            .get(&sha256_url)
            .send()
            .await
            .map_err(|e| e.to_string())?
            .text()
            .await
            .map_err(|e| e.to_string())?;
        target_hash = extract_sha256_from_body(&sidecar);
    }
    if target_hash.len() != 64 {
        return Err("Missing SHA-256 checksum for update verification".to_string());
    }

    let bytes = client
        .get(&installer_url)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .bytes()
        .await
        .map_err(|e| e.to_string())?;

    let actual_hash = hex::encode(Sha256::digest(&bytes)).to_lowercase();
    if actual_hash != target_hash {
        return Err("SHA-256 verification failed".to_string());
    }

    let update_dir = app_data_dir().join("updates");
    let _ = fs::create_dir_all(&update_dir);
    let safe_name = installer_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '.' || *c == '-' || *c == '_')
        .collect::<String>();
    let final_name = if safe_name.to_ascii_lowercase().ends_with(".exe") {
        safe_name
    } else {
        "Vayu-Setup.exe".to_string()
    };
    let installer_path = update_dir.join(final_name);
    fs::write(&installer_path, &bytes).map_err(|e| e.to_string())?;

    Command::new(&installer_path)
        .spawn()
        .map_err(|e| e.to_string())?;

    Ok(installer_path.to_string_lossy().to_string())
}
