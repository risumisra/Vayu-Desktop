# Vayu Desktop

Fast, private **native C++ / Qt6** Windows desktop client for Telegram.

- **Display Version:** `03.02.48`
- **Website:** https://vayu.barbarik.dev
- **Channel:** https://t.me/vayugramofficial
- **Repository:** https://github.com/risumisra/Vayu-Desktop
- **License:** GNU GPL v3.0 or later ([LICENSE](LICENSE))

## Architecture

Vayu Desktop is built directly as a native **C++ / Qt6** Windows x64 application (`tdesktop` architecture), with zero webview wrappers or bolted-on overlays:

- **Native UI & Settings:** Every menu, chat list, message bubble, context menu, media viewer, and preference screen renders natively in Qt6.
- **Pure Black AMOLED Theme:** `#000000` canvas, `#0D0D10` grouped cards with `#19191D` borders and `#18181C` inner dividers, `#121215` incoming bubbles, `#242429` outgoing bubbles, and `#FFFFFF` monochrome accents (`native/vayu_theme.tdesktop-theme`).
- **Privacy & Ghost Mode:** Native Ghost Mode (read receipt modes, stay offline, hide typing/recording, hide story views), SQLite Anti-Delete & Edit History, restricted content (`noforwards`) controls, regex message filters, TTL/secret media saving, and Win32 `WDA_EXCLUDEFROMCAPTURE` capture protection.
- **Vayu Native Modules (`native/vayu/`):**
  - Cross-platform custom emoji protocol (`https://vayu.barbarik.dev/e/<id>`, `no_webpage = true`, bio markdown)
  - Anonymous Usage Stats (`platform: "windows"`, build-time secrets only)
  - Crash Reporter (`vayu_last_crash.json`, `Vayu Closed Unexpectedly` consent dialog)
  - GitHub Releases updater (`risumisra/Vayu-Desktop/releases/latest` with SHA-256 verification)

## Build Secrets

Set these under GitHub Actions Secrets:

- `TELEGRAM_API_ID`
- `TELEGRAM_API_HASH`
- `VAYU_STATS_ENDPOINT` (optional)
- `VAYU_STATS_TOKEN` (optional)
- `VAYU_CRASH_ENDPOINT` (optional)

## License

Vayu Desktop is free software licensed under the GNU General Public License v3.0 or later.
