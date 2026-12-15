import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import {
  getMeteorologicalSeason,
  getChineseLunarDate,
  isChineseNewYearEve,
  detectFestival,
  resolveActiveState,
} from "../src/calendar.mjs";
import { THEMES, SEASON_IDS, FESTIVAL_IDS } from "../src/themes.mjs";
import { DEFAULT_SETTINGS, INTENSITY_LEVELS, PERF_MODES, normalizeSettings, intensityProfile, perfProfile } from "../src/settings.mjs";
import { createSeasonalRenderer } from "../src/renderer.mjs";
import { computePopoverPlacement } from "../src/client-main.mjs";
import hostPlugin from "../lib/index.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function cnDate(iso) {
  return new Date(iso + "T12:00:00+08:00");
}

test("气象学四季边界：北半球与南半球精确切换", () => {
  // 北半球：MAM 春 / JJA 夏 / SON 秋 / DJF 冬
  assert.equal(getMeteorologicalSeason(cnDate("2024-02-29"), "north", "Asia/Shanghai"), "winter");
  assert.equal(getMeteorologicalSeason(cnDate("2026-02-28"), "north", "Asia/Shanghai"), "winter");
  assert.equal(getMeteorologicalSeason(cnDate("2026-03-01"), "north", "Asia/Shanghai"), "spring");
  assert.equal(getMeteorologicalSeason(cnDate("2026-05-31"), "north", "Asia/Shanghai"), "spring");
  assert.equal(getMeteorologicalSeason(cnDate("2026-06-01"), "north", "Asia/Shanghai"), "summer");
  assert.equal(getMeteorologicalSeason(cnDate("2026-08-31"), "north", "Asia/Shanghai"), "summer");
  assert.equal(getMeteorologicalSeason(cnDate("2026-09-01"), "north", "Asia/Shanghai"), "autumn");
  assert.equal(getMeteorologicalSeason(cnDate("2026-11-30"), "north", "Asia/Shanghai"), "autumn");
  assert.equal(getMeteorologicalSeason(cnDate("2026-12-01"), "north", "Asia/Shanghai"), "winter");
  assert.equal(getMeteorologicalSeason(cnDate("2026-12-13"), "north", "Asia/Shanghai"), "winter");

  // 南半球相反
  assert.equal(getMeteorologicalSeason(cnDate("2026-12-13"), "south", "Asia/Shanghai"), "summer");
  assert.equal(getMeteorologicalSeason(cnDate("2026-04-15"), "south", "Asia/Shanghai"), "autumn");
  assert.equal(getMeteorologicalSeason(cnDate("2026-07-15"), "south", "Asia/Shanghai"), "winter");
  assert.equal(getMeteorologicalSeason(cnDate("2026-10-15"), "south", "Asia/Shanghai"), "spring");
});

test("农历与公历 10 大节日精确触发（含大小月除夕与窗口边界）", () => {
  // 2025/2026 腊月廿九小月除夕
  assert.equal(isChineseNewYearEve(cnDate("2025-01-28")), true);
  assert.equal(isChineseNewYearEve(cnDate("2026-02-16")), true);
  assert.equal(detectFestival(cnDate("2026-02-16"), "Asia/Shanghai"), "spring-festival");
  assert.equal(detectFestival(cnDate("2026-02-17"), "Asia/Shanghai"), "spring-festival");
  assert.equal(detectFestival(cnDate("2026-02-23"), "Asia/Shanghai"), "spring-festival"); // 正月初七
  assert.equal(detectFestival(cnDate("2026-02-24"), "Asia/Shanghai"), null); // 正月初八结束

  // 2027 腊月三十大月除夕（2027-02-06 除夕，2027-02-07 春节）
  assert.equal(isChineseNewYearEve(cnDate("2027-02-05")), false);
  assert.equal(isChineseNewYearEve(cnDate("2027-02-06")), true);
  assert.equal(detectFestival(cnDate("2027-02-06"), "Asia/Shanghai"), "spring-festival");

  // 2026 其余农历节日
  assert.equal(detectFestival(cnDate("2026-03-03"), "Asia/Shanghai"), "lantern-festival"); // 元宵
  assert.equal(detectFestival(cnDate("2026-06-19"), "Asia/Shanghai"), "dragon-boat");      // 端午
  assert.equal(detectFestival(cnDate("2026-08-19"), "Asia/Shanghai"), "qixi");             // 七夕
  assert.equal(detectFestival(cnDate("2026-09-25"), "Asia/Shanghai"), "mid-autumn");       // 中秋

  // 公历节日
  assert.equal(detectFestival(cnDate("2026-12-23"), "Asia/Shanghai"), "christmas");
  assert.equal(detectFestival(cnDate("2026-12-25"), "Asia/Shanghai"), "christmas");
  assert.equal(detectFestival(cnDate("2026-12-27"), "Asia/Shanghai"), null);
  assert.equal(detectFestival(cnDate("2026-12-31"), "Asia/Shanghai"), "new-year");
  assert.equal(detectFestival(cnDate("2026-01-01"), "Asia/Shanghai"), "new-year");
  assert.equal(detectFestival(cnDate("2026-02-14"), "Asia/Shanghai"), "valentines");
  assert.equal(detectFestival(cnDate("2026-10-01"), "Asia/Shanghai"), "national-day");
  assert.equal(detectFestival(cnDate("2026-10-31"), "Asia/Shanghai"), "halloween");

  // 非节日日常日期（2026-12-13 为农历冬月初五）
  const dec13 = getChineseLunarDate(cnDate("2026-12-13"));
  assert.equal(dec13.month, 11);
  assert.equal(dec13.day, 5);
  assert.equal(detectFestival(cnDate("2026-12-13"), "Asia/Shanghai"), null);
});

