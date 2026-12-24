#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::io::Write;
use std::process::{Command, Stdio};
use base64::{engine::general_purpose::STANDARD, Engine as _};
use tauri::webview::{PermissionKind, PermissionResponse};
use tauri::{WebviewUrl, WebviewWindowBuilder};

const VOICE_SCRIPT: &str = include_str!("../../../tools/preview-voice.ps1");
const RECORDING_IDENTIFIER: &str = "com.speakalong.desktop.recording";

// Windows has no WebView speech voices on some installations. The existing
// desktop preview used a tiny PowerShell SAPI endpoint for that case; bundle
// the same script in the desktop app so word and sentence playback keep
// working offline without shipping an HTTP server.
#[tauri::command]
async fn preview_voice(
    text: String,
    rate: f64,
) -> Result<tauri::ipc::Response, String> {
    if text.trim().is_empty() || text.len() > 4000 {
        return Err("Voice text is empty or too long.".into());
    }
    let bytes = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<u8>, String> {
        let mut command = if cfg!(target_os = "windows") {
            Command::new("powershell.exe")
        } else {
            Command::new("pwsh")
        };
        // Pass the script in memory. This avoids writing a temp file and works
        // in locked-down Windows profiles where app cache directories may be
        // read-only.
        let utf16: Vec<u8> = VOICE_SCRIPT
            .encode_utf16()
            .flat_map(|unit| unit.to_le_bytes())
            .collect();
        let encoded = STANDARD.encode(utf16);
        command
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-EncodedCommand",
            ])
            .arg(encoded);
        let mut child = command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|error| error.to_string())?;
        let payload = serde_json::json!({ "text": text, "rate": rate });
        child
            .stdin
            .take()
            .ok_or("Could not write voice request.")?
            .write_all(payload.to_string().as_bytes())
            .map_err(|error| error.to_string())?;
        let output = child.wait_with_output().map_err(|error| error.to_string())?;
        if !output.status.success() {
            return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
        }
        if !output.stdout.starts_with(b"RIFF") {
            return Err("PowerShell returned no WAV data.".into());
        }
        Ok(output.stdout)
    })
    .await
    .map_err(|error| error.to_string())??;
    Ok(tauri::ipc::Response::new(bytes))
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![preview_voice])
        .setup(|app| {
            let recording = app.config().identifier == RECORDING_IDENTIFIER;
            let mut window = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::App("index.html".into()),
            )
            .title(if recording { "开口练 · 录音版" } else { "开口练 · Speak Along" })
            .inner_size(1280.0, 900.0)
            .min_inner_size(390.0, 600.0)
            .on_permission_request(move |webview, permission| match permission {
                PermissionKind::Microphone => {
                    let from_app = webview.url().is_ok_and(|url| {
                        url.scheme() == "https" && url.host_str() == Some("tauri.localhost")
                            && url.port().is_none()
                    });
                    if recording && from_app {
                        PermissionResponse::Default
                    } else {
                        PermissionResponse::Deny
                    }
                }
                PermissionKind::Camera => PermissionResponse::Deny,
                _ => PermissionResponse::Default,
            });
            if recording {
                window = window.use_https_scheme(true).initialization_script(
                    "if (location.origin === 'https://tauri.localhost') window.speakAlongRecording = true;",
                );
            }
            // Optional override for portable/test runs; normal installs use
            // Tauri's per-user app data directory.
            if let Ok(directory) = std::env::var("SPEAK_ALONG_WEBVIEW_DATA") {
                window = window.data_directory(std::path::PathBuf::from(directory));
            }
            window.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Speak Along");
}
