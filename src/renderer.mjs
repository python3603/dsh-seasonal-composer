/**
 * 高性能双层 Canvas 2D 四季与节日特效渲染引擎（v1.3）
 *
 * 设计纪律：
 *   1. 双层架构：天空带画布（飘落粒子、动态雪脊高度场、彩灯/灯笼、烟花）+ 卡内底纹画布（离屏烘焙霜纹/花瓣/微光，支持打字融霜，零逐帧重绘开销）。
 *   2. 零逐帧 ctx.shadowBlur 与零逐帧径向渐变分配：发光粒子与晕光全部走离屏精灵缓存 drawImage。
 *   3. 物理互动：雪花落边自然累积雪脊、点击上沿雕出缺口溅雪、发送/清空一阵风横扫吹雪、鼠标划过微风推开粒子并晃动灯笼。
 *   4. 多重省电防抖：perfMode 30/60/120fps 限帧、失焦降频、document.hidden 停帧、IntersectionObserver 离屏停帧、GPU 独立合成层与 rAF 防回环 ResizeObserver。
 */
import { intensityProfile, perfProfile, layerProfile } from "./settings.mjs";
import { createSnowRidge, createFrostState, applyPointerWind } from "./physics.mjs";

const TOP_PAD = 82;
const SIDE_PAD = 26;
const BOTTOM_PAD = 18;
const SPRITE_CACHE_LIMIT = 96;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/* ──────────────── 离屏精灵缓存（彻底替代逐帧 shadowBlur 与渐变分配） ──────────────── */

function createSpriteCache(doc) {
  const map = new Map();

  function getOrBake(key, logicalSize, dpr, baker) {
    const existing = map.get(key);
    if (existing) return existing;
    if (!doc || typeof doc.createElement !== "function") return null;

    const c = doc.createElement("canvas");
    if (!c || typeof c.getContext !== "function") return null;
    const scale = clamp(dpr || 1, 1, 2);
    const px = Math.max(16, Math.ceil(logicalSize * scale));
    c.width = px;
    c.height = px;
    const sctx = c.getContext("2d");
    if (!sctx) return null;

    if (typeof sctx.setTransform === "function") {
      sctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    const half = logicalSize / 2;
    sctx.translate(half, half);
    baker(sctx, half);

    if (map.size >= SPRITE_CACHE_LIMIT) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
    const entry = { canvas: c, size: logicalSize };
    map.set(key, entry);
    return entry;
  }

  return {
    getSnowflake(color, isDark, dpr) {
      return getOrBake("sf|" + color + "|" + (isDark ? 1 : 0), 36, dpr, (sctx, half) => {
        const r = half * 0.62;
        const g = sctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.96);
        if (isDark) {
          g.addColorStop(0, "rgba(224, 242, 254, 0.42)");
          g.addColorStop(0.55, "rgba(186, 230, 253, 0.14)");
          g.addColorStop(1, "rgba(186, 230, 253, 0)");
        } else {
          g.addColorStop(0, "rgba(59, 130, 246, 0.22)");
          g.addColorStop(0.6, "rgba(147, 197, 253, 0.08)");
          g.addColorStop(1, "rgba(147, 197, 253, 0)");
        }
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.arc(0, 0, half * 0.96, 0, Math.PI * 2);
        sctx.fill();

        sctx.strokeStyle = color;
        sctx.lineWidth = Math.max(1.15, r * 0.17);
        sctx.lineCap = "round";
        sctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (i * Math.PI) / 3;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          sctx.moveTo(0, 0);
          sctx.lineTo(ca * r, sa * r);
          const bx = ca * r * 0.56;
          const by = sa * r * 0.56;
          const bl = r * 0.32;
          sctx.moveTo(bx, by);
          sctx.lineTo(bx + Math.cos(a + 0.55) * bl, by + Math.sin(a + 0.55) * bl);
          sctx.moveTo(bx, by);
          sctx.lineTo(bx + Math.cos(a - 0.55) * bl, by + Math.sin(a - 0.55) * bl);
        }
        sctx.stroke();
      });
    },

    getSnowdot(color, isDark, dpr) {
      return getOrBake("sd|" + color + "|" + (isDark ? 1 : 0), 28, dpr, (sctx, half) => {
        const g = sctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.95);
        g.addColorStop(0, isDark ? "#ffffff" : color);
        g.addColorStop(0.52, color);
        g.addColorStop(1, "rgba(255,255,255,0)");
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.arc(0, 0, half * 0.95, 0, Math.PI * 2);
        sctx.fill();
      });
    },

    getFirefly(color, dpr) {
      return getOrBake("ff|" + color, 40, dpr, (sctx, half) => {
        const g = sctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.96);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.26, color);
        g.addColorStop(0.62, "rgba(253, 224, 71, 0.22)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.arc(0, 0, half * 0.96, 0, Math.PI * 2);
        sctx.fill();
      });
    },

    getSparkle(color, dpr) {
      return getOrBake("sp|" + color, 32, dpr, (sctx, half) => {
        const g = sctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.92);
        g.addColorStop(0, color);
        g.addColorStop(0.35, color);
        g.addColorStop(1, "rgba(255,255,255,0)");
        sctx.save();
        sctx.globalAlpha = 0.42;
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.arc(0, 0, half * 0.92, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();

        const s = half * 0.68;
        sctx.fillStyle = color;
        sctx.beginPath();
        sctx.moveTo(0, -s);
        sctx.quadraticCurveTo(0, 0, s, 0);
        sctx.quadraticCurveTo(0, 0, 0, s);
        sctx.quadraticCurveTo(0, 0, -s, 0);
        sctx.quadraticCurveTo(0, 0, 0, -s);
        sctx.closePath();
        sctx.fill();
      });
    },

    getHeart(color, dpr) {
      return getOrBake("ht|" + color, 32, dpr, (sctx, half) => {
        const g = sctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.9);
        g.addColorStop(0, color);
        g.addColorStop(1, "rgba(255,255,255,0)");
        sctx.save();
        sctx.globalAlpha = 0.32;
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.arc(0, 0, half * 0.9, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();

        const s = half * 0.56;
        sctx.fillStyle = color;
        sctx.beginPath();
        sctx.moveTo(0, s * 0.85);
        sctx.bezierCurveTo(-s * 1.2, s * 0.1, -s * 1.05, -s * 0.85, 0, -s * 0.25);
        sctx.bezierCurveTo(s * 1.05, -s * 0.85, s * 1.2, s * 0.1, 0, s * 0.85);
        sctx.closePath();
        sctx.fill();
      });
    },

    getFireworkOrb(color, dpr) {
      return getOrBake("fw|" + color, 26, dpr, (sctx, half) => {
        const g = sctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.95);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.28, color);
        g.addColorStop(0.62, color);
        g.addColorStop(1, "rgba(255,255,255,0)");
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.arc(0, 0, half * 0.95, 0, Math.PI * 2);
        sctx.fill();
      });
    },

    getRadialHalo(tag, innerColor, midColor, outerColor, dpr) {
      return getOrBake("hl|" + tag, 48, dpr, (sctx, half) => {
        const g = sctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.96);
        g.addColorStop(0, innerColor);
        if (midColor) g.addColorStop(0.5, midColor);
        g.addColorStop(1, outerColor);
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.arc(0, 0, half * 0.96, 0, Math.PI * 2);
        sctx.fill();
      });
    },

    clear() {
      map.clear();
    },
  };
}

function blitSprite(ctx, sprite, x, y, drawSize) {
  if (!sprite || typeof ctx.drawImage !== "function") return false;
  const half = drawSize / 2;
  ctx.drawImage(sprite.canvas, x - half, y - half, drawSize, drawSize);
  return true;
}

/* ──────────────── 离屏烘焙卡内底纹层（冬日冰霜 / 四季角标 / 节日边晕） ──────────────── */

function drawFrostFern(ctx, x, y, angle, len, depth, strokeColor) {
  if (depth <= 0 || len < 3.5) return;
  const x2 = x + Math.cos(angle) * len;
  const y2 = y + Math.sin(angle) * len;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(0.55, depth * 0.45);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const midX = x + (x2 - x) * 0.56;
  const midY = y + (y2 - y) * 0.56;
  drawFrostFern(ctx, midX, midY, angle + 0.56, len * 0.54, depth - 1, strokeColor);
  drawFrostFern(ctx, midX, midY, angle - 0.56, len * 0.54, depth - 1, strokeColor);
  drawFrostFern(ctx, x2, y2, angle + 0.14, len * 0.62, depth - 1, strokeColor);
}

