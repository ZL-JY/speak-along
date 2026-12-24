# Speak Along Windows desktop

Tauri 2 wrapper around the same frontend in `../android/assets`.

## Build on Windows

Prerequisites:

1. Windows 10/11 x64, WebView2 Runtime (the NSIS installer embeds the bootstrapper);
2. Rust stable with a Windows linker (MSVC Build Tools is the usual route; a GNU toolchain also works with a matching MinGW linker);
3. Node.js 22+;
4. From `desktop/`: `npm install`.

| Edition | Command | Windows app name |
| --- | --- | --- |
| Standard | `npm run build` | Speak Along |
| Recording | `npm run build:recording` | Speak Along Recording |

Both commands build NSIS installers under
`src-tauri/target/release/bundle/nsis/` for the default Rust target.
The editions have separate app identifiers and data directories, so they can
be installed side by side. The recording edition opens an HTTPS WebView2
origin and uses the platform microphone prompt when the user starts recording.

The frontend is read directly from `../android/assets` via
`tauri.conf.json` → `build.frontendDist`; no separate frontend build is
needed. Rebuild the desktop app after changing reader/app assets.

Notes from the 1.24 build:

- Tauri/Rust command-line tools can fail with paths containing Chinese
  characters or spaces on some Windows GNU toolchains. Map the project to a
  temporary drive letter (for example `subst X: "<project>"`) and build from
  `X:\desktop` without changing the source layout.
- `src-tauri/src/main.rs` embeds `tools/preview-voice.ps1`, so that script must
  be present at build time.
- The installer is not code-signed. Sign with a Windows code-signing
  certificate before wider public distribution.
- `SPEAK_ALONG_WEBVIEW_DATA` is an optional test-only override for the
  WebView2 data directory; normal installs use the per-user app data folder.
- The build was verified with Tauri 2.13.1, Rust 1.100.1, and NSIS via the
  Tauri CLI. `Cargo.lock` and `package-lock.json` are committed.
