#[cfg(windows)]
mod imp {
    use std::ffi::c_void;
    use std::sync::OnceLock;
    use tauri::{AppHandle, Emitter, WebviewWindow};
    use windows::core::HSTRING;
    use windows::Security::Credentials::UI::{
        UserConsentVerificationResult, UserConsentVerifier, UserConsentVerifierAvailability,
    };
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};
    use windows::Win32::System::RemoteDesktop::WTSRegisterSessionNotification;
    use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
    };

    const WM_WTSSESSION_CHANGE: u32 = 0x02B1;
    const WTS_SESSION_LOCK: u32 = 0x7;
    const NOTIFY_FOR_THIS_SESSION: u32 = 0;
    const SUBCLASS_ID: usize = 0x5641_5955;

    static APP_HANDLE: OnceLock<AppHandle> = OnceLock::new();

    unsafe extern "system" fn session_subclass_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
        _uid: usize,
        _ref_data: usize,
    ) -> LRESULT {
        if msg == WM_WTSSESSION_CHANGE && (wparam.0 as u32) == WTS_SESSION_LOCK {
            if let Some(app) = APP_HANDLE.get() {
                let _ = app.emit("vayu://session-lock", true);
            }
        }
        DefSubclassProc(hwnd, msg, wparam, lparam)
    }

    pub fn set_capture_shield(window: &WebviewWindow, enabled: bool) -> Result<(), String> {
        let raw_hwnd = window.hwnd().map_err(|e| e.to_string())?;
        let hwnd = HWND(raw_hwnd.0 as usize as *mut c_void);
        let affinity = if enabled {
            WDA_EXCLUDEFROMCAPTURE
        } else {
            WDA_NONE
        };
        unsafe {
            SetWindowDisplayAffinity(hwnd, affinity).map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn register_session_lock_listener(window: &WebviewWindow, app: AppHandle) -> Result<(), String> {
        let _ = APP_HANDLE.set(app);
        let raw_hwnd = window.hwnd().map_err(|e| e.to_string())?;
        let hwnd = HWND(raw_hwnd.0 as usize as *mut c_void);
        unsafe {
            let _ = WTSRegisterSessionNotification(hwnd, NOTIFY_FOR_THIS_SESSION);
            let _ = SetWindowSubclass(hwnd, Some(session_subclass_proc), SUBCLASS_ID, 0);
        }
        Ok(())
    }

    pub fn windows_hello_available() -> bool {
        let handle = std::thread::spawn(|| {
            unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            }
            let Ok(op) = UserConsentVerifier::CheckAvailabilityAsync() else {
                return false;
            };
            matches!(op.get(), Ok(UserConsentVerifierAvailability::Available))
        });
        handle.join().unwrap_or(false)
    }

    pub fn request_windows_hello(prompt: String) -> Result<bool, String> {
        let handle = std::thread::spawn(move || {
            unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            }
            let op = UserConsentVerifier::RequestVerificationAsync(&HSTRING::from(prompt))
                .map_err(|e| e.to_string())?;
            let result = op.get().map_err(|e| e.to_string())?;
            Ok(result == UserConsentVerificationResult::Verified)
        });
        handle.join().map_err(|_| "Windows Hello thread failed".to_string())?
    }
}

#[cfg(not(windows))]
mod imp {
    use tauri::{AppHandle, WebviewWindow};

    pub fn set_capture_shield(_window: &WebviewWindow, _enabled: bool) -> Result<(), String> {
        Ok(())
    }

    pub fn register_session_lock_listener(
        _window: &WebviewWindow,
        _app: AppHandle,
    ) -> Result<(), String> {
        Ok(())
    }

    pub fn windows_hello_available() -> bool {
        false
    }

    pub fn request_windows_hello(_prompt: String) -> Result<bool, String> {
        Ok(false)
    }
}

pub use imp::{
    register_session_lock_listener, request_windows_hello, set_capture_shield,
    windows_hello_available,
};