function drawCornerBlossom(ctx, cx, cy, r, petalColor, coreColor) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = petalColor;
  for (let i = 0; i < 5; i += 1) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.44, r * 0.28, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function bakeCardAmbientLayer(doc, theme, isDark, w, h, dpr) {
  if (!doc || typeof doc.createElement !== "function" || w < 40 || h < 24) return null;
  const c = doc.createElement("canvas");
  if (!c || typeof c.getContext !== "function") return null;
  const scale = clamp(dpr || 1, 1, 1.5);
  c.width = Math.max(40, Math.round(w * scale));
  c.height = Math.max(24, Math.round(h * scale));
  const bctx = c.getContext("2d");
  if (!bctx) return null;
  if (typeof bctx.setTransform === "function") {
    bctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  const accent = isDark ? theme.accentDark : theme.accentLight;
  const isFrostTheme = theme.id === "winter" || theme.id === "christmas";
  const isBlossomTheme = theme.id === "spring" || theme.id === "valentines";
  const isSummerTheme = theme.id === "summer" || theme.id === "dragon-boat";
  const isAutumnTheme = theme.id === "autumn" || theme.id === "mid-autumn";

  // 四角柔和氛围边晕（严格保留中央输入文字区通透明亮）
  const corners = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ];
  const haloR = Math.min(w * 0.32, Math.max(68, h * 0.92));

  if (isFrostTheme) {
    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      const g = bctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
      if (isDark) {
        g.addColorStop(0, "rgba(224, 242, 254, 0.32)");
        g.addColorStop(0.45, "rgba(186, 230, 253, 0.14)");
        g.addColorStop(1, "rgba(186, 230, 253, 0)");
      } else {
        g.addColorStop(0, "rgba(147, 197, 253, 0.34)");
        g.addColorStop(0.48, "rgba(191, 219, 254, 0.14)");
        g.addColorStop(1, "rgba(219, 234, 254, 0)");
      }
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, w, h);
    }
    // 顶部细微冰霜浸润带
    const topBand = bctx.createLinearGradient(0, 0, 0, Math.min(28, h * 0.34));
    topBand.addColorStop(0, isDark ? "rgba(224, 242, 254, 0.22)" : "rgba(147, 197, 253, 0.22)");
    topBand.addColorStop(1, "rgba(255, 255, 255, 0)");
    bctx.fillStyle = topBand;
    bctx.fillRect(0, 0, w, Math.min(28, h * 0.34));

    // 四角冰晶霜蕨纹
    const fernColor = isDark ? "rgba(224, 242, 254, 0.42)" : "rgba(59, 130, 246, 0.26)";
    bctx.lineCap = "round";
    drawFrostFern(bctx, 4, 4, 0.42, Math.min(30, h * 0.32), 3, fernColor);
    drawFrostFern(bctx, 18, 2, 0.92, Math.min(22, h * 0.24), 2, fernColor);
    drawFrostFern(bctx, w - 4, 4, Math.PI - 0.42, Math.min(30, h * 0.32), 3, fernColor);
    drawFrostFern(bctx, w - 18, 2, Math.PI - 0.92, Math.min(22, h * 0.24), 2, fernColor);
    drawFrostFern(bctx, 4, h - 4, -0.45, Math.min(24, h * 0.26), 2, fernColor);
    drawFrostFern(bctx, w - 4, h - 4, -Math.PI + 0.45, Math.min(24, h * 0.26), 2, fernColor);
  } else if (isBlossomTheme) {
    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      const g = bctx.createRadialGradient(cx, cy, 0, cx, cy, haloR * 0.9);
      g.addColorStop(0, isDark ? "rgba(244, 114, 182, 0.20)" : "rgba(244, 114, 182, 0.16)");
      g.addColorStop(1, "rgba(244, 114, 182, 0)");
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, w, h);
    }
    const pCol = isDark ? "rgba(251, 207, 232, 0.44)" : "rgba(236, 72, 153, 0.28)";
    const cCol = isDark ? "rgba(254, 240, 138, 0.65)" : "rgba(251, 191, 36, 0.6)";
    drawCornerBlossom(bctx, 16, 15, 7.5, pCol, cCol);
    drawCornerBlossom(bctx, 31, 9, 4.8, pCol, cCol);
    drawCornerBlossom(bctx, w - 16, 15, 7.2, pCol, cCol);
    drawCornerBlossom(bctx, w - 30, 10, 4.6, pCol, cCol);
  } else if (isSummerTheme) {
    const tint = theme.id === "dragon-boat"
      ? (isDark ? "rgba(52, 211, 153, 0.18)" : "rgba(16, 185, 129, 0.14)")
      : (isDark ? "rgba(250, 204, 21, 0.16)" : "rgba(56, 189, 248, 0.14)");
    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      const g = bctx.createRadialGradient(cx, cy, 0, cx, cy, haloR * 0.9);
      g.addColorStop(0, tint);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, w, h);
    }
    const glints = [[22, 16, 5], [40, 11, 3], [w - 24, 16, 5.5], [w - 42, 12, 3]];
    for (let i = 0; i < glints.length; i += 1) {
      const [gx, gy, gr] = glints[i];
      const gg = bctx.createRadialGradient(gx, gy, 0, gx, gy, gr * 2.2);
      gg.addColorStop(0, isDark ? "rgba(254, 249, 195, 0.45)" : "rgba(250, 204, 21, 0.30)");
      gg.addColorStop(1, "rgba(254, 249, 195, 0)");
      bctx.fillStyle = gg;
      bctx.beginPath();
      bctx.arc(gx, gy, gr * 2.2, 0, Math.PI * 2);
      bctx.fill();
    }
  } else if (isAutumnTheme) {
    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      const g = bctx.createRadialGradient(cx, cy, 0, cx, cy, haloR * 0.92);
      g.addColorStop(0, isDark ? "rgba(251, 146, 60, 0.22)" : "rgba(245, 158, 11, 0.16)");
      g.addColorStop(1, "rgba(251, 146, 60, 0)");
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, w, h);
    }
    bctx.fillStyle = isDark ? "rgba(251, 191, 36, 0.28)" : "rgba(217, 119, 6, 0.20)";
    const leaves = [[16, 14, 0.4], [w - 18, 14, -0.5]];
    for (let i = 0; i < leaves.length; i += 1) {
      bctx.save();
      bctx.translate(leaves[i][0], leaves[i][1]);
      bctx.rotate(leaves[i][2]);
      bctx.beginPath();
      bctx.moveTo(0, -7);
      bctx.quadraticCurveTo(8, -2, 6, 5);
      bctx.quadraticCurveTo(0, 8, -6, 5);
      bctx.quadraticCurveTo(-8, -2, 0, -7);
      bctx.fill();
      bctx.restore();
    }
  } else {
    // 其余节日（春节、元宵、元旦、七夕、国庆、万圣）：柔和四角节日气氛光晕
    bctx.save();
    bctx.globalAlpha = isDark ? 0.18 : 0.13;
    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      const g = bctx.createRadialGradient(cx, cy, 0, cx, cy, haloR * 0.85);
      g.addColorStop(0, accent);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, w, h);
    }
    bctx.restore();
  }

  return c;
}

/* ──────────────── 矢量粒子绘制函数（零 shadowBlur 热路径） ──────────────── */

function drawPetal(ctx, p) {
  const s = p.size;
  const flutter = 0.45 + 0.55 * Math.abs(Math.cos(p.phase * 1.4));
  ctx.scale(1, flutter);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.72);
  ctx.bezierCurveTo(s * 0.65, -s * 0.85, s * 0.88, s * 0.15, 0, s * 0.85);
  ctx.bezierCurveTo(-s * 0.88, s * 0.15, -s * 0.65, -s * 0.85, 0, -s * 0.72);
  ctx.fillStyle = p.color;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.18, -s * 0.68);
  ctx.lineTo(0, -s * 0.36);
  ctx.lineTo(s * 0.18, -s * 0.68);
  ctx.fillStyle = "rgba(255,255,255,0.38)";
  ctx.fill();
}

function drawSnowflake(ctx, p, isDark, glowBoost, sprites, dpr) {
  const drawSize = p.size * 2.15 * Math.min(1.22, 0.9 + 0.14 * glowBoost);
  if (blitSprite(ctx, sprites.getSnowflake(p.color, isDark, dpr), 0, 0, drawSize)) return;
  const r = p.size * 0.68;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = Math.max(0.85, r * 0.17);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(0, 0);
    ctx.lineTo(ca * r, sa * r);
    const bx = ca * r * 0.56;
    const by = sa * r * 0.56;
    const bl = r * 0.32;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.55) * bl, by + Math.sin(a + 0.55) * bl);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.55) * bl, by + Math.sin(a - 0.55) * bl);
  }
  ctx.stroke();
}

