/**
 * dsh-seasonal-composer — DSH 客户端集成层
 *
 * 挂接 conversation.input.right 插槽，沿祖先定位当前会话的 [data-composer-card]，
 * 为输入框赋予气象学四季变换与节日彩蛋特效，并在组件卸载/HMR 时 100% 清理。
 */
import { resolveActiveState, getMeteorologicalSeason, detectFestival, getChineseLunarDate, isChineseNewYearEve, getSolarYmd } from "./calendar.mjs";
import { THEMES, SEASON_IDS, FESTIVAL_IDS, getThemeById } from "./themes.mjs";
import { DEFAULT_SETTINGS, INTENSITY_LEVELS, PERF_MODES, LAYER_MODES, SETTINGS_KEY, SETTINGS_EVENT, normalizeSettings, readSettings, writeSettings, intensityProfile, perfProfile, layerProfile } from "./settings.mjs";
import { createSeasonalRenderer } from "./renderer.mjs";

export const PACKAGE_ID = "dsh-seasonal-composer";
export const SLOT_NAME = "conversation.input.right";
export const SETTINGS_SLOT_NAME = "settings.section";
export const ENTRY_ID = "seasonal-composer";
export const STYLE_MARKER = PACKAGE_ID;

const activeCards = new WeakSet();

export const CSS = [
  "[data-dsc-card='1'] > :last-child:not([data-dsc-part]){z-index:1}",
  ".dsc-settings{display:flex;flex-direction:column;gap:10px;max-width:640px;color:var(--dsw-alias-label-pri,inherit);font:13px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif}",
  ".dsc-settings__head{display:flex;align-items:center;justify-content:space-between;gap:10px}",
  ".dsc-settings__title{font-size:15px;font-weight:650;display:flex;align-items:center;gap:7px}",
  ".dsc-settings__desc{font-size:12px;color:var(--dsw-alias-label-sec,inherit);opacity:.82}",
  ".dsc-settings__card{padding:11px 13px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.22));background:var(--dsw-alias-bg-sec,rgba(128,128,128,.05))}",
  ".dsc-pill{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.22));background:transparent;color:var(--dsw-alias-label-sec,inherit);font:500 12px/1 system-ui,-apple-system,'Segoe UI',sans-serif;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease,transform .12s ease;white-space:nowrap;user-select:none}",
  ".dsc-pill:hover{background:var(--dsw-alias-bg-hover,rgba(128,128,128,.12));color:var(--dsw-alias-label-pri,inherit)}",
  ".dsc-pill:active{transform:scale(.96)}",
  ".dsc-pill[data-off='1']{opacity:.52}",
  ".dsc-pill__icon{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;font-size:13px;line-height:1}",
  ".dsc-popover{position:fixed;z-index:2147483000;width:356px;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow-y:auto;overscroll-behavior:contain;padding:11px 13px;border-radius:14px;box-sizing:border-box;background:var(--dsw-alias-bg-base,#ffffff);color:var(--dsw-alias-label-pri,#18181b);border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.25));box-shadow:0 16px 40px rgba(0,0,0,.22);font:12.5px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;backdrop-filter:blur(10px)}",
  "body[data-ds-dark-theme] .dsc-popover{background:var(--dsw-alias-bg-base,#1f2128);color:var(--dsw-alias-label-pri,#f4f4f5);border-color:rgba(255,255,255,.12);box-shadow:0 18px 44px rgba(0,0,0,.48)}",
  ".dsc-pop__head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}",
  ".dsc-pop__title{font-size:13.5px;font-weight:650;display:flex;align-items:center;gap:6px}",
  ".dsc-pop__meta{font-size:11.5px;opacity:.76;margin-bottom:8px;padding:6px 8px;border-radius:8px;background:rgba(128,128,128,.08)}",
  ".dsc-pop__sec{margin:8px 0 5px;font-size:11px;font-weight:600;opacity:.68;letter-spacing:.02em;display:flex;align-items:center;justify-content:space-between}",
  ".dsc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}",
  ".dsc-season-card{display:flex;align-items:center;gap:8px;text-align:left;padding:6px 8px;border-radius:10px;border:1px solid rgba(128,128,128,.20);background:transparent;color:inherit;cursor:pointer;transition:background .14s ease,border-color .14s ease,transform .1s ease}",
  ".dsc-season-card:hover{background:rgba(128,128,128,.10)}",
  ".dsc-season-card:active{transform:scale(.98)}",
  ".dsc-season-card[data-active='1']{border-color:var(--dsc-card-accent,var(--dsc-accent,#3b82f6));background:color-mix(in srgb,var(--dsc-card-accent,var(--dsc-accent,#3b82f6)) 14%,transparent)}",
  ".dsc-season-card__ico{flex:none;width:26px;height:26px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--dsc-card-accent,#3b82f6) 14%,transparent);color:var(--dsc-card-accent,#3b82f6)}",
  ".dsc-season-card__txt{min-width:0;display:flex;flex-direction:column;gap:1px}",
  ".dsc-season-card__top{display:flex;align-items:baseline;gap:5px}",
  ".dsc-season-card__name{font-size:12.5px;font-weight:650;line-height:1.15}",
  ".dsc-season-card__mo{font-size:10.5px;opacity:.62;line-height:1}",
  ".dsc-season-card__sub{font-size:11px;opacity:.72;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".dsc-chip{display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:4px 7px;border-radius:8px;border:1px solid rgba(128,128,128,.22);background:transparent;color:inherit;font:12px/1.2 inherit;cursor:pointer;transition:background .12s ease,border-color .12s ease}",
  ".dsc-chip:hover{background:rgba(128,128,128,.12)}",
  ".dsc-chip[data-active='1']{border-color:var(--dsc-accent,#3b82f6);background:color-mix(in srgb,var(--dsc-accent,#3b82f6) 16%,transparent);font-weight:600}",
  ".dsc-chip--full{grid-column:1/-1;padding:5px 8px}",
  ".dsc-switches{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 8px;margin-top:8px}",
  ".dsc-switches label{display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12px}",
  ".dsc-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:7px}",
  ".dsc-seg{display:inline-flex;border:1px solid rgba(128,128,128,.24);border-radius:8px;overflow:hidden}",
  ".dsc-seg--5{width:100%;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));margin-top:4px}",
  ".dsc-seg button{border:0;background:transparent;color:inherit;padding:4px 7px;font:11.5px/1.2 inherit;cursor:pointer;transition:background .12s ease}",
  ".dsc-seg button:hover{background:rgba(128,128,128,.10)}",
  ".dsc-seg button[data-active='1']{background:color-mix(in srgb,var(--dsc-accent,#3b82f6) 22%,transparent);font-weight:650}",
  ".dsc-foot{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:10px;padding-top:7px;border-top:1px solid rgba(128,128,128,.16)}",
  ".dsc-btn{padding:4px 9px;border-radius:7px;border:1px solid rgba(128,128,128,.28);background:transparent;color:inherit;font:12px/1.3 inherit;cursor:pointer}",
  ".dsc-btn:hover{background:rgba(128,128,128,.12)}",
  ".dsc-tip{font-size:11px;opacity:.6;margin-top:5px}",
].join("\n");

