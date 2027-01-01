# Vayu Desktop

Fast, private Windows Telegram client built with **Tauri v2 (Rust)** and **Telegram Web A**.

- **Display Version:** `03.02.48`
- **Website:** https://vayu.barbarik.dev
- **Channel:** https://t.me/vayugramofficial
- **Repository:** https://github.com/risumisra/Vayu-Desktop
- **License:** GNU GPL v3.0 or later ([LICENSE](LICENSE))

## Features

- **Pure Black AMOLED Default:** `#000000` canvas, `#0D0D10` grouped cards with symmetrical `16px` corners and `#19191D` hairline borders, persisted strictly in `%APPDATA%\Vayu\` so OS theme changes never reset it. Switch freely between Pure Black, Dark, Light, and custom wallpapers.
- **Windows-Native Navigation:** Custom frameless dark titlebar, system tray minimize-to-tray with instant native Windows Toast notifications, and a vertical left rail supporting `Icons & Text`, `Icons Only`, `Text Only`, and `Show Contacts Tab`.
- **Single-Chat Lock & Realistic Decoy Mode:** Windows Hello unlock with Vayu PIN fallback, Unified or Per-Chat PINs with collision guard, strict text-and-sticker Decoy View, empty Decoy profile tabs, stealth Hidden Chats, Win32 `WDA_EXCLUDEFROMCAPTURE` screen-capture shield, and automatic relock triggers (`Win+L`, tray hide, close, idle timeout, and `Ctrl+Shift+L`).
- **Deep-Settings Quiet View-Once Saving:** Disabled by default under `Vayu Preferences -> Privacy & Media / Advanced`. When enabled, exposes a top-right monochrome save button and `Save Quietly` context menu option saving directly to `%USERPROFILE%\Pictures\Vayu` or `%USERPROFILE%\Videos\Vayu`.
- **Cross-Platform Custom Emojis:** Supports the `https://vayu.barbarik.dev/e/<id>` entity protocol (`no_webpage = true`), Bio markdown emojis, and local Emoji Status.
- **Privacy & Local SQLite Storage:** Stay Offline, 3-mode Read Receipts, Pulse Online Scheduler, Hide Typing & Recording, Hide Story Views, Wrong-Chat Guard, Snooze Chats, Panic Mode, Plain Fonts, Protected Content options, Regex Message Filters, Anti-Delete & Edit History (`%APPDATA%\Vayu\vayu_history.db`), and Offline Chat Analytics.
- **Diagnostics & Updates:** Optional Anonymous Usage Stats (default ON, install ID + platform + version + coarse feature flags only), Crash Reports with local consent dialog (`Vayu Closed Unexpectedly`), and SHA-256 verified in-app updates from GitHub Releases.

## Keyboard Shortcuts

- `Ctrl+K`: Quick switcher
- `Ctrl+Shift+L`: Global Panic / Lock all chats
- `Esc`: Close modal or context menu

## Build From Source (Windows)

Required environment variables / GitHub Actions Secrets:

- `TELEGRAM_API_ID`
- `TELEGRAM_API_HASH`
- `VAYU_STATS_ENDPOINT` (optional)
- `VAYU_STATS_TOKEN` (optional)
- `VAYU_CRASH_ENDPOINT` (optional)

```powershell
npm install
npm run verify:compliance
npm run icons:generate
npm run typecheck:vayu
npm run prepare:frontend
npx tauri build --target x86_64-pc-windows-msvc --bundles nsis
npm run package:windows
```

## License

Vayu Desktop is free software released under the GNU General Public License v3.0 or later.