function drawSnowdot(ctx, p, isDark, sprites, dpr) {
  const drawSize = p.size * 1.5;
  if (blitSprite(ctx, sprites.getSnowdot(p.color, isDark, dpr), 0, 0, drawSize)) return;
  ctx.fillStyle = isDark ? "#ffffff" : p.color;
  ctx.beginPath();
  ctx.arc(0, 0, p.size * 0.38, 0, Math.PI * 2);
  ctx.fill();
}

function drawMaple(ctx, p) {
  const s = p.size * 0.62;
  const tilt = 0.52 + 0.48 * Math.abs(Math.cos(p.phase));
  ctx.scale(1, tilt);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.1);
  ctx.lineTo(s * 0.24, -s * 0.42);
  ctx.lineTo(s * 0.88, -s * 0.62);
  ctx.lineTo(s * 0.52, -s * 0.08);
  ctx.lineTo(s * 0.96, s * 0.24);
  ctx.lineTo(s * 0.32, s * 0.36);
  ctx.lineTo(s * 0.42, s * 0.72);
  ctx.lineTo(0, s * 0.52);
  ctx.lineTo(-s * 0.42, s * 0.72);
  ctx.lineTo(-s * 0.32, s * 0.36);
  ctx.lineTo(-s * 0.96, s * 0.24);
  ctx.lineTo(-s * 0.52, -s * 0.08);
  ctx.lineTo(-s * 0.88, -s * 0.62);
  ctx.lineTo(-s * 0.24, -s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.color;
  ctx.lineWidth = Math.max(0.8, s * 0.14);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.48);
  ctx.lineTo(0, s * 1.02);
  ctx.stroke();
}

function drawGinkgo(ctx, p) {
  const s = p.size * 0.65;
  const tilt = 0.55 + 0.45 * Math.abs(Math.cos(p.phase * 1.2));
  ctx.scale(1, tilt);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.72);
  ctx.quadraticCurveTo(s * 0.95, s * 0.12, s * 0.82, -s * 0.55);
  ctx.quadraticCurveTo(s * 0.36, -s * 0.85, 0.06 * s, -s * 0.48);
  ctx.lineTo(0, -s * 0.28);
  ctx.lineTo(-0.06 * s, -s * 0.48);
  ctx.quadraticCurveTo(-s * 0.36, -s * 0.85, -s * 0.82, -s * 0.55);
  ctx.quadraticCurveTo(-s * 0.95, s * 0.12, 0, s * 0.72);
  ctx.closePath();
  ctx.fill();
}

function drawFirefly(ctx, p, glowBoost, sprites, dpr) {
  const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase * 3.2));
  const r = p.size * (0.72 + 0.42 * pulse) * Math.min(1.35, 0.85 + 0.2 * glowBoost);
  ctx.globalAlpha *= pulse;
  if (blitSprite(ctx, sprites.getFirefly(p.color, dpr), 0, 0, r * 5.6)) return;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawBubble(ctx, p) {
  const r = p.size * 0.62;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.32, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawSparkle(ctx, p, glowBoost, sprites, dpr) {
  const s = p.size * 0.78 * (0.65 + 0.35 * Math.sin(p.phase * 4)) * Math.min(1.25, 0.92 + 0.14 * glowBoost);
  if (blitSprite(ctx, sprites.getSparkle(p.color, dpr), 0, 0, s * 3.0)) return;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(0, 0, s, 0);
  ctx.quadraticCurveTo(0, 0, 0, s);
  ctx.quadraticCurveTo(0, 0, -s, 0);
  ctx.quadraticCurveTo(0, 0, 0, -s);
  ctx.closePath();
  ctx.fill();
}

function drawGoldFoil(ctx, p, glowBoost) {
  const w = p.size * 0.88;
  const h = p.size * 0.46 * (0.3 + 0.7 * Math.abs(Math.cos(p.phase * 2.5)));
  const pad = Math.min(2.4, 1.1 * glowBoost);
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * 0.28;
  ctx.fillStyle = p.color;
  ctx.fillRect(-w / 2 - pad, -h / 2 - pad * 0.6, w + pad * 2, h + pad * 1.2);
  ctx.globalAlpha = prevA;
  ctx.fillRect(-w / 2, -h / 2, w, h);
}

function drawConfetti(ctx, p) {
  const w = p.size * 0.98;
  const h = p.size * 0.4 * (0.35 + 0.65 * Math.abs(Math.sin(p.phase * 2.8)));
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, 1.5) : ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fill();
}