export function installStyles(doc) {
  try {
    const d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || !d.head) return null;
    const existing = d.querySelector('style[data-plugin-css="' + STYLE_MARKER + '"]');
    if (existing) {
      existing.textContent = CSS;
      return existing;
    }
    const style = d.createElement("style");
    style.setAttribute("data-plugin-css", STYLE_MARKER);
    style.textContent = CSS;
    d.head.appendChild(style);
    return style;
  } catch {
    return null;
  }
}

export function parseRgbLuminance(colorStr) {
  if (typeof colorStr !== "string") return null;
  const m = colorStr.match(/rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i);
  if (!m) return null;
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return null;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * 深浅色主题检测：
 *   1. 当宿主定义了 --dsw-alias-label-pri / --dsw-label-pri 主题变量时，使用 0 尺寸隐藏探针读取
 *      计算后的 RGB 主文字亮度（主文字亮 => 深色主题），兼容任意换肤或壁纸插件；
 *   2. 否则回退到 body[data-ds-dark-theme]、.dark class 与系统 prefers-color-scheme。
 */
export function detectDarkTheme(doc) {
  try {
    const d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || !d.body) return false;
    const w = d.defaultView || (typeof window !== "undefined" ? window : null);

    if (w && typeof w.getComputedStyle === "function" && typeof d.createElement === "function") {
      const bodyStyle = w.getComputedStyle(d.body);
      const rootStyle = d.documentElement ? w.getComputedStyle(d.documentElement) : null;
      const hasVar = Boolean(
        (bodyStyle && typeof bodyStyle.getPropertyValue === "function" &&
          (bodyStyle.getPropertyValue("--dsw-alias-label-pri").trim() || bodyStyle.getPropertyValue("--dsw-label-pri").trim())) ||
        (rootStyle && typeof rootStyle.getPropertyValue === "function" &&
          (rootStyle.getPropertyValue("--dsw-alias-label-pri").trim() || rootStyle.getPropertyValue("--dsw-label-pri").trim()))
      );
      if (hasVar) {
        let probe = typeof d.querySelector === "function" ? d.querySelector('span[data-dsc-probe="theme"]') : null;
        if (!probe && typeof d.body.appendChild === "function") {
          probe = d.createElement("span");
          probe.setAttribute("data-dsc-probe", "theme");
          probe.setAttribute("aria-hidden", "true");
          probe.style.cssText =
            "position:fixed;left:-9999px;top:0;width:0;height:0;visibility:hidden;pointer-events:none;color:var(--dsw-alias-label-pri,var(--dsw-label-pri))";
          d.body.appendChild(probe);
        }
        if (probe) {
          const lum = parseRgbLuminance(w.getComputedStyle(probe).color);
          if (lum !== null) return lum > 0.5;
        }
      }
    }

    if (typeof d.body.hasAttribute === "function" && d.body.hasAttribute("data-ds-dark-theme")) return true;
    if (d.documentElement && d.documentElement.classList && d.documentElement.classList.contains("dark")) return true;
    if (d.body.classList && d.body.classList.contains("dark")) return true;
    return false;
  } catch {
    return false;
  }
}

export function readDraftLength(cardEl) {
  try {
    if (!cardEl || typeof cardEl.querySelector !== "function") return 0;
    const ta = cardEl.querySelector("textarea");
    if (ta && typeof ta.value === "string") return ta.value.length;
    const ce = cardEl.querySelector("[contenteditable='true']");
    if (ce) return (ce.textContent || "").trim().length;
    return 0;
  } catch {
    return 0;
  }
}