test("resolveActiveState 优先级：手动预览 > 节日开关 > 气象季节", () => {
  const xmas = cnDate("2026-12-25");
  // 自动开启节日 -> 圣诞
  assert.equal(resolveActiveState({ ...DEFAULT_SETTINGS }, xmas, "Asia/Shanghai").activeId, "christmas");
  // 关闭节日 -> 回落气象冬季
  assert.equal(resolveActiveState({ ...DEFAULT_SETTINGS, festivals: false }, xmas, "Asia/Shanghai").activeId, "winter");
  // 手动覆盖 -> 春季
  const manual = resolveActiveState({ ...DEFAULT_SETTINGS, override: "spring" }, xmas, "Asia/Shanghai");
  assert.equal(manual.activeId, "spring");
  assert.equal(manual.source, "manual");
  // 非法 override 自动回落为 auto
  assert.equal(normalizeSettings({ override: "non-existent" }).override, "auto");
});

test("主题完整性：全部 4 季 + 10 节日均有完整深浅色配置，四季含矢量图标与南北半球月份", () => {
  const all = [...SEASON_IDS, ...FESTIVAL_IDS];
  assert.equal(all.length, 14);
  for (const id of all) {
    const t = THEMES[id];
    assert.ok(t, `missing theme ${id}`);
    assert.ok(t.colorsLight.length >= 3 && t.colorsDark.length >= 3);
    assert.ok(t.particleKinds.length >= 2);
  }
  for (const id of SEASON_IDS) {
    const s = THEMES[id];
    assert.equal(s.svgIcon, id);
    assert.ok(s.monthsNorth && s.monthsSouth);
    assert.match(s.label, /^[春夏秋冬]季$/);
  }
});

test("5 档动画强度动态范围：微光(0.35x) 到 盛典(2.85x) 严格递增", () => {
  assert.equal(INTENSITY_LEVELS.length, 5);
  for (let i = 1; i < INTENSITY_LEVELS.length; i += 1) {
    assert.ok(INTENSITY_LEVELS[i].mult > INTENSITY_LEVELS[i - 1].mult);
    assert.ok(INTENSITY_LEVELS[i].burstBoost > INTENSITY_LEVELS[i - 1].burstBoost);
    assert.ok(INTENSITY_LEVELS[i].glowBoost > INTENSITY_LEVELS[i - 1].glowBoost);
  }
  assert.equal(normalizeSettings({ intensity: "festive" }).intensity, "festive");
  assert.equal(normalizeSettings({ intensity: "whisper" }).intensity, "whisper");
  assert.ok(intensityProfile("festive").mult / intensityProfile("whisper").mult >= 8);
});