function drawSkyLantern(ctx, p, glowBoost, sprites, dpr) {
  const s = p.size * 0.7;
  const haloSize = s * 4.2 * Math.min(1.3, glowBoost);
  const halo = sprites.getRadialHalo("sky", "rgba(253, 224, 71, 0.62)", "rgba(251, 146, 60, 0.22)", "rgba(251, 146, 60, 0)", dpr);
  blitSprite(ctx, halo, 0, s * 0.15, haloSize);

  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(-s * 0.58, -s * 0.68);
  ctx.quadraticCurveTo(0, -s * 0.92, s * 0.58, -s * 0.68);
  ctx.lineTo(s * 0.4, s * 0.55);
  ctx.lineTo(-s * 0.4, s * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(0, s * 0.36, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
}

function drawOsmanthus(ctx, p) {
  const s = p.size * 0.54;
  ctx.fillStyle = p.color;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.48, s * 0.3, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawBamboo(ctx, p) {
  const s = p.size * 0.8;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.quadraticCurveTo(0, -s * 0.42, s, 0);
  ctx.quadraticCurveTo(0, s * 0.32, -s, 0);
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx, p, glowBoost, sprites, dpr) {
  const drawSize = p.size * 1.95 * Math.min(1.22, 0.9 + 0.14 * glowBoost);
  if (blitSprite(ctx, sprites.getHeart(p.color, dpr), 0, 0, drawSize)) return;
  const s = p.size * 0.54;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.bezierCurveTo(-s * 1.2, s * 0.1, -s * 1.05, -s * 0.85, 0, -s * 0.25);
  ctx.bezierCurveTo(s * 1.05, -s * 0.85, s * 1.2, s * 0.1, 0, s * 0.85);
  ctx.closePath();
  ctx.fill();
}

function drawBat(ctx, p) {
  const s = p.size * 0.68;
  const flap = Math.sin(p.phase * 6) * s * 0.32;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.18);
  ctx.quadraticCurveTo(s * 0.5, -s * 0.68 + flap, s * 1.15, -s * 0.15 + flap);
  ctx.quadraticCurveTo(s * 0.65, s * 0.15, s * 0.25, s * 0.26);
  ctx.lineTo(0, s * 0.42);
  ctx.lineTo(-s * 0.25, s * 0.26);
  ctx.quadraticCurveTo(-s * 0.65, s * 0.15, -s * 1.15, -s * 0.15 + flap);
  ctx.quadraticCurveTo(-s * 0.5, -s * 0.68 + flap, 0, -s * 0.18);
  ctx.closePath();
  ctx.fill();
}

function drawGhost(ctx, p) {
  const s = p.size * 0.6;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(0, -s * 0.22, s * 0.6, Math.PI, 0);
  ctx.lineTo(s * 0.6, s * 0.62);
  ctx.quadraticCurveTo(s * 0.3, s * 0.38, 0, s * 0.62);
  ctx.quadraticCurveTo(-s * 0.3, s * 0.38, -s * 0.6, s * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.beginPath();
  ctx.arc(-s * 0.2, -s * 0.22, s * 0.11, 0, Math.PI * 2);
  ctx.arc(s * 0.2, -s * 0.22, s * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticle(ctx, p, isDark, glowBoost, sprites, dpr) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = clamp(p.alpha, 0, 1);

  switch (p.kind) {
    case "petal": drawPetal(ctx, p); break;
    case "snowflake": drawSnowflake(ctx, p, isDark, glowBoost, sprites, dpr); break;
    case "snowdot": drawSnowdot(ctx, p, isDark, sprites, dpr); break;
    case "maple": drawMaple(ctx, p); break;
    case "ginkgo": drawGinkgo(ctx, p); break;
    case "firefly": drawFirefly(ctx, p, glowBoost, sprites, dpr); break;
    case "bubble": drawBubble(ctx, p); break;
    case "gold-foil": drawGoldFoil(ctx, p, glowBoost); break;
    case "confetti": drawConfetti(ctx, p); break;
    case "sky-lantern": drawSkyLantern(ctx, p, glowBoost, sprites, dpr); break;
    case "osmanthus": drawOsmanthus(ctx, p); break;
    case "bamboo": drawBamboo(ctx, p); break;
    case "heart": drawHeart(ctx, p, glowBoost, sprites, dpr); break;
    case "bat": drawBat(ctx, p); break;
    case "ghost": drawGhost(ctx, p); break;
    case "ember":
    case "sprout-spark":
    case "sparkle":
    default:
      drawSparkle(ctx, p, glowBoost, sprites, dpr);
      break;
  }
  ctx.restore();
}

/* ──────────────── 顶边特色彩蛋装饰（含动态雪脊高度场与风场灯笼） ──────────────── */

function drawMiniStar(ctx, x, y, r, color, alpha, sprites, dpr) {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (!blitSprite(ctx, sprites.getSparkle(color, dpr), x, y, r * 3.1)) {
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawChineseLantern(ctx, lx, yTop, scale, time, phase, extraSway, sprites, dpr) {
  const sway = Math.sin(time * 2.0 + phase) * 0.12 + clamp(extraSway || 0, -0.45, 0.45);
  ctx.save();
  ctx.translate(lx, yTop - 1);
  ctx.rotate(sway);
  ctx.scale(scale, scale);

  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(0, -4.5);
  ctx.stroke();

  const halo = sprites.getRadialHalo("lantern", "rgba(251, 191, 36, 0.65)", "rgba(239, 68, 68, 0.25)", "rgba(220, 38, 38, 0)", dpr);
  blitSprite(ctx, halo, 0, 2, 38);

  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.ellipse(0, 2, 7.8, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(0, 2, 3.6, 6.0, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-3.8, -4.8, 7.6, 1.9);
  ctx.fillRect(-3.2, 7.6, 6.4, 1.7);
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 9.2);
  ctx.lineTo(0, 15.8);
  ctx.stroke();
  ctx.restore();
}

function drawDynamicSnowRidge(ctx, snowRidge, xLeft, span, yTop, isDark, amp) {
  const n = snowRidge.binCount;
  const h = snowRidge.heights;
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    if (h[i] > peak) peak = h[i];
  }
  if (peak < 0.35) return;

  const grad = ctx.createLinearGradient(xLeft, yTop - Math.max(8, peak + 2), xLeft, yTop + 4);
  if (isDark) {
    grad.addColorStop(0, "rgba(255, 255, 255, 0.97)");
    grad.addColorStop(0.68, "rgba(224, 242, 254, 0.82)");
    grad.addColorStop(1, "rgba(186, 230, 253, 0.36)");
  } else {
    grad.addColorStop(0, "rgba(255, 255, 255, 0.99)");
    grad.addColorStop(0.65, "rgba(219, 234, 254, 0.88)");
    grad.addColorStop(1, "rgba(147, 197, 253, 0.56)");
  }

  ctx.beginPath();
  ctx.moveTo(xLeft, yTop + 1.5);
  for (let i = 0; i < n; i += 1) {
    const px = xLeft + (span * i) / (n - 1);
    const py = yTop + 0.5 - h[i];
    if (i === 0) {
      ctx.lineTo(px, py);
    } else {
      const prevX = xLeft + (span * (i - 1)) / (n - 1);
      const prevY = yTop + 0.5 - h[i - 1];
      ctx.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5);
    }
  }
  ctx.lineTo(xLeft + span, yTop + 1.5);
  ctx.closePath();

  ctx.strokeStyle = isDark ? "rgba(186, 230, 253, 0.30)" : "rgba(59, 130, 246, 0.16)";
  ctx.lineWidth = 2.8 * Math.min(1.4, amp);
  ctx.stroke();
  ctx.fillStyle = grad;
  ctx.fill();
}

function drawRimDecor(ctx, theme, cardW, radius, time, isDark, profile, sprites, dpr, physState) {
  const x0 = SIDE_PAD;
  const x1 = SIDE_PAD + cardW;
  const yTop = TOP_PAD;
  const r = clamp(radius || 16, 6, Math.min(28, cardW * 0.25));
  const richLevel = profile.mult >= 1.5;
  const festiveLevel = profile.mult >= 2.3;
  const amp = clamp(profile.glowBoost, 0.7, 1.75);

  ctx.save();

  if (theme.rimStyle === "snow-frost") {
    const ridgeLeft = x0 + r * 0.55;
    const ridgeSpan = Math.max(40, cardW - r * 1.1);
    drawDynamicSnowRidge(ctx, physState.snowRidge, ridgeLeft, ridgeSpan, yTop, isDark, amp);

    if (richLevel) {
      const glintPts = [0.16, 0.52, 0.84];
      for (let i = 0; i < glintPts.length; i += 1) {
        const gx = ridgeLeft + ridgeSpan * glintPts[i];
        const gh = physState.snowRidge.sample(glintPts[i]);
        if (gh > 1.2) {
          const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.2 + i * 2.1));
          drawMiniStar(ctx, gx, yTop - gh - 1, festiveLevel ? 4.8 : 3.6, isDark ? "#e0f2fe" : "#38bdf8", pulse, sprites, dpr);
        }
      }
    }
  } else if (theme.rimStyle === "christmas-lights") {
    // 圣诞节同时叠加轻柔薄积雪脊 + 复古呼吸彩灯串
    const ridgeLeft = x0 + r * 0.55;
    const ridgeSpan = Math.max(40, cardW - r * 1.1);
    ctx.save();
    ctx.globalAlpha = 0.72;
    drawDynamicSnowRidge(ctx, physState.snowRidge, ridgeLeft, ridgeSpan, yTop, isDark, amp * 0.85);
    ctx.restore();

    const left = x0 + r * 0.65;
    const right = x1 - r * 0.65;
    const span = right - left;
    const spacing = festiveLevel ? 30 : richLevel ? 36 : 44;
    const count = clamp(Math.floor(span / spacing), 7, 22);
    const bulbColors = ["#ef4444", "#facc15", "#22c55e", "#38bdf8", "#fb923c", "#f472b6"];

    ctx.strokeStyle = isDark ? "rgba(148, 163, 184, 0.56)" : "rgba(51, 65, 85, 0.44)";
    ctx.lineWidth = festiveLevel ? 1.5 : 1.2;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const ax = left + (span * i) / count;
      const bx = left + (span * (i + 1)) / count;
      const mx = (ax + bx) / 2;
      if (i === 0) ctx.moveTo(ax, yTop - 1);
      ctx.quadraticCurveTo(mx, yTop + (festiveLevel ? 7.5 : 6), bx, yTop - 1);
    }
    ctx.stroke();

    for (let i = 0; i < count; i += 1) {
      const mx = left + (span * (i + 0.5)) / count;
      const by = yTop + (festiveLevel ? 5.8 : 4.5);
      const color = bulbColors[i % bulbColors.length];
      const breathe = 0.5 + 0.5 * Math.sin(time * (festiveLevel ? 3.4 : 2.6) + i * 0.85);
      const haloR = festiveLevel ? 15 : richLevel ? 12 : 10;

      ctx.globalAlpha = clamp(0.42 * amp * breathe, 0.15, 0.85);
      const halo = sprites.getRadialHalo("bulb-" + color, color, null, "rgba(0,0,0,0)", dpr);
      blitSprite(ctx, halo, mx, by, haloR * 2);

      ctx.globalAlpha = 0.72 + 0.28 * breathe;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(mx, by, festiveLevel ? 3.2 : 2.7, festiveLevel ? 4.2 : 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (richLevel && i % 3 === 1) {
        drawMiniStar(ctx, mx, by + (festiveLevel ? 10 : 8), festiveLevel ? 4.2 : 3.2, "#fde047", 0.5 + 0.5 * breathe, sprites, dpr);
      }
    }
  } else if (theme.rimStyle === "spring-lanterns") {
    const lineGrad = ctx.createLinearGradient(x0 + r, yTop, x1 - r, yTop);
    lineGrad.addColorStop(0, "rgba(220,38,38,0)");
    lineGrad.addColorStop(0.18, "rgba(239,68,68,0.78)");
    lineGrad.addColorStop(0.5, "rgba(251,191,36,0.95)");
    lineGrad.addColorStop(0.82, "rgba(239,68,68,0.78)");
    lineGrad.addColorStop(1, "rgba(220,38,38,0)");
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = festiveLevel ? 3 : richLevel ? 2.4 : 2;
    ctx.beginPath();
    ctx.moveTo(x0 + r, yTop + 0.5);
    ctx.lineTo(x1 - r, yTop + 0.5);
    ctx.stroke();

    const baseScale = festiveLevel ? 1.25 : richLevel ? 1.1 : 1.0;
    const extra = physState.lanternSway;
    drawChineseLantern(ctx, x0 + r + 14, yTop, baseScale, time, 0, extra, sprites, dpr);
    drawChineseLantern(ctx, x1 - r - 14, yTop, baseScale, time, 1.4, extra * 0.9, sprites, dpr);
    if (richLevel && cardW > 360) {
      drawChineseLantern(ctx, x0 + r + 48, yTop + 1, baseScale * 0.78, time, 0.7, extra * 1.15, sprites, dpr);
      drawChineseLantern(ctx, x1 - r - 48, yTop + 1, baseScale * 0.78, time, 2.2, extra * 1.05, sprites, dpr);
    }
    if (festiveLevel) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 3.1);
      drawMiniStar(ctx, x0 + cardW * 0.5, yTop - 6, 5.5, "#fde047", pulse, sprites, dpr);
    }
  } else if (theme.rimStyle === "moon-glow") {
    const mx = x1 - r - 26;
    const my = yTop - 26;
    const moonR = festiveLevel ? 12.5 : richLevel ? 11 : 9.5;
    const haloR = moonR * (festiveLevel ? 3.2 : 2.7);
    const halo = sprites.getRadialHalo("moon", "rgba(254, 240, 138, 0.92)", "rgba(253, 224, 71, 0.34)", "rgba(253, 224, 71, 0)", dpr);
    blitSprite(ctx, halo, mx, my, haloR * 2);

    ctx.fillStyle = "#fef9c3";
    ctx.beginPath();
    ctx.arc(mx, my, moonR, 0, Math.PI * 2);
    ctx.fill();

    if (richLevel) {
      const drift = Math.sin(time * 0.6) * 8;
      ctx.fillStyle = isDark ? "rgba(254, 249, 195, 0.24)" : "rgba(250, 204, 21, 0.22)";
      ctx.beginPath();
      ctx.ellipse(mx - 12 + drift, my + 7, 15, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const sweep = (Math.sin(time * 0.9) + 1) * 0.5;
    const g = ctx.createLinearGradient(x0 + r, yTop, x1 - r, yTop);
    const c1 = isDark ? theme.accentDark : theme.accentLight;
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(clamp(sweep * 0.6 + 0.12, 0.1, 0.85), c1);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = clamp((isDark ? 0.54 : 0.44) * amp, 0.25, 0.92);
    ctx.strokeStyle = g;
    ctx.lineWidth = festiveLevel ? 2.8 : richLevel ? 2.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x0 + r, yTop + 0.5);
    ctx.lineTo(x1 - r, yTop + 0.5);
    ctx.stroke();

    if (richLevel) {
      const pts = festiveLevel ? [0.15, 0.38, 0.62, 0.85] : [0.22, 0.78];
      for (let i = 0; i < pts.length; i += 1) {
        const px = x0 + r + (cardW - r * 2) * pts[i];
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.4 + i * 1.7));
        drawMiniStar(ctx, px, yTop - 3, festiveLevel ? 4.4 : 3.4, c1, pulse, sprites, dpr);
      }
    }
  }

  ctx.restore();
}

