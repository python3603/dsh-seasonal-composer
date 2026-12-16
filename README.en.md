<div align="center">

<img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/icon-256.png" width="108" height="108" alt="dsh-seasonal-composer icon" />

# ✦ dsh-seasonal-composer ✦

### Bring Meteorological Seasons & Festival Magic to Your DeepSeek Harness Composer

*Spring Blossoms · Summer Fireflies · Autumn Maples · Winter Snowdrifts · 10 Festive Editions*

[![npm version](https://img.shields.io/npm/v/dsh-seasonal-composer?color=38bdf8&style=flat-square)](https://www.npmjs.com/package/dsh-seasonal-composer)
[![License: MIT](https://img.shields.io/badge/License-MIT-f472b6?style=flat-square)](./LICENSE)
[![DSH Compatibility](https://img.shields.io/badge/DSH-0.2.x%20%7C%200.3.x-fb923c?style=flat-square)](https://github.com/python3603/dsh-seasonal-composer)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-22c55e?style=flat-square)](./package.json)

**English** · [简体中文](./README.md) · [Changelog](./CHANGELOG.md)

</div>

---

> Your chat composer doesn't have to be just a static rectangle during long coding and research sessions.
>
> **dsh-seasonal-composer** follows the **meteorological four-season calendar (MAM / JJA / SON / DJF)** and the built-in **ICU Chinese lunar calendar** to dress the DeepSeek Harness (DSH) composer with subtle particles, seasonal top-rim accents, and 10 festival themes. Characters stir gentle breezes as you type, sending a message sparks a themed burst, and pressing `Alt + Shift + S` lets you preview any season or holiday on demand.

---

## 🎆 Live Previews

<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-winter.png?v=1.3.0" alt="Winter dynamic snow ridge and corner frost" />
      <br />
      <sub><b>❄️ Winter · Frost & Snow</b> — Dynamic snow ridge, corner frost crystals, and non-occluding snowfall</sub>
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-spring.png?v=1.3.0" alt="Spring cherry blossoms and corner petals" />
      <br />
      <sub><b>🌸 Spring · Blossom Breeze</b> — Drifting sakura petals, fresh sprout sparkles, and inner-corner blossoms</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-spring-festival.png?v=1.3.0" alt="Spring Festival lanterns and fireworks" />
      <br />
      <sub><b>🏮 Spring Festival</b> — Swaying red-gold lanterns with pointer wind response and festive fireworks</sub>
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-christmas.png?v=1.3.0" alt="Christmas string lights, snow ridge, and frost" />
      <br />
      <sub><b>🎄 Christmas · Winter Lights</b> — Breathing vintage string lights over dynamic snowdrifts and frost</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="31%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-panel.png?v=1.3.0" alt="Quick control popover panel" />
      <br />
      <sub><b>🎛️ Control Popover (v1.3)</b> — SVG season cards, 10 festivals, performance tiers, layer mode & physics switches</sub>
    </td>
    <td align="center" width="69%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-settings.png?v=1.3.0" alt="Official DSH Settings integration" />
      <br />
      <sub><b>⚙️ Official DSH Settings</b> — Native <code>settings.section</code> page synced in real time even when the badge is hidden</sub>
    </td>
  </tr>
</table>

---

## 🌸 Meteorological Seasons (North & South Hemisphere)

Switches automatically by meteorological seasons, with one-click Northern / Southern Hemisphere support:

| Season | Months (North / South) | Theme | Composer Atmosphere |
| :---: | :---: | :---: | :--- |
| 🌸 **Spring** | `Mar–May` (MAM) / `Sep–Nov` | **Blossom Breeze** | Falling sakura petals, fresh sprout sparkles, soft pink border glow |
| ☀️ **Summer** | `Jun–Aug` (JJA) / `Dec–Feb` | **Midsummer Fireflies** | Breathing warm fireflies and sunlit sea bubbles with cool coastal glow |
| 🍁 **Autumn** | `Sep–Nov` (SON) / `Mar–May` | **Maple & Ginkgo** | Swaying five-lobed red maples and golden ginkgo leaves in warm amber light |
| ❄️ **Winter** | `Dec–Feb` (DJF) / `Jun–Aug` | **Frost & Snowfall** | Six-petal ice crystals with soft snow drifts and icy halo along the top rim |

---

## 🏮 10 Gregorian & Lunar Festivals

Powered by the built-in `Intl.DateTimeFormat("en-u-ca-chinese")` lunar engine (**zero external calendar dependencies**, excludes leap months, and accurately detects both 29-day and 30-day Lunar New Year's Eve):

| Festival | Active Window | Signature Effects & Rim Accents |
| :---: | :---: | :--- |
| 🏮 **Spring Festival** | Lunar Eve – Day 7 | Swaying red-gold lanterns on both corners, gilded rim glow, fireworks & gold confetti |
| 🎄 **Christmas** | Dec 23 – Dec 26 | Breathing vintage string lights draped across the top rim, snow & golden stars |
| 🏮 **Lantern Festival** | Lunar Jan 14 – 16 | Warm glowing sky lanterns drifting upward |
| 🌕 **Mid-Autumn Festival** | Lunar Aug 14 – 16 | Luminous full-moon halo and drifting golden osmanthus petals |
| 🎆 **New Year** | Dec 31 – Jan 2 | Champagne starlight and celebratory fireworks |
| 🎋 **Dragon Boat Festival** | Lunar May 4 – 6 | Drifting green bamboo leaves and emerald ripple sparks |
| 🌌 **Qixi Festival** | Lunar Jul 7 | Violet-pink Milky Way stardust and floating hearts |
| 💝 **Valentine's Day** | Feb 14 | Rose-gold floating hearts and petals |
| 🎇 **National Day** | Oct 1 – Oct 3 | Red-gold celebratory fireworks and stardust |
| 🎃 **Halloween** | Oct 30 – Nov 1 | Violet pumpkin glow, flapping mini bats, and playful ghosts |

---

## 🎚️ 5-Tier Dynamic Intensity & Controls

Scale particle density, size, burst magnitude, rim decoration fullness, and border glow together across 5 presets:

| Tier | Multiplier | Best For |
| :---: | :---: | :--- |
| **Whisper (`微光`)** | `0.35×` | Minimalist ambient hint during deep focus |
| **Subtle (`轻柔`)** | `0.65×` | Gentle everyday seasonal accompaniment |
| **Normal (`标准`)** | `1.00×` | Balanced default tuned for DSH light & dark themes |
| **Rich (`浓郁`)** | `1.85×` | Fuller petals, snowfall, and richer top-rim accents |
| **Festive (`盛典`)** | `2.85×` | Maximum holiday energy with lively fireworks & lights |

- **Interactive Physics & Dual-Layer Canvas (New in v1.3)**:
  - **Dynamic Snow Ridge & Inner Card Ambient Layer**: Falling snowflakes physically accumulate on a 64-bin heightfield ridge along the composer's top edge, paired with a pre-baked inner card layer (frost crystals in winter/Christmas, corner blossoms in spring, sunlit glints in summer, autumn leaves, and festival auras);
  - **Typing Frost-Melt & Send/Clear Gust**: Corner frost smoothly melts as you type and re-crystallizes when idle; sending a message or clearing the draft sweeps a wind gust across the snow ridge, blowing snow into drifting dust;
  - **Pointer Wind Field & Click-to-Sculpt**: Moving the pointer gently pushes nearby leaves, petals, and snow (and swings Spring Festival lanterns); clicking the top sky strip carves craters into the snow ridge or triggers localized fireworks/bursts.
- **Dual Control Surfaces (`Alt + Shift + S` Popover + Official `settings.section`)**: Available both via the `conversation.input.right` badge (with viewport-aware placement beside centered new-session composers) and in DSH's official Settings page so every option stays accessible even when the pill is hidden.
- **High-Performance & Non-Intrusive**:
  - Pre-baked offscreen sprite & card-layer caches eliminate all per-frame `ctx.shadowBlur` and per-particle radial gradients;
  - Built-in 3 rendering performance tiers (`Eco 30fps · 1×` / `Balanced 60fps · 1.5×` [default] / `Ultra 120fps · 2×`) and 2 layer modes (`Under Panels z-index:-1` [default] / `Foreground z-index:3`);
  - Automatic low-FPS throttle on window blur, and full pause when `document.hidden` or scrolled out of view (`IntersectionObserver`);
  - `--dsw-*` computed RGB luminance probe adapts cleanly to custom themes/wallpapers; GPU-isolated `<canvas>` (`pointer-events: none`) restores original DOM state cleanly on unmount/HMR;
  - Pure ESM (`type: "module"`), **zero runtime dependencies**, injects only `["slots"]`, verified on DSH `0.2.2-rc.5`, `0.3.0-rc.1`, and `0.3.0-rc.2`.

---

## 🚀 Installation

### Via npm (Recommended)

```bash
dsh plugin add dsh-seasonal-composer
```

> Note: pnpm skips versions published within the last 24 hours by default. To install a newly published release right away, pin the exact version:
> ```bash
> dsh plugin add dsh-seasonal-composer@1.3.0
> ```

### Via GitHub

```bash
dsh plugin add https://github.com/python3603/dsh-seasonal-composer
```

---

## 🛠️ Development & Testing

```bash
git clone https://github.com/python3603/dsh-seasonal-composer.git
cd dsh-seasonal-composer
npm run check
```

Open [`preview/preview.html`](./preview/preview.html) via any local static HTTP server to test every season, festival, intensity tier, and theme mode standalone.

---

## 📄 License

[MIT License](./LICENSE) © 2026 [python3603](https://github.com/python3603)
