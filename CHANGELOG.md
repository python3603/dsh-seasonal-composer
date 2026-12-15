# Changelog

## 1.2.0 (2026-12-14)

- Replaced all per-frame Canvas 2D `ctx.shadowBlur` and per-particle `createRadialGradient` calls with a pre-baked offscreen sprite cache (`drawImage` blit), cutting renderer frame cost dramatically with near-zero visual difference.
- Added 3 rendering performance presets (`省电 30fps · 1×` / `均衡 60fps · 1.5×` [default] / `高刷 120fps · 2×`) with automatic high-refresh-rate throttling (e.g., 165 Hz displays) and automatic low-FPS throttling when the window loses focus.
- Isolated the particle `<canvas>` onto its own GPU compositor layer (`translateZ(0)`, `will-change: transform`, `contain: layout style paint`) and debounced `ResizeObserver` callbacks via `requestAnimationFrame` to prevent `ResizeObserver loop` errors.
- Fixed settings popover top-edge clipping on centered new-session composers via viewport-aware auto-placement (`above` / `below` / `right` / `left` / `clamped`) using live layout measurement.

## 1.1.0 (2026-12-13)

- Expanded animation intensity control to 5 dynamic tiers (`微光 0.35×`, `轻柔 0.65×`, `标准 1.0×`, `浓郁 1.85×`, `盛典 2.85×`), scaling particle density, size, burst count, rim decoration richness, and border glow.
- Replaced default emoji season indicators with custom inline SVG season icons and redesigned the popover season selector into 2×2 cards showing hemisphere-aware meteorological month ranges and subtitles.
- Added package release metadata (`repository`, `homepage`, `bugs`, `publishConfig`), `screenshots.json`, preview assets, and bilingual documentation.

## 1.0.0 (2026-12-13)

- Initial release with meteorological four-season auto-switching (MAM/JJA/SON/DJF, Northern/Southern Hemisphere), 10 Gregorian and ICU Chinese lunar festivals, typing/send interactive bursts, top-rim decorations, and full DSH `0.2.x` / `0.3.x` compatibility.
