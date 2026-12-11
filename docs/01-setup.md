# 01 — Environment Setup and Scaffolding

> Tauri's own prerequisites page is the source of truth: https://v2.tauri.app/start/prerequisites/ . If anything below disagrees with it, follow Tauri's docs and note the change in `docs/DEV-LOG.md`.

## 1. Install the toolchain
**All platforms**
1. Node.js LTS and npm.
2. Rust via rustup (https://rustup.rs). Verify: `rustc --version`.
3. Tauri system dependencies for your OS (Windows: Microsoft C++ Build Tools + WebView2; macOS: Xcode CLT; Linux: webkit2gtk packages).
4. Android Studio. In **SDK Manager** install: Android SDK Platform, Platform-Tools, **NDK (Side by side)**, Build-Tools, Command-line Tools.
5. Add Rust Android targets:
```bash
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```
6. Environment variables (adjust paths):
```bash
# macOS / Linux (~/.zshrc or ~/.bashrc)
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"   # Linux: /opt/android-studio/jbr
export ANDROID_HOME="$HOME/Library/Android/sdk"                                  # Linux: $HOME/Android/Sdk
export NDK_HOME="$ANDROID_HOME/ndk/<installed-version>"
```
```powershell
# Windows (PowerShell, then restart terminal)
[System.Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
[System.Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LocalAppData\Android\Sdk", "User")
[System.Environment]::SetEnvironmentVariable("NDK_HOME", "$env:LocalAppData\Android\Sdk\ndk\<installed-version>", "User")
```
7. **iOS (only if you have a Mac):** Xcode, `rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios`, `brew install cocoapods`. A physical iPhone needs an Apple developer account. **Android first.**
8. Optional but recommended: **scrcpy** (mirror a phone to your laptop screen over USB, works offline). This is how judges will see the phone in prelims.

## 2. Create the project
```bash
npm create tauri-app@latest
#  Project name: tagalong
#  Identifier:   com.<yourchapter>.tagalong
#  Frontend:     TypeScript / JavaScript  ->  npm  ->  React  ->  TypeScript
cd tagalong
npm install
npm run tauri info          # confirms Rust, Node, Android SDK/NDK are detected
```

## 3. Initialize mobile
```bash
npm run tauri android init  # generates src-tauri/gen/android
npm run tauri android dev   # runs on emulator or USB-connected phone
```
Notes:
- Start an emulator in Android Studio (Device Manager) **or** plug in a phone with Developer options + USB debugging on.
- Keep the template's `vite.config.ts` handling of `TAURI_DEV_HOST`. It is what lets the phone reach the dev server.
- If a build says an asset such as `index.html` is not found, run `npm run build` once, then retry.
- If NDK errors appear, re-check `NDK_HOME` and run `npm run tauri android init` again.

## 4. Add dependencies
```bash
# frontend
npm i react-router-dom zustand zod date-fns clsx
npm i -D tailwindcss @tailwindcss/vite vitest @testing-library/react @testing-library/jest-dom jsdom eslint prettier typescript-eslint

# Tauri plugins (JS + Rust sides)
npm run tauri add sql             # then enable the "sqlite" feature on tauri-plugin-sql in src-tauri/Cargo.toml
npm run tauri add deep-link
npm run tauri add opener
npm run tauri add notification    # stretch: reminders
```
Rust crates (in `src-tauri/`): `serde`, `serde_json`, `thiserror`, `uuid` (v4), `chrono`. Stretch: `aes-gcm`, `argon2`.

Community share plugin (verify it still supports your Tauri version before adding; see `04-social-integration.md`): `tauri-plugin-sharesheet`.

## 5. Project scripts (Cursor creates these in Phase 0)
`package.json` must include:
```json
{
  "scripts": {
    "check": "tsc --noEmit && eslint . && vitest run && cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings && cargo test --manifest-path src-tauri/Cargo.toml",
    "android": "tauri android dev",
    "android:build": "tauri android build --apk"
  }
}
```

## 6. Release build for the competition
```bash
npm run tauri android build -- --apk
# Output: src-tauri/gen/android/app/build/outputs/apk/...
```
- Create a signing keystore (`keytool -genkey ...`), store it **outside** git, back it up, and sign the release APK so it installs cleanly. Tauri's Android distribution docs cover the Gradle signing config.
- Install on every demo phone: `adb install -r <apk>`.
- Do a clean install test: uninstall → install → first-run walkthrough → full demo path. Repeat weekly.

## 7. Git
```bash
git init && git add -A && git commit -m "chore: scaffold Tauri 2 + React app"
```
Use GitHub Projects (Kanban) for planning evidence. Branch per phase; merge only when "Definition of done" in `AGENTS.md` is met.

## 8. Supabase (only for sync and Join)

The app plans trips with no cloud project. Two phones sharing one trip need Supabase. Follow `docs/06-supabase-setup.md`: anonymous sign-in on, `supabase/schema.sql` run once, URL and publishable key in `.env`, then rebuild the APK. Do not put the secret key in the app.
