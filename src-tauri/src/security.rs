use crate::config::VayuConfig;
use sha2::{Digest, Sha256};
use uuid::Uuid;

pub fn hash_pin(pin: &str) -> String {
    let salt = Uuid::new_v4().simple().to_string();
    let mut hasher = Sha256::new();
    hasher.update(salt.as_bytes());
    hasher.update(b":");
    hasher.update(pin.as_bytes());
    let digest = hex::encode(hasher.finalize());
    format!("{salt}:{digest}")
}

pub fn verify_pin(pin: &str, stored_hash: &str) -> bool {
    if stored_hash.is_empty() || pin.is_empty() {
        return false;
    }
    let Some((salt, expected)) = stored_hash.split_once(':') else {
        return false;
    };
    let mut hasher = Sha256::new();
    hasher.update(salt.as_bytes());
    hasher.update(b":");
    hasher.update(pin.as_bytes());
    let actual = hex::encode(hasher.finalize());
    constant_time_eq(actual.as_bytes(), expected.as_bytes())
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

pub fn check_pin_collision(
    cfg: &VayuConfig,
    is_decoy: bool,
    chat_id: Option<&str>,
    candidate_pin: &str,
) -> bool {
    if is_decoy {
        if verify_pin(candidate_pin, &cfg.unified_real_pin_hash) {
            return true;
        }
        if let Some(cid) = chat_id {
            if let Some(h) = cfg.per_chat_real_pin_hashes.get(cid) {
                if verify_pin(candidate_pin, h) {
                    return true;
                }
            }
        }
        for h in cfg.per_chat_real_pin_hashes.values() {
            if verify_pin(candidate_pin, h) {
                return true;
            }
        }
        false
    } else {
        if verify_pin(candidate_pin, &cfg.unified_decoy_pin_hash) {
            return true;
        }
        if let Some(cid) = chat_id {
            if let Some(h) = cfg.per_chat_decoy_pin_hashes.get(cid) {
                if verify_pin(candidate_pin, h) {
                    return true;
                }
            }
        }
        for h in cfg.per_chat_decoy_pin_hashes.values() {
            if verify_pin(candidate_pin, h) {
                return true;
            }
        }
        false
    }
}

pub fn evaluate_pin(cfg: &VayuConfig, chat_id: &str, pin: &str) -> &'static str {
    if cfg.chat_lock_pin_mode == 1 {
        if let Some(real_hash) = cfg.per_chat_real_pin_hashes.get(chat_id) {
            if verify_pin(pin, real_hash) {
                return "real";
            }
        } else if verify_pin(pin, &cfg.unified_real_pin_hash) {
            return "real";
        }
        if cfg.enable_decoy_pin {
            if let Some(decoy_hash) = cfg.per_chat_decoy_pin_hashes.get(chat_id) {
                if verify_pin(pin, decoy_hash) {
                    return "decoy";
                }
            } else if verify_pin(pin, &cfg.unified_decoy_pin_hash) {
                return "decoy";
            }
        }
        "invalid"
    } else {
        if verify_pin(pin, &cfg.unified_real_pin_hash) {
            return "real";
        }
        if cfg.enable_decoy_pin && verify_pin(pin, &cfg.unified_decoy_pin_hash) {
            return "decoy";
        }
        "invalid"
    }
}
