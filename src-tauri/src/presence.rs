use std::time::Duration;

pub fn idle_ms() -> u64 {
    #[cfg(target_os = "macos")]
    {
        return macos_idle_ms();
    }
    #[cfg(target_os = "windows")]
    {
        return windows_idle_ms();
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        0
    }
}

pub fn microphone_active() -> bool {
    #[cfg(target_os = "macos")]
    {
        return macos_microphone_active();
    }
    #[cfg(target_os = "windows")]
    {
        return windows_microphone_active();
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        false
    }
}

#[cfg(target_os = "macos")]
fn macos_idle_ms() -> u64 {
    const K_CG_EVENT_SOURCE_STATE_COMBINED_SESSION_STATE: u32 = 0;
    const K_CG_ANY_INPUT_EVENT_TYPE: u32 = 0xFFFF_FFFF;
    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGEventSourceSecondsSinceLastEventType(state_id: u32, event_type: u32) -> f64;
    }
    let seconds = unsafe {
        CGEventSourceSecondsSinceLastEventType(
            K_CG_EVENT_SOURCE_STATE_COMBINED_SESSION_STATE,
            K_CG_ANY_INPUT_EVENT_TYPE,
        )
    };
    if seconds.is_finite() && seconds > 0.0 {
        (seconds * 1000.0) as u64
    } else {
        0
    }
}

#[cfg(target_os = "macos")]
fn macos_microphone_active() -> bool {
    // Best-effort: treat a running default input device as an active call.
    // Manual "Im Gespräch" remains available if detection is unavailable.
    #[link(name = "CoreAudio", kind = "framework")]
    extern "C" {
        fn AudioObjectGetPropertyData(
            object_id: u32,
            address: *const AudioObjectPropertyAddress,
            qualifier_data_size: u32,
            qualifier_data: *const std::ffi::c_void,
            data_size: *mut u32,
            data: *mut std::ffi::c_void,
        ) -> i32;
    }

    #[repr(C)]
    struct AudioObjectPropertyAddress {
        selector: u32,
        scope: u32,
        element: u32,
    }

    const SYSTEM_OBJECT: u32 = 1;
    const DEFAULT_INPUT: u32 = u32::from_be_bytes(*b"dIn ");
    const SCOPE_GLOBAL: u32 = u32::from_be_bytes(*b"glob");
    const IS_RUNNING: u32 = u32::from_be_bytes(*b"gone");
    const ELEMENT_MAIN: u32 = 0;

    let default_input = AudioObjectPropertyAddress {
        selector: DEFAULT_INPUT,
        scope: SCOPE_GLOBAL,
        element: ELEMENT_MAIN,
    };
    let mut device_id: u32 = 0;
    let mut size = std::mem::size_of::<u32>() as u32;
    let status = unsafe {
        AudioObjectGetPropertyData(
            SYSTEM_OBJECT,
            &default_input,
            0,
            std::ptr::null(),
            &mut size,
            &mut device_id as *mut u32 as *mut std::ffi::c_void,
        )
    };
    if status != 0 || device_id == 0 {
        return false;
    }

    let running_address = AudioObjectPropertyAddress {
        selector: IS_RUNNING,
        scope: SCOPE_GLOBAL,
        element: ELEMENT_MAIN,
    };
    let mut running: u32 = 0;
    size = std::mem::size_of::<u32>() as u32;
    let status = unsafe {
        AudioObjectGetPropertyData(
            device_id,
            &running_address,
            0,
            std::ptr::null(),
            &mut size,
            &mut running as *mut u32 as *mut std::ffi::c_void,
        )
    };
    status == 0 && running != 0
}

#[cfg(target_os = "windows")]
fn windows_idle_ms() -> u64 {
    #[repr(C)]
    struct LastInputInfo {
        cb_size: u32,
        dw_time: u32,
    }
    #[link(name = "user32")]
    extern "system" {
        fn GetLastInputInfo(info: *mut LastInputInfo) -> i32;
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GetTickCount() -> u32;
    }
    let mut info = LastInputInfo {
        cb_size: std::mem::size_of::<LastInputInfo>() as u32,
        dw_time: 0,
    };
    let ok = unsafe { GetLastInputInfo(&mut info) };
    if ok == 0 {
        return 0;
    }
    let now = unsafe { GetTickCount() };
    now.wrapping_sub(info.dw_time) as u64
}

#[cfg(target_os = "windows")]
fn windows_microphone_active() -> bool {
    // Without a dedicated capture-session crate, Windows relies on the manual hold.
    // Idle reset still works through GetLastInputInfo.
    let _ = Duration::from_millis(0);
    false
}