test("Canvas 渲染器挂载、打字/发送迸发与 dispose 100% 清理还原", () => {
  const listeners = new Map();
  let rafSeq = 0;
  const mockCtx = {
    setTransform() {}, clearRect() {}, save() {}, restore() {},
    translate() {}, rotate() {}, scale() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    arc() {}, ellipse() {}, rect() {}, fill() {}, stroke() {}, fillRect() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  const children = [];
  const doc = {
    hidden: false,
    defaultView: {
      devicePixelRatio: 2,
      getComputedStyle: () => ({ position: "static", borderTopLeftRadius: "18px" }),
      requestAnimationFrame: () => ++rafSeq,
      cancelAnimationFrame() {},
    },
    createElement(tag) {
      return {
        tagName: tag.toUpperCase(),
        style: {},
        attrs: {},
        parentNode: null,
        setAttribute(k, v) { this.attrs[k] = v; },
        getContext: () => mockCtx,
      };
    },
    addEventListener(k, fn) { listeners.set(k, fn); },
    removeEventListener(k) { listeners.delete(k); },
  };
  const card = {
    ownerDocument: doc,
    clientWidth: 680,
    clientHeight: 120,
    style: { position: "", boxShadow: "0 2px 4px rgba(0,0,0,.1)", borderColor: "" },
    getBoundingClientRect: () => ({ width: 680, height: 120 }),
    appendChild(el) { el.parentNode = card; children.push(el); },
    removeChild(el) {
      const idx = children.indexOf(el);
      if (idx >= 0) children.splice(idx, 1);
      el.parentNode = null;
    },
  };

  const r = createSeasonalRenderer(card, {
    theme: THEMES["spring-festival"],
    settings: { ...DEFAULT_SETTINGS },
    isDark: true,
    reducedMotion: false,
  });

  assert.equal(children.length, 1);
  assert.equal(children[0].attrs["data-dsc-part"], "canvas");
  assert.equal(children[0].style.pointerEvents, "none");
  assert.equal(children[0].style.transform, "translateZ(0)");
  assert.equal(children[0].style.willChange, "transform");
  assert.equal(card.style.position, "relative");

  const before = r.getStats().particleCount;
  r.triggerBurst("send");
  assert.ok(r.getStats().particleCount > before, "发送迸发应增加粒子数");
  assert.ok(r.getStats().fireworkCount > 0, "春节发送迸发应触发微烟花");

  r.dispose();
  assert.equal(children.length, 0, "dispose 必须移除 canvas");
  assert.equal(card.style.position, "", "dispose 必须还原 position");
  assert.equal(card.style.boxShadow, "0 2px 4px rgba(0,0,0,.1)", "dispose 必须还原 boxShadow");
  assert.equal(listeners.size, 0, "dispose 必须清理 visibilitychange 监听");
});

test("高性能引擎回归：零 shadowBlur 热路径、165Hz 屏幕自动限帧与 3 档性能配置", () => {
  assert.equal(PERF_MODES.length, 3);
  assert.equal(DEFAULT_SETTINGS.perfMode, "balanced");
  assert.equal(perfProfile("eco").fps, 30);
  assert.equal(perfProfile("balanced").fps, 60);
  assert.equal(perfProfile("ultra").fps, 120);
  assert.equal(normalizeSettings({ perfMode: "invalid" }).perfMode, "balanced");

  const rendererSrc = fs.readFileSync(path.join(rootDir, "src", "renderer.mjs"), "utf8");
  assert.equal(/\.shadowBlur\s*=/.test(rendererSrc), false, "渲染热路径严禁使用高开销 ctx.shadowBlur");

  // 模拟 165Hz 高刷屏连续 1 秒回调（165 次 rAF），验证均衡档稳定限帧在 ~60fps
  let pendingRaf = null;
  let rafId = 0;
  const mockCtx = {
    setTransform() {}, clearRect() {}, save() {}, restore() {}, drawImage() {},
    translate() {}, rotate() {}, scale() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    arc() {}, ellipse() {}, rect() {}, fill() {}, stroke() {}, fillRect() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  const win = {
    devicePixelRatio: 2,
    getComputedStyle: () => ({ position: "relative", borderTopLeftRadius: "16px" }),
    requestAnimationFrame(cb) { pendingRaf = cb; return ++rafId; },
    cancelAnimationFrame() { pendingRaf = null; },
    addEventListener() {},
    removeEventListener() {},
  };
  const doc = {
    hidden: false,
    hasFocus: () => true,
    defaultView: win,
    createElement: () => ({ style: {}, setAttribute() {}, getContext: () => mockCtx }),
    addEventListener() {},
    removeEventListener() {},
  };
  const card = {
    ownerDocument: doc,
    clientWidth: 680,
    clientHeight: 110,
    style: { position: "relative", boxShadow: "", borderColor: "" },
    getBoundingClientRect: () => ({ width: 680, height: 110 }),
    appendChild() {},
    removeChild() {},
  };

  const r = createSeasonalRenderer(card, {
    theme: THEMES.winter,
    settings: { ...DEFAULT_SETTINGS, intensity: "festive", perfMode: "balanced" },
    isDark: true,
  });
  assert.equal(r.getStats().dpr, 1.5, "均衡档在高分屏应将 DPR 上限钳制在 1.5");

  for (let i = 0; i < 165; i += 1) {
    if (pendingRaf) {
      const fn = pendingRaf;
      pendingRaf = null;
      fn(1000 + i * (1000 / 165));
    }
  }
  const frames60 = r.getStats().renderedFrames;
  assert.ok(frames60 >= 50 && frames60 <= 68, `165Hz 下均衡档 1s 渲染帧数应在 50~68，实得 ${frames60}`);

  r.update({ settings: { ...DEFAULT_SETTINGS, intensity: "festive", perfMode: "eco" } });
  assert.equal(r.getStats().dpr, 1, "省电档 DPR 上限应为 1");
  r.dispose();
});

test("设置弹窗视口自适配定位：新会话居中输入框绝不被顶边裁切", () => {
  const pop = { width: 356, height: 580 };

  // 1. 常规会话底部输入框（1600×952）：完整向上展开
  const bottomChat = computePopoverPlacement(
    { left: 960, right: 1040, top: 880, bottom: 906 },
    pop,
    { width: 1600, height: 952 }
  );
  assert.equal(bottomChat.placement, "above");
  assert.ok(bottomChat.top >= 12);
  assert.ok(bottomChat.top + pop.height <= 952 - 12);

  // 2. 新会话居中输入框（1600×952，输入框在屏幕中部）：自动向右侧展开，绝不顶出屏幕
  const centeredNewChat = computePopoverPlacement(
    { left: 960, right: 1040, top: 530, bottom: 556 },
    pop,
    { width: 1600, height: 952 }
  );
  assert.equal(centeredNewChat.placement, "right");
  assert.ok(centeredNewChat.top >= 12, "顶部绝不能被裁切");
  assert.ok(centeredNewChat.top + pop.height <= 952 - 12, "底部绝不能被裁切");
  assert.ok(centeredNewChat.left >= 1040, "向右展开不应遮挡居中输入框主体");

  // 3. 较窄窗口居中输入框（860×720，右侧空间不够，自动向左展开）
  const narrowCentered = computePopoverPlacement(
    { left: 520, right: 600, top: 410, bottom: 436 },
    pop,
    { width: 860, height: 720 }
  );
  assert.equal(narrowCentered.placement, "left");
  assert.ok(narrowCentered.top >= 12 && narrowCentered.top + pop.height <= 720 - 12);

  // 4. 极矮小窗口（640×520）：强制安全钳制 + maxHeight 内部滚动
  const tinyWin = computePopoverPlacement(
    { left: 340, right: 420, top: 300, bottom: 326 },
    pop,
    { width: 640, height: 520 }
  );
  assert.equal(tinyWin.placement, "clamped");
  assert.equal(tinyWin.top, 12);
  assert.equal(tinyWin.maxHeight, 496);
});

test("DSH 0.3.0-rc.1 兼容契约：package.json、宿主静态审计与 client.js 加载器验证", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  assert.equal(pkg.type, "module");
  assert.equal(pkg.dsh.client.platform, "web");
  assert.equal(pkg.engines.dsh, undefined, "不写死 <0.3.0 的 engines.dsh 上限");
  assert.equal(pkg.peerDependencies, undefined, "不引入会触发宿主版本冲突的 peerDependencies");
  assert.ok(fs.existsSync(path.join(rootDir, pkg.dsh.bundle.patch)));

  // 验证宿主入口静态审计无告警
  const logs = [];
  hostPlugin.apply({ logger: () => ({ info: (m) => logs.push(m) }) });
  assert.equal(logs.length, 1);
  assert.match(logs[0], /静态核对通过/);

  // 在模拟 __ModuleLoader__ 沙箱中执行编译后的 lib/client.js
  const clientCode = fs.readFileSync(path.join(rootDir, "lib", "client.js"), "utf8");
  let loaded = null;
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(def) { loaded = def; },
      },
    },
    console,
    Intl,
    Date,
    Math,
    WeakSet,
    Set,
    Map,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  };
  vm.runInNewContext(clientCode, sandbox);
  assert.equal(loaded.id, "dsh-seasonal-composer");
  const mod = loaded.factory((name) => {
    if (name === "react") return { createElement: () => null, useRef: () => ({}), useState: () => [null, () => {}], useEffect: () => {}, useMemo: (f) => f() };
    if (name === "react-dom") return { createPortal: (x) => x };
    throw new Error("unexpected require: " + name);
  });
  assert.deepEqual(Array.from(mod.inject), ["slots"]);
  assert.equal(typeof mod.apply, "function");

  // 验证插槽注册调用
  let registered = null;
  mod.apply({
    slots: {
      inject(slotName, fn) {
        assert.equal(slotName, "conversation.input.right");
        return fn();
      },
      register(meta, Comp) {
        registered = { meta, Comp };
        return () => {};
      },
    },
  });
  assert.equal(registered.meta.id, "seasonal-composer");
  assert.equal(registered.meta.name, "conversation.input.right");
});
