# Vayu Desktop Design System

## Brand & Compliance
- Display Name: `Vayu`
- Display Version: `03.02.48` (SemVer `3.2.48` for Cargo and Tauri manifests)
- MTProto Protocol Baseline: `13.2.2`
- Footer Text: `Vayu 03.02.48`
- License: GNU GPL v3.0 or later

## Color Tokens

### Pure Black AMOLED (First-Launch Default, `themeMode = 2`)
| Token | Hex | Usage |
| --- | --- | --- |
| `--vayu-canvas` | `#000000` | Outer canvas, chat list, action bar, default wallpaper |
| `--vayu-card` | `#0D0D10` | Grouped settings cards, dialogs, composer panel |
| `--vayu-card-border` | `#19191D` | Card outer hairline stroke (`1px`) |
| `--vayu-divider` | `#18181C` | Indented inner row dividers |
| `--vayu-bubble-in` | `#121215` | Incoming message bubble (`1px` border `#222226`) |
| `--vayu-bubble-out` | `#242429` | Outgoing message bubble (`1px` border `#38383F`) |
| `--vayu-service-pill` | `#141418` | Date pills, service pills, media timestamp pills |
| `--vayu-surface-elevated` | `#161619` | Pinned top panel, scroll-to-bottom button |
| `--vayu-reply-bg` | `#1B1B20` | Reply quote tint (left accent `#D4D4D8`) |
| `--vayu-reaction-bg` | `#18181B` | Unselected reaction pill |
| `--vayu-reaction-active` | `#2E2E34` | Selected reaction pill |
| `--vayu-pill-active` | `#24242A` | Active navigation rail capsule |
| `--vayu-track-off` | `#1A1A1E` | Switch track OFF |
| `--vayu-mono-track-off` | `#52525B` | Switch track OFF (mono accent) |
| `--vayu-text-primary` | `#F5F5F7` | Primary UI text |
| `--vayu-text-in` | `#F4F4F5` | Incoming bubble text |
| `--vayu-text-out` | `#FFFFFF` | Outgoing bubble text |
| `--vayu-text-bright` | `#D4D4D8` | Online dot, reply bar, verified badge background |
| `--vayu-read-tick` | `#E4E4E7` | Read double ticks, inline links |
| `--vayu-media-label` | `#A1A1AA` | Media preview labels |
| `--vayu-text-secondary` | `#8E8E93` | Section headers, subtitles, reply previews |
| `--vayu-text-muted` | `#71717A` | Unread/sent single ticks, clocks, inactive icons |
| `--vayu-mono-white` | `#FFFFFF` | Active icons/text, unread badges, slider active |
| `--vayu-mono-black` | `#000000` | Text/icons on white badges |

### Dark Mode (`themeMode = 1`)
- Base Background: `#0A0A0B`
- Elevated Surface: `#141416`
- Border: `#27272A`

### Light Mode (`themeMode = 0`)
- Standard day palette with zero Pure Black overrides.

### Accent Presets (`themeAccentPreset`)
- `0` Monochrome (default): `#F4F4F5` / `#FFFFFF`
- `1` Teal Dark: `#14B8A6`
- `2` Slate Dark: `#94A3B8`

## Typography
- Primary UI stack: `'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif`
- Monospace stack: `'Cascadia Code', 'Consolas', monospace`
- Window titlebar: `12px`, weight `500`, line-height `16px`
- Section header: `11px`, weight `600`, uppercase, letter-spacing `0.06em`
- Row title: `14px`, weight `500`, line-height `20px`
- Row subtitle: `12px`, weight `400`, line-height `17px`
- Navigation rail label: `11px`, weight `500`, line-height `14px`

## Spacing & Card Geometry
- Custom frameless titlebar height: `34px`
- Left navigation rail width:
  - Icons & Text (`0`): `76px`
  - Icons Only (`1`): `56px`
  - Text Only (`2`): `84px`
- Grouped settings card radius: symmetrical `16px` on top and bottom (`border-radius: 16px`)
- Grouped settings card border: `1px solid #19191D`
- Inner row padding: `12px 16px`
- Inner divider inset: `16px` left margin (`1px solid #18181C`)
- Grid gap between cards: `14px`
- Modal padding: `20px`

## Responsive Layout
- Desktop Wide (`>= 1200px`): Left rail + Chat list (`320px`) + Active chat + Profile/Info drawer (`320px`)
- Desktop Standard (`900px - 1199px`): Left rail + Chat list (`288px`) + Active chat + Overlay Profile/Info drawer
- Compact Window (`< 900px`): Left rail (`56px` icons-only fallback) + Single active pane with `Esc` back navigation