export function detectReducedMotion(win) {
  try {
    const w = win || (typeof window !== "undefined" ? window : null);
    return Boolean(w && typeof w.matchMedia === "function" && w.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch {
    return false;
  }
}

/**
 * 从插槽锚点向上查找所属输入框卡片，优先匹配官方 [data-composer-card] 锚点。
 */
export function findComposerCard(anchorEl) {
  if (!anchorEl) return null;
  let cur = anchorEl;
  let fallback = null;
  let depth = 0;
  while (cur && depth < 14) {
    if (typeof cur.getAttribute === "function" && cur.getAttribute("data-composer-card") !== null) {
      return cur;
    }
    if (!fallback && cur.classList && cur.classList.contains("dsw-specific-input-major")) {
      fallback = cur;
    }
    if (!fallback && typeof cur.querySelector === "function" && cur.querySelector("textarea, [contenteditable='true']")) {
      const tag = (cur.tagName || "").toLowerCase();
      if (tag === "form" || tag === "div" || tag === "section") {
        fallback = cur;
      }
    }
    cur = cur.parentElement;
    depth += 1;
  }
  return fallback;
}

/**
 * 视口自适配弹窗定位：
 *   - 常规底部输入框：向上完整展开（above）；
 *   - 靠顶输入框：向下完整展开（below）；
 *   - 新会话居中输入框：优先在右侧/左侧展开，既不被顶边裁切，也不遮挡输入框实时预览；
 *   - 极端窄/矮窗口：严格钳制在视口上下左右 12px 安全边界内并启用内部滚动。
 */
export function computePopoverPlacement(anchorRect, popSize, viewport) {
  const winW = (viewport && viewport.width) || 1200;
  const winH = (viewport && viewport.height) || 800;
  const margin = 12;
  const gap = 10;
  const popW = Math.min((popSize && popSize.width) || 356, Math.max(260, winW - margin * 2));
  const rawPopH = (popSize && popSize.height) || 580;
  const maxHeight = Math.max(220, winH - margin * 2);
  const effectiveH = Math.min(rawPopH, maxHeight);

  const defaultLeft = anchorRect
    ? anchorRect.right - popW
    : winW - popW - 24;
  let left = Math.max(margin, Math.min(winW - popW - margin, defaultLeft));
  let top;
  let placement = "above";

  if (!anchorRect) {
    top = Math.max(margin, winH - effectiveH - 80);
  } else {
    const spaceAbove = anchorRect.top - gap - margin;
    const spaceBelow = winH - anchorRect.bottom - gap - margin;

    if (spaceAbove >= effectiveH) {
      top = anchorRect.top - gap - effectiveH;
      placement = "above";
    } else if (spaceBelow >= effectiveH) {
      top = anchorRect.bottom + gap;
      placement = "below";
    } else {
      const spaceRight = winW - anchorRect.right - gap - margin;
      const spaceLeft = anchorRect.left - gap - margin;
      if (spaceRight >= popW) {
        left = anchorRect.right + gap;
        top = anchorRect.top - effectiveH * 0.5;
        placement = "right";
      } else if (spaceLeft >= popW) {
        left = anchorRect.left - gap - popW;
        top = anchorRect.top - effectiveH * 0.5;
        placement = "left";
      } else {
        top = anchorRect.top - gap - effectiveH;
        placement = "clamped";
      }
    }
  }

  top = Math.max(margin, Math.min(winH - effectiveH - margin, Math.round(top)));
  left = Math.max(margin, Math.min(winW - popW - margin, Math.round(left)));

  return {
    left,
    top,
    maxHeight: Math.round(maxHeight),
    placement,
  };
}

export function createSeasonalClient(React, ReactDOM) {
  /** 定制极简矢量四季图标（统一高清锐利，不受系统 emoji 字体差异影响） */
  function SeasonSvgIcon(props) {
    const kind = props.kind;
    const size = props.size || 15;
    const svgProps = {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.8",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
    };

    if (kind === "spring") {
      // 五瓣樱花
      return React.createElement(
        "svg",
        svgProps,
        React.createElement("path", { d: "M12 12c-1.8-2.6-2.4-6.2 0-8.2 2.4 2 1.8 5.6 0 8.2z", fill: "currentColor", fillOpacity: "0.22" }),
        React.createElement("path", { d: "M12 12c2.8-1.3 6.4-1.2 7.8 1.5-2.6 1.8-5.9.5-7.8-1.5z", fill: "currentColor", fillOpacity: "0.22" }),
        React.createElement("path", { d: "M12 12c2.1 2.3 3.2 5.8.9 8-2.4-1.3-2.1-5-.9-8z", fill: "currentColor", fillOpacity: "0.22" }),
        React.createElement("path", { d: "M12 12c-1.2 3-.9 6.7-3.3 7.6-1.9-2.2-.2-5.5 3.3-7.6z", fill: "currentColor", fillOpacity: "0.22" }),
        React.createElement("path", { d: "M12 12c-3.1-.4-6.4-2.1-6.5-5 2.8-.9 5.5 1.8 6.5 5z", fill: "currentColor", fillOpacity: "0.22" }),
        React.createElement("circle", { cx: "12", cy: "12", r: "1.8", fill: "currentColor", stroke: "none" })
      );
    }

    if (kind === "summer") {
      // 仲夏晴阳 + 海波微澜
      return React.createElement(
        "svg",
        svgProps,
        React.createElement("circle", { cx: "12", cy: "10", r: "4", fill: "currentColor", fillOpacity: "0.22" }),
        React.createElement("path", { d: "M12 3v1.6M18.4 10H20M4 10h1.6M16.6 5.4l1.1-1.1M6.3 5.4L5.2 4.3" }),
        React.createElement("path", { d: "M3 17.5c2-1.4 4-1.4 6 0s4 1.4 6 0 4-1.4 6 0" }),
        React.createElement("path", { d: "M5 20.5c1.8-1.1 3.5-1.1 5.3 0s3.5 1.1 5.3 0 3.5-1.1 5.3 0", opacity: "0.65" })
      );
    }

    if (kind === "autumn") {
      // 精致枫叶
      return React.createElement(
        "svg",
        svgProps,
        React.createElement("path", {
          d: "M12 3l1.8 4.4 4.4-1.5-1.6 4.1 3.9 1.8-4.2 1.6.9 3.1-5.2-1.7-5.2 1.7.9-3.1-4.2-1.6 3.9-1.8-1.6-4.1 4.4 1.5L12 3z",
          fill: "currentColor",
          fillOpacity: "0.22",
        }),
        React.createElement("path", { d: "M12 14.5V21" })
      );
    }

    // winter: 六瓣冰晶雪花
    return React.createElement(
      "svg",
      svgProps,
      React.createElement("path", { d: "M12 2.5v19M3.8 7.25l16.4 9.5M20.2 7.25l-16.4 9.5" }),
      React.createElement("path", { d: "M9.8 4.8L12 6.8l2.2-2M9.8 19.2L12 17.2l2.2 2M5.2 10.4L7.7 9.5 7 6.8M18.8 13.6l-2.5.9.7 2.7M18.8 10.4l-2.5-.9.7-2.7M5.2 13.6l2.5.9-.7 2.7" })
    );
  }

  function renderThemeIcon(theme, size, color) {
    if (theme && theme.svgIcon) {
      return React.createElement(
        "span",
        { style: { display: "inline-flex", alignItems: "center", color: color || "currentColor" } },
        React.createElement(SeasonSvgIcon, { kind: theme.svgIcon, size: size || 15 })
      );
    }
    return React.createElement("span", { "aria-hidden": "true" }, theme ? theme.icon : "✨");
  }

  function SeasonalPopover(props) {
    const { anchorRect, anchorRef, settings, state, theme, isDark, onChange, onBurst, onReset, onClose } = props;
    const accent = isDark ? theme.accentDark : theme.accentLight;
    const curProf = intensityProfile(settings.intensity);
    const curPerf = perfProfile(settings.perfMode);
    const curLayer = layerProfile(settings.layerMode);
    const popRef = React.useRef(null);
    const useIsoLayoutEffect = React.useLayoutEffect || React.useEffect;

    const [layoutBox, setLayoutBox] = React.useState(function () {
      const vp = {
        width: typeof window !== "undefined" ? window.innerWidth : 1200,
        height: typeof window !== "undefined" ? window.innerHeight : 800,
      };
      return computePopoverPlacement(anchorRect, { width: 356, height: 580 }, vp);
    });

    useIsoLayoutEffect(function () {
      function syncPosition() {
        const vp = {
          width: typeof window !== "undefined" ? window.innerWidth : 1200,
          height: typeof window !== "undefined" ? window.innerHeight : 800,
        };
        const liveRect =
          anchorRef && anchorRef.current && typeof anchorRef.current.getBoundingClientRect === "function"
            ? anchorRef.current.getBoundingClientRect()
            : anchorRect;
        const el = popRef.current;
        const popSize = el
          ? {
              width: el.offsetWidth || 356,
              height: Math.min(el.scrollHeight || el.offsetHeight || 580, Math.max(220, vp.height - 24)),
            }
          : { width: 356, height: 580 };
        const next = computePopoverPlacement(liveRect, popSize, vp);
        setLayoutBox(function (prev) {
          if (
            prev.left === next.left &&
            prev.top === next.top &&
            prev.maxHeight === next.maxHeight &&
            prev.placement === next.placement
          ) {
            return prev;
          }
          return next;
        });
      }
      syncPosition();
      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("resize", syncPosition);
        return function () { window.removeEventListener("resize", syncPosition); };
      }
      return undefined;
    }, [anchorRect, anchorRef]);

    React.useEffect(function () {
      function onKey(e) {
        if (e.key === "Escape") onClose();
      }
      function onDocClick(e) {
        if (anchorRef && anchorRef.current && anchorRef.current.contains(e.target)) {
          return;
        }
        if (popRef.current && !popRef.current.contains(e.target)) {
          onClose();
        }
      }
      document.addEventListener("keydown", onKey);
      const timer = setTimeout(function () {
        document.addEventListener("mousedown", onDocClick);
      }, 0);
      return function () {
        clearTimeout(timer);
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("mousedown", onDocClick);
      };
    }, [onClose, anchorRef]);

    const seasonCards = SEASON_IDS.map(function (id) {
      const t = THEMES[id];
      const cardAccent = isDark ? t.accentDark : t.accentLight;
      const months = settings.hemisphere === "south" ? t.monthsSouth : t.monthsNorth;
      return React.createElement(
        "button",
        {
          key: id,
          type: "button",
          className: "dsc-season-card",
          "data-active": settings.override === id ? "1" : "0",
          style: { "--dsc-card-accent": cardAccent },
          onClick: function () { onChange({ override: id, enabled: true }); },
        },
        React.createElement(
          "span",
          { className: "dsc-season-card__ico" },
          React.createElement(SeasonSvgIcon, { kind: t.svgIcon, size: 17 })
        ),
        React.createElement(
          "span",
          { className: "dsc-season-card__txt" },
          React.createElement(
            "span",
            { className: "dsc-season-card__top" },
            React.createElement("span", { className: "dsc-season-card__name" }, t.label),
            React.createElement("span", { className: "dsc-season-card__mo" }, months)
          ),
          React.createElement("span", { className: "dsc-season-card__sub" }, t.subtitle)
        )
      );
    });

    const festivalButtons = FESTIVAL_IDS.map(function (id) {
      const t = THEMES[id];
      return React.createElement(
        "button",
        {
          key: id,
          type: "button",
          className: "dsc-chip",
          "data-active": settings.override === id ? "1" : "0",
          onClick: function () { onChange({ override: id, enabled: true }); },
        },
        t.icon + " " + t.label
      );
    });

    const intensityButtons = INTENSITY_LEVELS.map(function (lvl) {
      return React.createElement(
        "button",
        {
          key: lvl.id,
          type: "button",
          "data-active": settings.intensity === lvl.id ? "1" : "0",
          onClick: function () { onChange({ intensity: lvl.id, enabled: true }); },
        },
        lvl.label
      );
    });

    const metaText =
      state.solarLabel +
      (state.lunarLabel ? " · " + state.lunarLabel : "") +
      " · " +
      (state.hemisphere === "south" ? "南半球" : "北半球") +
      "气象" +
      THEMES[state.naturalSeason].label +
      " (" + state.seasonCode + ")" +
      (state.naturalFestival ? " · 今日节日：" + THEMES[state.naturalFestival].label : "");

    const content = React.createElement(
      "div",
      {
        ref: popRef,
        className: "dsc-popover",
        role: "dialog",
        "data-placement": layoutBox.placement,
        "aria-label": "四季与节日输入框彩蛋设置",
        style: {
          left: layoutBox.left + "px",
          top: layoutBox.top + "px",
          maxHeight: layoutBox.maxHeight + "px",
          "--dsc-accent": accent,
        },
      },
      React.createElement(
        "div",
        { className: "dsc-pop__head" },
        React.createElement(
          "div",
          { className: "dsc-pop__title" },
          renderThemeIcon(theme, 16, accent),
          React.createElement("span", null, theme.label + " · " + theme.subtitle)
        ),
        React.createElement(
          "button",
          { type: "button", className: "dsc-btn", onClick: onClose },
          "关闭"
        )
      ),
      React.createElement("div", { className: "dsc-pop__meta" }, metaText),
      React.createElement(
        "div",
        { className: "dsc-pop__sec" },
        React.createElement("span", null, "气象学四季（自动跟随 / 实时预览）"),
        React.createElement("span", null, settings.hemisphere === "south" ? "南半球" : "北半球")
      ),
      React.createElement(
        "div",
        { className: "dsc-grid" },
        React.createElement(
          "button",
          {
            type: "button",
            className: "dsc-chip dsc-chip--full",
            "data-active": settings.override === "auto" ? "1" : "0",
            onClick: function () { onChange({ override: "auto", enabled: true }); },
          },
          "🌐 自动跟随气象学日期与节日"
        ),
        seasonCards
      ),
      React.createElement("div", { className: "dsc-pop__sec" }, "节日限定特效预览（支持农历自动触发）"),
      React.createElement("div", { className: "dsc-grid" }, festivalButtons),
      React.createElement(
        "div",
        { className: "dsc-pop__sec" },
        React.createElement("span", null, "动画氛围强度（5 档动态范围）"),
        React.createElement("span", null, curProf.label + " · " + curProf.mult + "×")
      ),
      React.createElement("div", { className: "dsc-seg dsc-seg--5" }, intensityButtons),
      React.createElement(
        "div",
        { className: "dsc-row" },
        React.createElement("span", null, "渲染性能（" + curPerf.hint + "）"),
        React.createElement(
          "div",
          { className: "dsc-seg" },
          PERF_MODES.map(function (pm) {
            return React.createElement("button", {
              key: pm.id,
              type: "button",
              title: pm.hint,
              "data-active": settings.perfMode === pm.id ? "1" : "0",
              onClick: function () { onChange({ perfMode: pm.id }); },
            }, pm.label);
          })
        )
      ),
      React.createElement(
        "div",
        { className: "dsc-row" },
        React.createElement("span", null, "图层层级（" + curLayer.label + "）"),
        React.createElement(
          "div",
          { className: "dsc-seg" },
          LAYER_MODES.map(function (lm) {
            return React.createElement("button", {
              key: lm.id,
              type: "button",
              title: lm.hint,
              "data-active": settings.layerMode === lm.id ? "1" : "0",
              onClick: function () { onChange({ layerMode: lm.id }); },
            }, lm.label);
          })
        )
      ),
      React.createElement(
        "div",
        { className: "dsc-row" },
        React.createElement("span", null, "气象半球"),
        React.createElement(
          "div",
          { className: "dsc-seg" },
          React.createElement("button", {
            type: "button",
            "data-active": settings.hemisphere === "north" ? "1" : "0",
            onClick: function () { onChange({ hemisphere: "north" }); },
          }, "北半球"),
          React.createElement("button", {
            type: "button",
            "data-active": settings.hemisphere === "south" ? "1" : "0",
            onClick: function () { onChange({ hemisphere: "south" }); },
          }, "南半球")
        )
      ),
      React.createElement(
        "div",
        { className: "dsc-switches" },
        React.createElement("label", null,
          React.createElement("input", {
            type: "checkbox",
            checked: settings.enabled,
            onChange: function (e) { onChange({ enabled: e.target.checked }); },
          }),
          "启用彩蛋特效"
        ),
        React.createElement("label", null,
          React.createElement("input", {
            type: "checkbox",
            checked: settings.festivals,
            onChange: function (e) { onChange({ festivals: e.target.checked }); },
          }),
          "自动节日特效"
        ),
        React.createElement("label", null,
          React.createElement("input", {
            type: "checkbox",
            checked: settings.typingBurst,
            onChange: function (e) { onChange({ typingBurst: e.target.checked }); },
          }),
          "打字融霜/发送吹雪"
        ),
        React.createElement("label", null,
          React.createElement("input", {
            type: "checkbox",
            checked: settings.pointerWind,
            onChange: function (e) { onChange({ pointerWind: e.target.checked }); },
          }),
          "鼠标微风/点击雕雪"
        ),
        React.createElement("label", null,
          React.createElement("input", {
            type: "checkbox",
            checked: settings.cardLayer,
            onChange: function (e) { onChange({ cardLayer: e.target.checked }); },
          }),
          "卡内霜层与底纹"
        ),
        React.createElement("label", null,
          React.createElement("input", {
            type: "checkbox",
            checked: settings.rimDecor,
            onChange: function (e) { onChange({ rimDecor: e.target.checked }); },
          }),
          "顶边雪脊与微装饰"
        ),
        React.createElement("label", null,
          React.createElement("input", {
            type: "checkbox",
            checked: settings.borderGlow,
            onChange: function (e) { onChange({ borderGlow: e.target.checked }); },
          }),
          "输入框氛围光边"
        ),
        React.createElement("label", null,
          React.createElement("input", {
            type: "checkbox",
            checked: settings.showPill,
            onChange: function (e) { onChange({ showPill: e.target.checked }); },
          }),
          "显示季节徽章"
        )
      ),
      React.createElement(
        "div",
        { className: "dsc-foot" },
        React.createElement("button", { type: "button", className: "dsc-btn", onClick: onBurst }, "试放一簇特效"),
        React.createElement("button", { type: "button", className: "dsc-btn", onClick: onReset }, "恢复默认")
      ),
      React.createElement("div", { className: "dsc-tip" }, "Alt + Shift + S 开关面板 · 划过吹散粒子 · 点击雪脊雕雪 · 发送吹飞积雪")
    );

    if (ReactDOM && typeof ReactDOM.createPortal === "function" && typeof document !== "undefined" && document.body) {
      return ReactDOM.createPortal(content, document.body);
    }
    return content;
  }

  function SeasonalComposerWidget() {
    const anchorRef = React.useRef(null);
    const rendererRef = React.useRef(null);
    const [settings, setSettings] = React.useState(function () { return readSettings(); });
    const [nowTick, setNowTick] = React.useState(function () { return Date.now(); });
    const [isDark, setIsDark] = React.useState(function () { return detectDarkTheme(); });
    const [open, setOpen] = React.useState(false);
    const [anchorRect, setAnchorRect] = React.useState(null);

    const state = React.useMemo(function () {
      return resolveActiveState(settings, new Date(nowTick));
    }, [settings, nowTick]);

    const theme = React.useMemo(function () {
      return getThemeById(state.activeId);
    }, [state.activeId]);

    React.useEffect(function () {
      function onSettingsChanged(e) {
        if (e && e.detail) setSettings(normalizeSettings(e.detail));
        else setSettings(readSettings());
      }
      function onHotkey(e) {
        if (e.altKey && e.shiftKey && (e.key === "S" || e.key === "s")) {
          e.preventDefault();
          setOpen(function (v) {
            if (!v && anchorRef.current && typeof anchorRef.current.getBoundingClientRect === "function") {
              setAnchorRect(anchorRef.current.getBoundingClientRect());
            }
            return !v;
          });
        }
      }
      window.addEventListener(SETTINGS_EVENT, onSettingsChanged);
      window.addEventListener("keydown", onHotkey);
      const clock = setInterval(function () { setNowTick(Date.now()); }, 600000);
      return function () {
        window.removeEventListener(SETTINGS_EVENT, onSettingsChanged);
        window.removeEventListener("keydown", onHotkey);
        clearInterval(clock);
      };
    }, []);

    React.useEffect(function () {
      if (typeof MutationObserver === "undefined" || !document.body) return undefined;
      const onThemeChange = function () { setIsDark(detectDarkTheme(document)); };
      const mo = new MutationObserver(onThemeChange);
      mo.observe(document.body, { attributes: true, attributeFilter: ["data-ds-dark-theme", "class", "style"] });
      if (document.documentElement) {
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
      }
      return function () { mo.disconnect(); };
    }, []);

    React.useEffect(function () {
      const anchor = anchorRef.current;
      const card = findComposerCard(anchor);
      if (!card || activeCards.has(card)) return undefined;

      activeCards.add(card);
      const renderer = createSeasonalRenderer(card, {
        theme: theme,
        settings: settings,
        isDark: isDark,
        reducedMotion: detectReducedMotion(window),
      });
      rendererRef.current = renderer;

      let lastTypeBurst = 0;
      function syncDraft() {
        renderer.notifyDraft(readDraftLength(card));
      }
      function onInput() {
        syncDraft();
        const now = Date.now();
        if (now - lastTypeBurst < 140) return;
        lastTypeBurst = now;
        renderer.triggerBurst("typing");
      }
      function onKeyDown(e) {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          renderer.triggerBurst("send");
          setTimeout(syncDraft, 80);
        }
      }
      function onKeyUp() {
        syncDraft();
      }

      card.addEventListener("input", onInput, { passive: true });
      card.addEventListener("keydown", onKeyDown, { passive: true });
      card.addEventListener("keyup", onKeyUp, { passive: true });

      return function () {
        card.removeEventListener("input", onInput);
        card.removeEventListener("keydown", onKeyDown);
        card.removeEventListener("keyup", onKeyUp);
        renderer.dispose();
        activeCards.delete(card);
        if (rendererRef.current === renderer) rendererRef.current = null;
      };
    }, []);

    React.useEffect(function () {
      if (!rendererRef.current) return;
      rendererRef.current.update({
        theme: theme,
        settings: settings,
        isDark: isDark,
        reducedMotion: detectReducedMotion(window),
      });
    }, [theme, settings, isDark]);

    function handleUpdate(partial) {
      setSettings(writeSettings(partial));
    }

    function handleTogglePopover() {
      if (!open && anchorRef.current && typeof anchorRef.current.getBoundingClientRect === "function") {
        setAnchorRect(anchorRef.current.getBoundingClientRect());
      }
      setOpen(function (v) { return !v; });
    }

    const accent = isDark ? theme.accentDark : theme.accentLight;
    const pillTitle =
      theme.label + "（" + theme.subtitle + "）· 点击切换四季/节日与动画氛围（Alt+Shift+S）";

    return React.createElement(
      "span",
      {
        ref: anchorRef,
        "data-dsc-part": "anchor",
        style: { display: "inline-flex", alignItems: "center" },
      },
      settings.showPill
        ? React.createElement(
            "button",
            {
              type: "button",
              className: "dsc-pill",
              title: pillTitle,
              "aria-label": pillTitle,
              "aria-expanded": open ? "true" : "false",
              "data-off": settings.enabled ? "0" : "1",
              onClick: handleTogglePopover,
            },
            React.createElement(
              "span",
              { className: "dsc-pill__icon" },
              renderThemeIcon(theme, 14, settings.enabled ? accent : "currentColor")
            ),
            React.createElement("span", null, settings.enabled ? theme.shortLabel : "彩蛋关")
          )
        : null,
      open
        ? React.createElement(SeasonalPopover, {
            anchorRect: anchorRect,
            anchorRef: anchorRef,
            settings: settings,
            state: state,
            theme: theme,
            isDark: isDark,
            onChange: handleUpdate,
            onBurst: function () {
              if (rendererRef.current) rendererRef.current.triggerBurst("send");
            },
            onReset: function () {
              setSettings(writeSettings(DEFAULT_SETTINGS));
            },
            onClose: function () { setOpen(false); },
          })
        : null
    );
  }

  /** 官方设置页（settings.section）：隐藏输入框徽章后依然有永久入口可调全部设置 */
  function SeasonalSettingsSection() {
    const [settings, setSettings] = React.useState(function () { return readSettings(); });
    const [isDark, setIsDark] = React.useState(function () { return detectDarkTheme(); });
    const state = React.useMemo(function () {
      return resolveActiveState(settings, new Date());
    }, [settings]);
    const theme = React.useMemo(function () {
      return getThemeById(state.activeId);
    }, [state.activeId]);

    React.useEffect(function () {
      function onSettingsChanged(e) {
        if (e && e.detail) setSettings(normalizeSettings(e.detail));
        else setSettings(readSettings());
      }
      window.addEventListener(SETTINGS_EVENT, onSettingsChanged);
      return function () { window.removeEventListener(SETTINGS_EVENT, onSettingsChanged); };
    }, []);

    React.useEffect(function () {
      if (typeof MutationObserver === "undefined" || !document.body) return undefined;
      const onThemeChange = function () { setIsDark(detectDarkTheme(document)); };
      const mo = new MutationObserver(onThemeChange);
      mo.observe(document.body, { attributes: true, attributeFilter: ["data-ds-dark-theme", "class", "style"] });
      return function () { mo.disconnect(); };
    }, []);

    function onChange(partial) {
      setSettings(writeSettings(partial));
    }

    const accent = isDark ? theme.accentDark : theme.accentLight;
    const curProf = intensityProfile(settings.intensity);
    const curPerf = perfProfile(settings.perfMode);
    const curLayer = layerProfile(settings.layerMode);

    return React.createElement(
      "div",
      { className: "dsc-settings", style: { "--dsc-accent": accent } },
      React.createElement(
        "div",
        { className: "dsc-settings__head" },
        React.createElement(
          "div",
          { className: "dsc-settings__title" },
          renderThemeIcon(theme, 18, accent),
          React.createElement("span", null, "四季与节日输入框彩蛋")
        ),
        React.createElement(
          "button",
          { type: "button", className: "dsc-btn", onClick: function () { setSettings(writeSettings(DEFAULT_SETTINGS)); } },
          "恢复默认"
        )
      ),
      React.createElement(
        "div",
        { className: "dsc-settings__desc" },
        state.solarLabel + (state.lunarLabel ? " · " + state.lunarLabel : "") +
          " · 当前生效：" + theme.label + "（" + theme.subtitle + "）"
      ),
      React.createElement(
        "div",
        { className: "dsc-settings__card" },
        React.createElement("div", { className: "dsc-pop__sec", style: { marginTop: 0 } }, "季节与节日主题"),
        React.createElement(
          "div",
          { className: "dsc-grid" },
          React.createElement(
            "button",
            {
              type: "button",
              className: "dsc-chip dsc-chip--full",
              "data-active": settings.override === "auto" ? "1" : "0",
              onClick: function () { onChange({ override: "auto", enabled: true }); },
            },
            "自动跟随气象学日期与农历节日"
          ),
          SEASON_IDS.map(function (id) {
            const t = THEMES[id];
            const cardAccent = isDark ? t.accentDark : t.accentLight;
            const months = settings.hemisphere === "south" ? t.monthsSouth : t.monthsNorth;
            return React.createElement(
              "button",
              {
                key: id,
                type: "button",
                className: "dsc-season-card",
                "data-active": settings.override === id ? "1" : "0",
                style: { "--dsc-card-accent": cardAccent },
                onClick: function () { onChange({ override: id, enabled: true }); },
              },
              React.createElement("span", { className: "dsc-season-card__ico" }, React.createElement(SeasonSvgIcon, { kind: t.svgIcon, size: 17 })),
              React.createElement(
                "span",
                { className: "dsc-season-card__txt" },
                React.createElement(
                  "span",
                  { className: "dsc-season-card__top" },
                  React.createElement("span", { className: "dsc-season-card__name" }, t.label),
                  React.createElement("span", { className: "dsc-season-card__mo" }, months)
                ),
                React.createElement("span", { className: "dsc-season-card__sub" }, t.subtitle)
              )
            );
          }),
          FESTIVAL_IDS.map(function (id) {
            const t = THEMES[id];
            return React.createElement(
              "button",
              {
                key: id,
                type: "button",
                className: "dsc-chip",
                "data-active": settings.override === id ? "1" : "0",
                onClick: function () { onChange({ override: id, enabled: true }); },
              },
              t.icon + " " + t.label
            );
          })
        )
      ),
      React.createElement(
        "div",
        { className: "dsc-settings__card" },
        React.createElement(
          "div",
          { className: "dsc-pop__sec", style: { marginTop: 0 } },
          React.createElement("span", null, "动画氛围强度（5 档动态范围）"),
          React.createElement("span", null, curProf.label + " · " + curProf.mult + "×")
        ),
        React.createElement(
          "div",
          { className: "dsc-seg dsc-seg--5" },
          INTENSITY_LEVELS.map(function (lvl) {
            return React.createElement("button", {
              key: lvl.id,
              type: "button",
              "data-active": settings.intensity === lvl.id ? "1" : "0",
              onClick: function () { onChange({ intensity: lvl.id, enabled: true }); },
            }, lvl.label);
          })
        ),
        React.createElement(
          "div",
          { className: "dsc-row" },
          React.createElement("span", null, "渲染性能（" + curPerf.hint + "）"),
          React.createElement(
            "div",
            { className: "dsc-seg" },
            PERF_MODES.map(function (pm) {
              return React.createElement("button", {
                key: pm.id,
                type: "button",
                title: pm.hint,
                "data-active": settings.perfMode === pm.id ? "1" : "0",
                onClick: function () { onChange({ perfMode: pm.id }); },
              }, pm.label);
            })
          )
        ),
        React.createElement(
          "div",
          { className: "dsc-row" },
          React.createElement("span", null, "图层层级（" + curLayer.hint + "）"),
          React.createElement(
            "div",
            { className: "dsc-seg" },
            LAYER_MODES.map(function (lm) {
              return React.createElement("button", {
                key: lm.id,
                type: "button",
                title: lm.hint,
                "data-active": settings.layerMode === lm.id ? "1" : "0",
                onClick: function () { onChange({ layerMode: lm.id }); },
              }, lm.label);
            })
          )
        ),
        React.createElement(
          "div",
          { className: "dsc-row" },
          React.createElement("span", null, "气象半球"),
          React.createElement(
            "div",
            { className: "dsc-seg" },
            React.createElement("button", {
              type: "button",
              "data-active": settings.hemisphere === "north" ? "1" : "0",
              onClick: function () { onChange({ hemisphere: "north" }); },
            }, "北半球"),
            React.createElement("button", {
              type: "button",
              "data-active": settings.hemisphere === "south" ? "1" : "0",
              onClick: function () { onChange({ hemisphere: "south" }); },
            }, "南半球")
          )
        ),
        React.createElement(
          "div",
          { className: "dsc-switches" },
          [
            ["enabled", "启用彩蛋特效"],
            ["festivals", "自动节日特效"],
            ["typingBurst", "打字融霜/发送吹雪"],
            ["pointerWind", "鼠标微风/点击雕雪"],
            ["cardLayer", "卡内霜层与底纹"],
            ["rimDecor", "顶边雪脊与微装饰"],
            ["borderGlow", "输入框氛围光边"],
            ["showPill", "显示输入框季节徽章"],
          ].map(function (pair) {
            return React.createElement("label", { key: pair[0] },
              React.createElement("input", {
                type: "checkbox",
                checked: Boolean(settings[pair[0]]),
                onChange: function (e) {
                  const patch = {};
                  patch[pair[0]] = e.target.checked;
                  onChange(patch);
                },
              }),
              pair[1]
            );
          })
        )
      )
    );
  }

  const inject = ["slots"];

  function disposeHandle(handle) {
    return function () {
      if (typeof handle === "function") handle();
      else if (handle && typeof handle.dispose === "function") handle.dispose();
    };
  }

  function apply(ctx) {
    installStyles();
    try {
      if (!ctx || !ctx.slots || typeof ctx.slots.inject !== "function") return;
      const registerComposer = function () {
        return ctx.slots.inject(SLOT_NAME, function () {
          return ctx.slots.register(
            {
              name: SLOT_NAME,
              id: ENTRY_ID,
              order: 85,
              label: function () { return "Seasonal Composer"; },
            },
            function SeasonalComposerSlot(props) {
              return React.createElement(SeasonalComposerWidget, props);
            }
          );
        });
      };
      const registerSettings = function () {
        return ctx.slots.inject(SETTINGS_SLOT_NAME, function () {
          return ctx.slots.register(
            {
              name: SETTINGS_SLOT_NAME,
              id: ENTRY_ID,
              order: 85,
              label: "四季与节日彩蛋",
            },
            SeasonalSettingsSection
          );
        });
      };

      if (typeof ctx.effect === "function") {
        ctx.effect(function () { return disposeHandle(registerComposer()); }, "seasonal-composer: input slot");
        ctx.effect(function () { return disposeHandle(registerSettings()); }, "seasonal-composer: settings section");
      } else {
        registerComposer();
        registerSettings();
      }
    } catch (error) {
      try {
        console.error("[" + PACKAGE_ID + "] 插槽注册失败：", error);
      } catch {
        /* 静默容错 */
      }
    }
  }

  return {
    apply,
    inject,
    __internals: {
      PACKAGE_ID,
      SLOT_NAME,
      SETTINGS_SLOT_NAME,
      ENTRY_ID,
      CSS,
      THEMES,
      SEASON_IDS,
      FESTIVAL_IDS,
      DEFAULT_SETTINGS,
      INTENSITY_LEVELS,
      PERF_MODES,
      LAYER_MODES,
      SETTINGS_KEY,
      SETTINGS_EVENT,
      getSolarYmd,
      getChineseLunarDate,
      isChineseNewYearEve,
      getMeteorologicalSeason,
      detectFestival,
      resolveActiveState,
      getThemeById,
      normalizeSettings,
      readSettings,
      writeSettings,
      intensityProfile,
      perfProfile,
      layerProfile,
      computePopoverPlacement,
      parseRgbLuminance,
      readDraftLength,
      installStyles,
      detectDarkTheme,
      findComposerCard,
      createSeasonalRenderer,
      SeasonalComposerWidget,
      SeasonalSettingsSection,
      SeasonSvgIcon,
    },
  };
}