/* ──────────────── 渲染器实例 ──────────────── */

export function createSeasonalRenderer(cardEl, options = {}) {
  const doc = cardEl.ownerDocument || document;
  const win = doc.defaultView || window;

  const prevPosition = cardEl.style.position;
  const prevBoxShadow = cardEl.style.boxShadow;
  const prevBorderColor = cardEl.style.borderColor;
  const computedPos = win.getComputedStyle ? win.getComputedStyle(cardEl).position : "";
  const forcedRelative = !computedPos || computedPos === "static";
  if (forcedRelative) {
    cardEl.style.position = "relative";
  }
  if (typeof cardEl.setAttribute === "function") {
    cardEl.setAttribute("data-dsc-card", "1");
  }

  // 1) 卡内底纹层（排在卡片首子节点，位于文字与工具栏之下，用于冬日融霜与四季角标）
  const cardCanvas = doc.createElement("canvas");
  cardCanvas.setAttribute("data-dsc-part", "card-canvas");
  cardCanvas.setAttribute("aria-hidden", "true");
  cardCanvas.style.position = "absolute";
  cardCanvas.style.inset = "0";
  cardCanvas.style.pointerEvents = "none";
  cardCanvas.style.borderRadius = "inherit";
  cardCanvas.style.zIndex = "0";
  cardCanvas.style.transform = "translateZ(0)";
  cardCanvas.style.willChange = "transform";
  cardCanvas.style.contain = "layout style paint";
  if (typeof cardEl.insertBefore === "function" && cardEl.firstChild) {
    cardEl.insertBefore(cardCanvas, cardEl.firstChild);
  } else {
    cardEl.appendChild(cardCanvas);
  }

  // 2) 天空带画布（粒子、动态雪脊、灯笼彩灯与烟花）
  const canvas = doc.createElement("canvas");
  canvas.setAttribute("data-dsc-part", "canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.position = "absolute";
  canvas.style.pointerEvents = "none";
  canvas.style.left = -SIDE_PAD + "px";
  canvas.style.top = -TOP_PAD + "px";
  canvas.style.transform = "translateZ(0)";
  canvas.style.willChange = "transform";
  canvas.style.contain = "layout style paint";
  cardEl.appendChild(canvas);

  const ctx = canvas.getContext ? canvas.getContext("2d") : null;
  const cardCtx = cardCanvas.getContext ? cardCanvas.getContext("2d") : null;
  const sprites = createSpriteCache(doc);
  const snowRidge = createSnowRidge(64);
  const frost = createFrostState();

  let theme = options.theme;
  let settings = options.settings;
  let isDark = Boolean(options.isDark);
  let reducedMotion = Boolean(options.reducedMotion);
  let cardW = Math.max(240, cardEl.clientWidth || 640);
  let cardH = Math.max(64, cardEl.clientHeight || 110);
  let cardRadius = 16;
  let currentDpr = 1;
  let lastCanvasW = 0;
  let lastCanvasH = 0;
  let cardPattern = null;
  let lastCardAlpha = -1;
  let isFocused = typeof doc.hasFocus === "function" ? doc.hasFocus() : true;
  let isInViewport = true;

  // 物理风场、阵风吹雪与灯笼摆动状态
  let particles = [];
  let fireworks = [];
  let spawnAcc = 0;
  let fwCooldown = rand(1.1, 2.2);
  let windGust = 0;
  let gustActive = false;
  let gustProgress = 0;
  let lanternSway = 0;
  let lanternSwayVel = 0;

  let cachedRect = null;
  let cachedRectAt = 0;
  let lastPointer = null;

  let rafId = null;
  let resizeRafId = null;
  let lastRenderTs = 0;
  let elapsed = 0;
  let renderedFrames = 0;
  let disposed = false;

  function currentProfile() {
    return intensityProfile(settings.intensity);
  }

  function currentPerf() {
    return perfProfile(settings.perfMode);
  }

  function hasSnowRidge() {
    return Boolean(theme && (theme.rimStyle === "snow-frost" || theme.rimStyle === "christmas-lights"));
  }

  function ridgeMaxHeight() {
    const prof = currentProfile();
    const base = theme && theme.rimStyle === "christmas-lights" ? 5.5 : 8.5;
    return clamp(base * (0.72 + 0.34 * prof.mult), 4.5, 16.5);
  }

  function applyLayerMode() {
    if (disposed) return;
    const lp = layerProfile(settings.layerMode);
    canvas.style.zIndex = String(lp.zIndex);
  }

  function applyCardAura() {
    if (disposed) return;
    if (!settings.enabled || !settings.borderGlow) {
      cardEl.style.boxShadow = prevBoxShadow;
      cardEl.style.borderColor = prevBorderColor;
      return;
    }
    const prof = currentProfile();
    const glow = isDark ? theme.glowDark : theme.glowLight;
    const border = isDark ? theme.borderDark : theme.borderLight;
    const blurPx = Math.round(22 * prof.glowBoost);
    const extraRing = prof.mult >= 2.3 ? ", 0 0 " + Math.round(blurPx * 1.45) + "px -2px " + glow : "";
    const aura = "0 0 0 1px " + border + ", 0 0 " + blurPx + "px -3px " + glow + extraRing;
    cardEl.style.boxShadow = prevBoxShadow ? prevBoxShadow + ", " + aura : aura;
    cardEl.style.borderColor = border;
  }

  function rebuildCardPattern() {
    cardPattern = bakeCardAmbientLayer(doc, theme, isDark, cardW, cardH, currentDpr);
    lastCardAlpha = -1;
  }

  function renderCardLayer(force) {
    if (!cardCtx || disposed) return;
    if (!settings.enabled || !settings.cardLayer || !cardPattern) {
      if (lastCardAlpha !== 0) {
        cardCtx.clearRect(0, 0, cardW, cardH);
        lastCardAlpha = 0;
      }
      return;
    }
    const prof = currentProfile();
    const isFrostTheme = theme.id === "winter" || theme.id === "christmas";
    const intensityAlpha = clamp(0.62 + 0.24 * prof.glowBoost, 0.55, 1.0);
    const dynamicAlpha = isFrostTheme
      ? clamp(frost.getLevel() * intensityAlpha, 0.04, 1)
      : clamp((0.76 + 0.14 * Math.sin(elapsed * 1.1)) * intensityAlpha, 0.35, 0.95);

    if (!force && Math.abs(dynamicAlpha - lastCardAlpha) < 0.005) return;
    lastCardAlpha = dynamicAlpha;
    cardCtx.clearRect(0, 0, cardW, cardH);
    if (typeof cardCtx.drawImage === "function") {
      cardCtx.save();
      cardCtx.globalAlpha = dynamicAlpha;
      cardCtx.drawImage(cardPattern, 0, 0, cardW, cardH);
      cardCtx.restore();
    }
  }

  function resize(force) {
    if (disposed) return;
    const rect = typeof cardEl.getBoundingClientRect === "function" ? cardEl.getBoundingClientRect() : null;
    if (rect) {
      cachedRect = rect;
      cachedRectAt = Date.now();
    }
    const nextW = Math.max(200, Math.round((rect && rect.width) || cardEl.clientWidth || 640));
    const nextH = Math.max(56, Math.round((rect && rect.height) || cardEl.clientHeight || 110));
    const perf = currentPerf();
    const nextDpr = Math.min(perf.maxDpr, Math.max(1, win.devicePixelRatio || 1));

    if (!force && nextW === cardW && nextH === cardH && nextDpr === currentDpr && lastCanvasW > 0) {
      return;
    }

    cardW = nextW;
    cardH = nextH;
    if (nextDpr !== currentDpr) {
      currentDpr = nextDpr;
      sprites.clear();
    }
    if (win.getComputedStyle) {
      const r = parseFloat(win.getComputedStyle(cardEl).borderTopLeftRadius);
      if (!Number.isNaN(r)) cardRadius = r;
    }

    const totalW = cardW + SIDE_PAD * 2;
    const totalH = cardH + TOP_PAD + BOTTOM_PAD;
    const pxW = Math.round(totalW * currentDpr);
    const pxH = Math.round(totalH * currentDpr);

    canvas.style.width = totalW + "px";
    canvas.style.height = totalH + "px";
    if (pxW !== lastCanvasW || pxH !== lastCanvasH) {
      canvas.width = pxW;
      canvas.height = pxH;
      lastCanvasW = pxW;
      lastCanvasH = pxH;
    }
    if (ctx && typeof ctx.setTransform === "function") {
      ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
    }

    const cardScale = clamp(currentDpr, 1, 1.5);
    cardCanvas.style.width = cardW + "px";
    cardCanvas.style.height = cardH + "px";
    cardCanvas.width = Math.round(cardW * cardScale);
    cardCanvas.height = Math.round(cardH * cardScale);
    if (cardCtx && typeof cardCtx.setTransform === "function") {
      cardCtx.setTransform(cardScale, 0, 0, cardScale, 0, 0);
    }
    rebuildCardPattern();
    renderCardLayer(true);
  }

  function scheduleResize() {
    if (disposed || resizeRafId !== null) return;
    if (typeof win.requestAnimationFrame === "function") {
      resizeRafId = win.requestAnimationFrame(() => {
        resizeRafId = null;
        resize(false);
      });
    } else {
      resize(false);
    }
  }

  function spawnParticle(burstOrigin, customVel) {
    const prof = currentProfile();
    const palette = isDark ? theme.colorsDark : theme.colorsLight;
    const kind = pick(theme.particleKinds);
    const size = rand(theme.sizeRange[0], theme.sizeRange[1]) * prof.sizeBoost;
    const rising = Boolean(theme.riseMode);
    const totalW = cardW + SIDE_PAD * 2;
    const totalH = cardH + TOP_PAD + BOTTOM_PAD;

    if (burstOrigin) {
      const angle = rand(-Math.PI * 0.94, -Math.PI * 0.06);
      const speed = rand(42, 108) * (0.9 + 0.14 * prof.sizeBoost);
      particles.push({
        kind: (customVel && customVel.kind) || kind,
        color: pick(palette),
        x: burstOrigin.x + rand(-18, 18),
        y: burstOrigin.y + rand(-6, 4),
        vx: customVel && typeof customVel.vx === "number" ? customVel.vx : Math.cos(angle) * speed + theme.wind * 0.35,
        vy: customVel && typeof customVel.vy === "number" ? customVel.vy : Math.sin(angle) * speed,
        size: size * rand(0.86, 1.2),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-3.8, 3.8),
        phase: rand(0, Math.PI * 2),
        alpha: 0.98,
        life: 0,
        maxLife: rand(1.1, 2.2),
        burst: true,
        deposited: true,
      });
      return;
    }

    particles.push({
      kind,
      color: pick(palette),
      x: rand(SIDE_PAD * 0.35, totalW - SIDE_PAD * 0.35),
      y: rising ? totalH - rand(4, 28) : rand(2, TOP_PAD * 0.56),
      vx: theme.wind * rand(0.35, 1.15) + rand(-9, 9),
      vy: rising ? -rand(16, 34) : rand(15, 34) * (Math.abs(theme.gravity) / 20),
      size,
      rot: rand(0, Math.PI * 2),
      vrot: rand(-1.9, 1.9),
      phase: rand(0, Math.PI * 2),
      alpha: 0,
      life: 0,
      maxLife: rand(3.4, 6.6),
      burst: false,
      deposited: false,
    });
  }

  function spawnFirework(cx, cy) {
    const prof = currentProfile();
    const palette = theme.fireworkPalette || (isDark ? theme.colorsDark : theme.colorsLight);
    const x = typeof cx === "number" ? cx : rand(SIDE_PAD + 38, SIDE_PAD + cardW - 38);
    const y = typeof cy === "number" ? clamp(cy, 12, TOP_PAD - 10) : rand(14, TOP_PAD - 14);
    const count = reducedMotion ? 8 : Math.round(14 * clamp(prof.fwBoost, 0.7, 1.85));
    const baseColor = pick(palette);
    const secondaryColor = pick(palette);
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + rand(-0.12, 0.12);
      const outer = i % 2 === 0;
      const sp = (outer ? rand(34, 72) : rand(18, 42)) * (0.9 + 0.12 * prof.sizeBoost);
      fireworks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color: i % 4 === 0 ? "#ffffff" : outer ? baseColor : secondaryColor,
        size: rand(1.7, 3.1) * prof.sizeBoost,
        life: 0,
        maxLife: rand(0.7, 1.35),
      });
    }
  }

  function triggerGust() {
    if (disposed || !settings.enabled) return;
    gustActive = true;
    gustProgress = 0;
    windGust = clamp(windGust + 46, -68, 72);
    lanternSwayVel = clamp(lanternSwayVel + 2.4, -4.5, 4.5);
    // 吹散当前所有在场粒子
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.vx = clamp(p.vx + rand(48, 102), -140, 140);
      p.vy = clamp(p.vy - rand(18, 52), -120, 120);
    }
    ensureRunning();
  }

  function carveAt(normX) {
    if (disposed || !settings.enabled) return 0;
    const r = clamp(cardRadius || 16, 6, Math.min(28, cardW * 0.25));
    const ridgeLeft = SIDE_PAD + r * 0.55;
    const ridgeSpan = Math.max(40, cardW - r * 1.1);
    const nx = clamp(normX, 0, 1);
    const px = ridgeLeft + ridgeSpan * nx;
    const prof = currentProfile();
    const hardCap = Math.max(96, Math.round(theme.maxParticles * prof.mult * 1.9));

    if (hasSnowRidge() && settings.rimDecor) {
      const removed = snowRidge.carve(nx, 0.085, Math.max(4.5, ridgeMaxHeight() * 0.65));
      const puffCount = clamp(Math.round(5 + removed * 0.45), 5, 16);
      for (let i = 0; i < puffCount; i += 1) {
        if (particles.length < hardCap) {
          spawnParticle(
            { x: px, y: TOP_PAD - 2 },
            { vx: rand(-68, 68), vy: -rand(44, 118), kind: i % 2 === 0 ? "snowdot" : "snowflake" }
          );
        }
      }
      ensureRunning();
      return removed;
    }

    if (theme.hasFireworks) {
      spawnFirework(px, TOP_PAD - 26);
      ensureRunning();
      return 1;
    }

    for (let i = 0; i < 8; i += 1) {
      if (particles.length < hardCap) {
        spawnParticle({ x: px, y: TOP_PAD - 4 });
      }
    }
    lanternSwayVel = clamp(lanternSwayVel + (nx < 0.5 ? 2.1 : -2.1), -4.5, 4.5);
    ensureRunning();
    return 1;
  }

  function step(dt) {
    elapsed += dt;
    const prof = currentProfile();
    const mult = prof.mult * (reducedMotion ? 0.35 : 1);
    const maxCount = Math.max(4, Math.round(theme.maxParticles * mult));
    const totalW = cardW + SIDE_PAD * 2;
    const totalH = cardH + TOP_PAD + BOTTOM_PAD;
    const r = clamp(cardRadius || 16, 6, Math.min(28, cardW * 0.25));
    const ridgeLeft = SIDE_PAD + r * 0.55;
    const ridgeSpan = Math.max(40, cardW - r * 1.1);
    const snowActive = hasSnowRidge() && settings.rimDecor;
    const maxRidgeH = ridgeMaxHeight();

    // 阵风衰减与灯笼阻尼弹簧摆动
    windGust *= Math.pow(0.18, dt);
    lanternSwayVel += (-18 * lanternSway - 3.6 * lanternSwayVel) * dt;
    lanternSway = clamp(lanternSway + lanternSwayVel * dt, -0.5, 0.5);

    // 霜层动力学步进
    frost.step(dt);

    // 阵风扫过雪脊：把雪脊逐段削低并扬起雪尘
    if (gustActive) {
      const prevProg = gustProgress;
      gustProgress = Math.min(1, gustProgress + dt / 0.52);
      if (snowActive) {
        const swept = snowRidge.sweepRange(prevProg, gustProgress, 0.78);
        const hardCap = Math.max(110, Math.round(theme.maxParticles * prof.mult * 2.1));
        for (let i = 0; i < swept.length; i += 1) {
          const s = swept[i];
          if (particles.length >= hardCap) break;
          if (Math.random() < 0.75) {
            const sx = ridgeLeft + ridgeSpan * s.normX;
            spawnParticle(
              { x: sx, y: TOP_PAD - s.heightBefore * 0.5 },
              { vx: rand(70, 145), vy: -rand(34, 96), kind: i % 3 === 0 ? "snowflake" : "snowdot" }
            );
          }
        }
      }
      if (gustProgress >= 1) {
        gustActive = false;
      }
    }

    if (snowActive) {
      snowRidge.relax(dt, maxRidgeH, 0.16 * Math.min(1.6, prof.mult));
    }

    spawnAcc += theme.spawnRate * mult * dt;
    while (spawnAcc >= 1 && particles.length < maxCount) {
      spawnAcc -= 1;
      spawnParticle(null);
    }

    if (theme.hasFireworks && !reducedMotion) {
      fwCooldown -= dt * prof.fwBoost;
      if (fwCooldown <= 0) {
        spawnFirework();
        if (prof.mult >= 2.3 && Math.random() < 0.65) {
          spawnFirework();
        }
        fwCooldown = rand(1.8, 3.6);
      }
    }

    const nextParticles = [];
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.life += dt;
      p.phase += dt * 2.2;
      if (p.burst) {
        p.vy += 88 * dt;
        p.vx *= Math.pow(0.55, dt);
      } else {
        p.vx += (Math.sin(p.phase) * 11 + windGust) * dt;
        p.vx = clamp(p.vx, -96, 96);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      // 雪花落到卡片上沿时真实累积到动态雪脊
      if (
        snowActive &&
        !p.deposited &&
        !p.burst &&
        p.vy > 0 &&
        p.y >= TOP_PAD - 3 &&
        p.y <= TOP_PAD + 6 &&
        p.x >= ridgeLeft &&
        p.x <= ridgeLeft + ridgeSpan
      ) {
        p.deposited = true;
        const nx = (p.x - ridgeLeft) / ridgeSpan;
        snowRidge.deposit(nx, 0.42 * Math.min(1.6, prof.sizeBoost), maxRidgeH);
        // 在「面板之下」层级时，落到上沿的雪花被雪脊吸收，不穿入输入区
        if (settings.layerMode === "under") {
          continue;
        }
      }

      const t = p.life / p.maxLife;
      const fadeIn = Math.min(1, p.life / 0.32);
      const fadeOut = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
      const baseAlpha = p.burst ? 0.98 : clamp(0.84 * (0.9 + 0.1 * prof.glowBoost), 0.72, 0.96);
      p.alpha = fadeIn * fadeOut * baseAlpha;

      const inBounds = p.x > -34 && p.x < totalW + 34 && p.y > -34 && p.y < totalH + 34;
      if (p.life < p.maxLife && inBounds) {
        nextParticles.push(p);
      }
    }
    particles = nextParticles;

    const nextFw = [];
    for (let i = 0; i < fireworks.length; i += 1) {
      const f = fireworks[i];
      f.life += dt;
      f.vy += 42 * dt;
      f.vx *= Math.pow(0.35, dt);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.life < f.maxLife) nextFw.push(f);
    }
    fireworks = nextFw;
  }

  function render() {
    if (!ctx || disposed) return;
    const totalW = cardW + SIDE_PAD * 2;
    const totalH = cardH + TOP_PAD + BOTTOM_PAD;
    ctx.clearRect(0, 0, totalW, totalH);
    renderCardLayer(false);
    if (!settings.enabled) return;

    const prof = currentProfile();
    if (settings.rimDecor) {
      drawRimDecor(ctx, theme, cardW, cardRadius, elapsed, isDark, prof, sprites, currentDpr, {
        snowRidge,
        lanternSway,
      });
    }

    for (let i = 0; i < particles.length; i += 1) {
      drawParticle(ctx, particles[i], isDark, prof.glowBoost, sprites, currentDpr);
    }

    if (fireworks.length > 0) {
      ctx.save();
      for (let i = 0; i < fireworks.length; i += 1) {
        const f = fireworks[i];
        const a = Math.max(0, 1 - f.life / f.maxLife);
        ctx.globalAlpha = a;
        const drawR = f.size * (0.65 + 0.35 * a) * (3.1 + 0.55 * prof.glowBoost);
        if (!blitSprite(ctx, sprites.getFireworkOrb(f.color, currentDpr), f.x, f.y, drawR)) {
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size * (0.6 + 0.4 * a), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function tick(ts) {
    if (disposed) return;
    if (doc.hidden || !isInViewport || !settings.enabled) {
      rafId = null;
      return;
    }
    const perf = currentPerf();
    const baseFps = isFocused ? perf.fps : perf.blurFps;
    const targetFps = reducedMotion ? Math.min(baseFps, 24) : baseFps;
    const minFrameMs = 1000 / Math.max(10, targetFps);

    if (lastRenderTs > 0 && ts - lastRenderTs < minFrameMs * 0.92) {
      rafId = win.requestAnimationFrame(tick);
      return;
    }

    const dt = lastRenderTs > 0 ? clamp((ts - lastRenderTs) / 1000, 0.001, 0.06) : 1 / Math.max(30, targetFps);
    lastRenderTs = ts;
    step(dt);
    render();
    renderedFrames += 1;
    rafId = win.requestAnimationFrame(tick);
  }

  function ensureRunning() {
    if (disposed || !settings.enabled || doc.hidden || !isInViewport) return;
    if (rafId === null && typeof win.requestAnimationFrame === "function") {
      lastRenderTs = 0;
      rafId = win.requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId !== null && typeof win.cancelAnimationFrame === "function") {
      win.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function getFreshRect() {
    const now = Date.now();
    if (!cachedRect || now - cachedRectAt > 250) {
      if (typeof cardEl.getBoundingClientRect === "function") {
        cachedRect = cardEl.getBoundingClientRect();
        cachedRectAt = now;
      }
    }
    return cachedRect;
  }

  function onPointerMove(e) {
    if (disposed || !settings.enabled || !settings.pointerWind || doc.hidden || !isInViewport) return;
    const rect = getFreshRect();
    if (!rect) return;
    const px = e.clientX - (rect.left - SIDE_PAD);
    const py = e.clientY - (rect.top - TOP_PAD);
    const totalW = cardW + SIDE_PAD * 2;
    const totalH = cardH + TOP_PAD + BOTTOM_PAD;
    if (px < -16 || px > totalW + 16 || py < -16 || py > totalH + 16) {
      lastPointer = null;
      return;
    }
    const now = typeof e.timeStamp === "number" && e.timeStamp > 0 ? e.timeStamp : Date.now();
    if (lastPointer) {
      const dtMs = now - lastPointer.t;
      if (dtMs >= 12 && dtMs < 240) {
        const vx = ((px - lastPointer.x) / dtMs) * 1000;
        const vy = ((py - lastPointer.y) / dtMs) * 1000;
        applyPointerWind(particles, px, py, vx, vy, theme.id);
        if (theme.rimStyle === "spring-lanterns" && Math.abs(py - TOP_PAD) < 42) {
          lanternSwayVel = clamp(lanternSwayVel + clamp(vx * 0.0025, -1.8, 1.8), -4.5, 4.5);
        }
      }
    }
    lastPointer = { x: px, y: py, t: now };
  }

  function onPointerDown(e) {
    if (disposed || !settings.enabled || !settings.pointerWind || e.button !== 0) return;
    const rect = getFreshRect();
    if (!rect) return;
    const px = e.clientX - (rect.left - SIDE_PAD);
    const py = e.clientY - (rect.top - TOP_PAD);
    const r = clamp(cardRadius || 16, 6, Math.min(28, cardW * 0.25));
    const ridgeLeft = SIDE_PAD + r * 0.55;
    const ridgeSpan = Math.max(40, cardW - r * 1.1);
    // 仅响应输入框上沿天空带与雪脊区域点击，不干扰输入框正文点击
    if (px >= ridgeLeft && px <= ridgeLeft + ridgeSpan && py >= 0 && py <= TOP_PAD + 10) {
      carveAt((px - ridgeLeft) / ridgeSpan);
    }
  }

  function onVisibilityChange() {
    if (doc.hidden) stopLoop();
    else ensureRunning();
  }

  function onFocus() {
    isFocused = true;
  }

  function onBlur() {
    isFocused = false;
    lastPointer = null;
  }

  let ro = null;
  if (typeof win.ResizeObserver === "function") {
    ro = new win.ResizeObserver(() => scheduleResize());
    ro.observe(cardEl);
  }

  let io = null;
  if (typeof win.IntersectionObserver === "function") {
    try {
      io = new win.IntersectionObserver(
        (entries) => {
          const entry = entries && entries[entries.length - 1];
          if (!entry) return;
          isInViewport = Boolean(entry.isIntersecting);
          if (!isInViewport) stopLoop();
          else ensureRunning();
        },
        { threshold: 0.01 }
      );
      io.observe(cardEl);
    } catch {
      io = null;
    }
  }

  doc.addEventListener("visibilitychange", onVisibilityChange);
  if (typeof win.addEventListener === "function") {
    win.addEventListener("focus", onFocus);
    win.addEventListener("blur", onBlur);
    win.addEventListener("pointermove", onPointerMove, { passive: true, capture: true });
    win.addEventListener("pointerdown", onPointerDown, { passive: true, capture: true });
  }

  snowRidge.seed(ridgeMaxHeight());
  applyLayerMode();
  resize(true);
  applyCardAura();

  if (settings.enabled) {
    const prof = currentProfile();
    const seedCount = Math.min(28, Math.max(4, Math.round(theme.maxParticles * prof.mult * 0.4)));
    for (let i = 0; i < seedCount; i += 1) {
      spawnParticle(null);
      particles[particles.length - 1].life = rand(0.3, 2.2);
    }
    ensureRunning();
  }

  return {
    update(next) {
      if (disposed) return;
      const themeChanged = next.theme && next.theme.id !== theme.id;
      const intensityChanged = next.settings && next.settings.intensity !== settings.intensity;
      const perfChanged = next.settings && next.settings.perfMode !== settings.perfMode;
      const layerChanged = next.settings && next.settings.layerMode !== settings.layerMode;
      const cardLayerChanged = next.settings && next.settings.cardLayer !== settings.cardLayer;
      const darkChanged = typeof next.isDark === "boolean" && next.isDark !== isDark;
      if (next.theme) theme = next.theme;
      if (next.settings) settings = next.settings;
      if (typeof next.isDark === "boolean") isDark = next.isDark;
      if (typeof next.reducedMotion === "boolean") reducedMotion = next.reducedMotion;
      if (themeChanged) {
        particles = [];
        fireworks = [];
        frost.reset();
        snowRidge.seed(ridgeMaxHeight());
      } else if (intensityChanged && hasSnowRidge()) {
        snowRidge.seed(ridgeMaxHeight());
      }
      if (layerChanged) {
        applyLayerMode();
      }
      if (perfChanged || darkChanged || themeChanged) {
        resize(true);
      } else if (cardLayerChanged) {
        renderCardLayer(true);
      }
      applyCardAura();
      if (!settings.enabled) {
        stopLoop();
        render();
      } else {
        const prof = currentProfile();
        if (themeChanged || intensityChanged) {
          const targetSeed = Math.min(28, Math.max(4, Math.round(theme.maxParticles * prof.mult * 0.45)));
          while (particles.length < targetSeed) spawnParticle(null);
          if (theme.hasFireworks && prof.mult >= 1.5 && !reducedMotion) {
            spawnFirework();
          }
        }
        ensureRunning();
      }
    },
    notifyDraft(len) {
      if (disposed || !settings.enabled) return;
      const res = frost.notifyDraft(len);
      if (res.cleared && settings.typingBurst) {
        triggerGust();
      }
      ensureRunning();
    },
    triggerGust,
    carveAt,
    triggerBurst(kind = "typing") {
      if (disposed || !settings.enabled || !settings.typingBurst) return;
      const prof = currentProfile();
      const baseCount = kind === "send" ? (reducedMotion ? 4 : 10) : (reducedMotion ? 1 : 2.5);
      const count = Math.max(1, Math.round(baseCount * prof.burstBoost));
      const hardCap = Math.max(96, Math.round(theme.maxParticles * prof.mult * 1.9));
      const origin = {
        x: rand(SIDE_PAD + 36, SIDE_PAD + Math.max(60, cardW - 36)),
        y: TOP_PAD + 2,
      };
      windGust = clamp(windGust + (kind === "send" ? 30 : 14) * Math.min(1.5, prof.burstBoost), -58, 58);
      for (let i = 0; i < count; i += 1) {
        if (particles.length < hardCap) spawnParticle(origin);
      }
      if (kind === "send") {
        triggerGust();
        if (theme.hasFireworks || (theme.festiveSparkleBurst && prof.mult >= 1.5)) {
          spawnFirework(origin.x);
          if (prof.mult >= 2.3) {
            spawnFirework(rand(SIDE_PAD + 48, SIDE_PAD + Math.max(72, cardW - 48)));
          }
        }
      }
      ensureRunning();
    },
    getStats() {
      const perf = currentPerf();
      const lp = layerProfile(settings.layerMode);
      return {
        themeId: theme.id,
        intensity: settings.intensity,
        perfMode: perf.id,
        layerMode: lp.id,
        zIndex: lp.zIndex,
        targetFps: isFocused ? perf.fps : perf.blurFps,
        dpr: currentDpr,
        renderedFrames,
        particleCount: particles.length,
        fireworkCount: fireworks.length,
        frostLevel: Number(frost.getLevel().toFixed(3)),
        ridgeAvg: Number(snowRidge.averageHeight().toFixed(3)),
        gustActive,
        isInViewport,
        cardLayerEnabled: Boolean(settings.cardLayer),
        running: rafId !== null,
        disposed,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      if (resizeRafId !== null && typeof win.cancelAnimationFrame === "function") {
        win.cancelAnimationFrame(resizeRafId);
        resizeRafId = null;
      }
      doc.removeEventListener("visibilitychange", onVisibilityChange);
      if (typeof win.removeEventListener === "function") {
        win.removeEventListener("focus", onFocus);
        win.removeEventListener("blur", onBlur);
        win.removeEventListener("pointermove", onPointerMove, { capture: true });
        win.removeEventListener("pointerdown", onPointerDown, { capture: true });
      }
      if (ro) {
        try { ro.disconnect(); } catch { /* ignore */ }
      }
      if (io) {
        try { io.disconnect(); } catch { /* ignore */ }
      }
      sprites.clear();
      cardPattern = null;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      if (cardCanvas.parentNode) cardCanvas.parentNode.removeChild(cardCanvas);
      try {
        if (typeof cardEl.removeAttribute === "function") {
          cardEl.removeAttribute("data-dsc-card");
        }
        cardEl.style.boxShadow = prevBoxShadow;
        cardEl.style.borderColor = prevBorderColor;
        if (forcedRelative) cardEl.style.position = prevPosition;
      } catch { /* ignore */ }
      particles = [];
      fireworks = [];
    },
  };
}
