/**
 * 插件设置读写与标准化（localStorage + 自定义广播事件，零外部依赖）
 */
import { THEMES } from "./themes.mjs";

export const SETTINGS_KEY = "dsh-seasonal-composer.settings.v1";
export const SETTINGS_EVENT = "dsh-seasonal-composer:settings-changed";

export const INTENSITY_LEVELS = [
  { id: "whisper", label: "微光", mult: 0.35, sizeBoost: 0.92, glowBoost: 0.72, burstBoost: 0.55, fwBoost: 0.50 },
  { id: "subtle",  label: "轻柔", mult: 0.65, sizeBoost: 0.96, glowBoost: 0.86, burstBoost: 0.78, fwBoost: 0.75 },
  { id: "normal",  label: "标准", mult: 1.00, sizeBoost: 1.00, glowBoost: 1.00, burstBoost: 1.00, fwBoost: 1.00 },
  { id: "rich",    label: "浓郁", mult: 1.85, sizeBoost: 1.10, glowBoost: 1.28, burstBoost: 1.65, fwBoost: 1.65 },
  { id: "festive", label: "盛典", mult: 2.85, sizeBoost: 1.22, glowBoost: 1.60, burstBoost: 2.50, fwBoost: 2.60 },
];

export const PERF_MODES = [
  { id: "eco",      label: "省电", fps: 30,  blurFps: 12, maxDpr: 1.0, hint: "30fps · 1×" },
  { id: "balanced", label: "均衡", fps: 60,  blurFps: 18, maxDpr: 1.5, hint: "60fps · 1.5×" },
  { id: "ultra",    label: "高刷", fps: 120, blurFps: 30, maxDpr: 2.0, hint: "120fps · 2×" },
];

export const LAYER_MODES = [
  { id: "under", label: "面板之下", zIndex: -1, hint: "不遮挡宿主任务/弹层面板" },
  { id: "over",  label: "前景飘落", zIndex: 3,  hint: "粒子可轻掠输入框前景" },
];

export const DEFAULT_SETTINGS = {
  enabled: true,
  override: "auto",       // "auto" | season id | festival id
  hemisphere: "north",    // "north" | "south"
  festivals: true,        // 是否在节日窗口自动启用节日特效
  intensity: "normal",    // "whisper" | "subtle" | "normal" | "rich" | "festive"
  perfMode: "balanced",   // "eco" | "balanced" | "ultra"
  layerMode: "under",     // "under" | "over"
  typingBurst: true,      // 打字 / 发送时的轻风迸发与吹雪互动
  pointerWind: true,      // 鼠标划过微风推力与点击雪脊/特效互动
  cardLayer: true,        // 卡片内霜层 / 四季角标底纹（打字融霜）
  rimDecor: true,         // 顶边特色装饰（动态累积雪脊 / 圣诞彩灯 / 春节灯笼 / 满月等）
  borderGlow: true,       // 输入框柔和季节氛围光边
  showPill: true,         // 在输入框右侧槽显示小巧季节状态徽章
};

const VALID_INTENSITIES = new Set(INTENSITY_LEVELS.map((x) => x.id));
const VALID_PERF_MODES = new Set(PERF_MODES.map((x) => x.id));
const VALID_LAYER_MODES = new Set(LAYER_MODES.map((x) => x.id));

export function normalizeSettings(input) {
  const src = input && typeof input === "object" ? input : {};
  const overrideRaw = typeof src.override === "string" ? src.override : "auto";
  const override = overrideRaw === "auto" || Object.prototype.hasOwnProperty.call(THEMES, overrideRaw)
    ? overrideRaw
    : "auto";
  return {
    enabled: src.enabled !== false,
    override,
    hemisphere: src.hemisphere === "south" ? "south" : "north",
    festivals: src.festivals !== false,
    intensity: VALID_INTENSITIES.has(src.intensity) ? src.intensity : "normal",
    perfMode: VALID_PERF_MODES.has(src.perfMode) ? src.perfMode : "balanced",
    layerMode: VALID_LAYER_MODES.has(src.layerMode) ? src.layerMode : "under",
    typingBurst: src.typingBurst !== false,
    pointerWind: src.pointerWind !== false,
    cardLayer: src.cardLayer !== false,
    rimDecor: src.rimDecor !== false,
    borderGlow: src.borderGlow !== false,
    showPill: src.showPill !== false,
  };
}

export function readSettings(storage) {
  try {
    const store = storage || (typeof window !== "undefined" ? window.localStorage : null);
    if (!store) return { ...DEFAULT_SETTINGS };
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function writeSettings(partial, storage) {
  const next = normalizeSettings({ ...readSettings(storage), ...(partial || {}) });
  try {
    const store = storage || (typeof window !== "undefined" ? window.localStorage : null);
    if (store) store.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    /* 隐私模式或只读环境静默容错 */
  }
  try {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
    }
  } catch {
    /* 忽略 */
  }
  return next;
}

export function intensityProfile(intensity) {
  for (let i = 0; i < INTENSITY_LEVELS.length; i += 1) {
    if (INTENSITY_LEVELS[i].id === intensity) return INTENSITY_LEVELS[i];
  }
  return INTENSITY_LEVELS[2];
}

export function intensityMultiplier(intensity) {
  return intensityProfile(intensity).mult;
}

export function perfProfile(perfMode) {
  for (let i = 0; i < PERF_MODES.length; i += 1) {
    if (PERF_MODES[i].id === perfMode) return PERF_MODES[i];
  }
  return PERF_MODES[1];
}

export function layerProfile(layerMode) {
  for (let i = 0; i < LAYER_MODES.length; i += 1) {
    if (LAYER_MODES[i].id === layerMode) return LAYER_MODES[i];
  }
  return LAYER_MODES[0];
}
