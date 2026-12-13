/**
 * 高清 Canvas 2D 四季与节日特效渲染引擎
 *
 * 设计纪律：
 *   1. 仅包裹输入框卡片周围（上方留出漂浮彩蛋空域，绝不铺满全屏抢 GPU）。
 *   2. pointer-events: none，不拦截任何鼠标点击、选区或输入法事件。
 *   3. 动态范围覆盖 5 档（微光 0.35× ～ 盛典 2.85×）：同步调节粒子密度、尺寸、辉光、烟花层次与顶边装饰丰度。
 *   4. 标签页不可见自动暂停 rAF；支持 prefers-reduced-motion 柔化；dispose() 100% 清理。
 */
import { intensityProfile } from "./settings.mjs";

const TOP_PAD = 74;
const SIDE_PAD = 26;
const BOTTOM_PAD = 18;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/* ──────────────── 矢量粒子绘制函数 ──────────────── */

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

function drawSnowflake(ctx, p, isDark, glowBoost) {
  const r = p.size * 0.68;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = Math.max(0.85, r * 0.17);
  ctx.lineCap = "round";
  if (!isDark) {
    ctx.shadowColor = "rgba(59, 130, 246, 0.32)";
    ctx.shadowBlur = 3 * glowBoost;
  } else {
    ctx.shadowColor = "rgba(224, 242, 254, 0.78)";
    ctx.shadowBlur = 4.5 * glowBoost;
  }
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

function drawSnowdot(ctx, p, isDark) {
  const r = p.size * 0.38;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.9);
  g.addColorStop(0, isDark ? "#ffffff" : p.color);
  g.addColorStop(0.55, p.color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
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

function drawFirefly(ctx, p, glowBoost) {
  const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase * 3.2));
  const r = p.size * (0.72 + 0.42 * pulse) * Math.min(1.35, 0.85 + 0.2 * glowBoost);
  ctx.globalAlpha *= pulse;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.8);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.28, p.color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.8, 0, Math.PI * 2);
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

function drawSparkle(ctx, p, glowBoost) {
  const s = p.size * 0.75 * (0.65 + 0.35 * Math.sin(p.phase * 4));
  ctx.fillStyle = p.color;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 4 * glowBoost;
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
  ctx.fillStyle = p.color;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 3 * glowBoost;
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

function drawSkyLantern(ctx, p, glowBoost) {
  const s = p.size * 0.7;
  const g = ctx.createRadialGradient(0, s * 0.15, 0, 0, s * 0.15, s * 2.1 * Math.min(1.3, glowBoost));
  g.addColorStop(0, "rgba(253, 224, 71, 0.65)");
  g.addColorStop(1, "rgba(251, 146, 60, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, s * 0.15, s * 2.1 * Math.min(1.3, glowBoost), 0, Math.PI * 2);
  ctx.fill();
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

function drawHeart(ctx, p, glowBoost) {
  const s = p.size * 0.54;
  ctx.fillStyle = p.color;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 4 * glowBoost;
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

function drawParticle(ctx, p, isDark, glowBoost) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = clamp(p.alpha, 0, 1);

  switch (p.kind) {
    case "petal": drawPetal(ctx, p); break;
    case "snowflake": drawSnowflake(ctx, p, isDark, glowBoost); break;
    case "snowdot": drawSnowdot(ctx, p, isDark); break;
    case "maple": drawMaple(ctx, p); break;
    case "ginkgo": drawGinkgo(ctx, p); break;
    case "firefly": drawFirefly(ctx, p, glowBoost); break;
    case "bubble": drawBubble(ctx, p); break;
    case "gold-foil": drawGoldFoil(ctx, p, glowBoost); break;
    case "confetti": drawConfetti(ctx, p); break;
    case "sky-lantern": drawSkyLantern(ctx, p, glowBoost); break;
    case "osmanthus": drawOsmanthus(ctx, p); break;
    case "bamboo": drawBamboo(ctx, p); break;
    case "heart": drawHeart(ctx, p, glowBoost); break;
    case "bat": drawBat(ctx, p); break;
    case "ghost": drawGhost(ctx, p); break;
    case "ember":
    case "sprout-spark":
    case "sparkle":
    default:
      drawSparkle(ctx, p, glowBoost);
      break;
  }
  ctx.restore();
}

/* ──────────────── 顶边特色彩蛋装饰（随强度档位提升丰度） ──────────────── */

function drawMiniStar(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawChineseLantern(ctx, lx, yTop, scale, time, phase) {
  const sway = Math.sin(time * 2.0 + phase) * 0.12;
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

  const lg = ctx.createRadialGradient(0, 2, 0, 0, 2, 19);
  lg.addColorStop(0, "rgba(251, 191, 36, 0.65)");
  lg.addColorStop(0.55, "rgba(239, 68, 68, 0.25)");
  lg.addColorStop(1, "rgba(220, 38, 38, 0)");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(0, 2, 19, 0, Math.PI * 2);
  ctx.fill();

  // 红灯身 + 竖向金骨纹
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

function drawRimDecor(ctx, theme, cardW, radius, time, isDark, profile) {
  const x0 = SIDE_PAD;
  const x1 = SIDE_PAD + cardW;
  const yTop = TOP_PAD;
  const r = clamp(radius || 16, 6, Math.min(28, cardW * 0.25));
  const richLevel = profile.mult >= 1.5;
  const festiveLevel = profile.mult >= 2.3;
  const amp = clamp(profile.glowBoost, 0.7, 1.75);

  ctx.save();

  if (theme.rimStyle === "snow-frost") {
    const thick = festiveLevel ? 1.45 : richLevel ? 1.2 : 1.0;
    const grad = ctx.createLinearGradient(x0, yTop - 9 * thick, x0, yTop + 4);
    if (isDark) {
      grad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
      grad.addColorStop(1, "rgba(186, 230, 253, 0.42)");
    } else {
      grad.addColorStop(0, "rgba(255, 255, 255, 0.99)");
      grad.addColorStop(1, "rgba(147, 197, 253, 0.62)");
    }
    ctx.fillStyle = grad;
    ctx.shadowColor = isDark ? "rgba(186, 230, 253, 0.68)" : "rgba(59, 130, 246, 0.30)";
    ctx.shadowBlur = 7 * amp;

    const mounds = [
      { start: 0.03, end: 0.35, peak: 5.8 * thick },
      { start: 0.39, end: 0.66, peak: 4.5 * thick },
      { start: 0.70, end: 0.96, peak: 6.2 * thick },
    ];
    for (let i = 0; i < mounds.length; i += 1) {
      const m = mounds[i];
      const sx = x0 + r * 0.62 + (cardW - r * 1.24) * m.start;
      const ex = x0 + r * 0.62 + (cardW - r * 1.24) * m.end;
      const mid = (sx + ex) / 2;
      ctx.beginPath();
      ctx.moveTo(sx, yTop + 1);
      ctx.quadraticCurveTo(sx + (mid - sx) * 0.45, yTop - m.peak, mid, yTop - m.peak * 0.74);
      ctx.quadraticCurveTo(mid + (ex - mid) * 0.55, yTop - m.peak * 1.08, ex, yTop + 1);
      ctx.closePath();
      ctx.fill();
    }
    if (richLevel) {
      const glintPts = [0.16, 0.52, 0.84];
      for (let i = 0; i < glintPts.length; i += 1) {
        const gx = x0 + r + (cardW - r * 2) * glintPts[i];
        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.2 + i * 2.1));
        drawMiniStar(ctx, gx, yTop - 4 * thick, festiveLevel ? 4.8 : 3.6, isDark ? "#e0f2fe" : "#38bdf8", pulse);
      }
    }
  } else if (theme.rimStyle === "christmas-lights") {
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
      const haloR = (festiveLevel ? 15 : richLevel ? 12 : 10);

      const glow = ctx.createRadialGradient(mx, by, 0, mx, by, haloR);
      glow.addColorStop(0, color);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = clamp(0.42 * amp * breathe, 0.15, 0.85);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mx, by, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.72 + 0.28 * breathe;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(mx, by, festiveLevel ? 3.2 : 2.7, festiveLevel ? 4.2 : 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 浓郁/盛典档位：每隔几盏灯下方缀一颗金色星芒小挂饰
      if (richLevel && i % 3 === 1) {
        drawMiniStar(ctx, mx, by + (festiveLevel ? 10 : 8), festiveLevel ? 4.2 : 3.2, "#fde047", 0.5 + 0.5 * breathe);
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
    drawChineseLantern(ctx, x0 + r + 14, yTop, baseScale, time, 0);
    drawChineseLantern(ctx, x1 - r - 14, yTop, baseScale, time, 1.4);
    if (richLevel && cardW > 360) {
      drawChineseLantern(ctx, x0 + r + 48, yTop + 1, baseScale * 0.78, time, 0.7);
      drawChineseLantern(ctx, x1 - r - 48, yTop + 1, baseScale * 0.78, time, 2.2);
    }
    if (festiveLevel) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 3.1);
      drawMiniStar(ctx, x0 + cardW * 0.5, yTop - 6, 5.5, "#fde047", pulse);
    }
  } else if (theme.rimStyle === "moon-glow") {
    const mx = x1 - r - 26;
    const my = yTop - 26;
    const moonR = festiveLevel ? 12.5 : richLevel ? 11 : 9.5;
    const haloR = moonR * (festiveLevel ? 3.2 : 2.7);
    const halo = ctx.createRadialGradient(mx, my, moonR * 0.4, mx, my, haloR);
    halo.addColorStop(0, "rgba(254, 240, 138, 0.92)");
    halo.addColorStop(0.45, "rgba(253, 224, 71, 0.34)");
    halo.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fef9c3";
    ctx.beginPath();
    ctx.arc(mx, my, moonR, 0, Math.PI * 2);
    ctx.fill();

    if (richLevel) {
      // 柔和祥云剪影从月边轻飘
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
        drawMiniStar(ctx, px, yTop - 3, festiveLevel ? 4.4 : 3.4, c1, pulse);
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

  const canvas = doc.createElement("canvas");
  canvas.setAttribute("data-dsc-part", "canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.position = "absolute";
  canvas.style.pointerEvents = "none";
  canvas.style.left = -SIDE_PAD + "px";
  canvas.style.top = -TOP_PAD + "px";
  canvas.style.zIndex = "3";
  cardEl.appendChild(canvas);

  const ctx = canvas.getContext ? canvas.getContext("2d") : null;

  let theme = options.theme;
  let settings = options.settings;
  let isDark = Boolean(options.isDark);
  let reducedMotion = Boolean(options.reducedMotion);
  let cardW = Math.max(240, cardEl.clientWidth || 640);
  let cardH = Math.max(64, cardEl.clientHeight || 110);
  let cardRadius = 16;

  let particles = [];
  let fireworks = [];
  let spawnAcc = 0;
  let fwCooldown = rand(1.1, 2.2);
  let windGust = 0;
  let rafId = null;
  let lastTs = 0;
  let elapsed = 0;
  let disposed = false;

  function currentProfile() {
    return intensityProfile(settings.intensity);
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

  function resize() {
    if (disposed) return;
    const rect = typeof cardEl.getBoundingClientRect === "function" ? cardEl.getBoundingClientRect() : null;
    cardW = Math.max(200, Math.round((rect && rect.width) || cardEl.clientWidth || 640));
    cardH = Math.max(56, Math.round((rect && rect.height) || cardEl.clientHeight || 110));
    if (win.getComputedStyle) {
      const r = parseFloat(win.getComputedStyle(cardEl).borderTopLeftRadius);
      if (!Number.isNaN(r)) cardRadius = r;
    }
    const totalW = cardW + SIDE_PAD * 2;
    const totalH = cardH + TOP_PAD + BOTTOM_PAD;
    const dpr = Math.min(2, win.devicePixelRatio || 1);
    canvas.style.width = totalW + "px";
    canvas.style.height = totalH + "px";
    canvas.width = Math.round(totalW * dpr);
    canvas.height = Math.round(totalH * dpr);
    if (ctx && typeof ctx.setTransform === "function") {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function spawnParticle(burstOrigin) {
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
        kind,
        color: pick(palette),
        x: burstOrigin.x + rand(-22, 22),
        y: burstOrigin.y + rand(-6, 6),
        vx: Math.cos(angle) * speed + theme.wind * 0.35,
        vy: Math.sin(angle) * speed,
        size: size * rand(0.92, 1.25),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-3.8, 3.8),
        phase: rand(0, Math.PI * 2),
        alpha: 0.98,
        life: 0,
        maxLife: rand(1.2, 2.4),
        burst: true,
      });
      return;
    }

    particles.push({
      kind,
      color: pick(palette),
      x: rand(SIDE_PAD * 0.35, totalW - SIDE_PAD * 0.35),
      y: rising ? totalH - rand(4, 28) : rand(2, TOP_PAD * 0.62),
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
    });
  }

  function spawnFirework(cx) {
    const prof = currentProfile();
    const palette = theme.fireworkPalette || (isDark ? theme.colorsDark : theme.colorsLight);
    const x = typeof cx === "number" ? cx : rand(SIDE_PAD + 38, SIDE_PAD + cardW - 38);
    const y = rand(14, TOP_PAD - 14);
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

  function step(dt) {
    elapsed += dt;
    const prof = currentProfile();
    const mult = prof.mult * (reducedMotion ? 0.35 : 1);
    const maxCount = Math.max(4, Math.round(theme.maxParticles * mult));
    const totalW = cardW + SIDE_PAD * 2;
    const totalH = cardH + TOP_PAD + BOTTOM_PAD;

    windGust *= Math.pow(0.18, dt);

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
        p.vy += 84 * dt;
        p.vx *= Math.pow(0.55, dt);
      } else {
        p.vx += (Math.sin(p.phase) * 11 + windGust) * dt;
        p.vx = clamp(p.vx, -72, 72);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const t = p.life / p.maxLife;
      const fadeIn = Math.min(1, p.life / 0.32);
      const fadeOut = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
      const baseAlpha = p.burst ? 0.98 : clamp(0.84 * (0.9 + 0.1 * prof.glowBoost), 0.72, 0.96);
      p.alpha = fadeIn * fadeOut * baseAlpha;

      const inBounds = p.x > -28 && p.x < totalW + 28 && p.y > -28 && p.y < totalH + 28;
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
    if (!settings.enabled) return;

    const prof = currentProfile();
    if (settings.rimDecor) {
      drawRimDecor(ctx, theme, cardW, cardRadius, elapsed, isDark, prof);
    }

    for (let i = 0; i < particles.length; i += 1) {
      drawParticle(ctx, particles[i], isDark, prof.glowBoost);
    }

    for (let i = 0; i < fireworks.length; i += 1) {
      const f = fireworks[i];
      const a = Math.max(0, 1 - f.life / f.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 7 * prof.glowBoost;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * (0.6 + 0.4 * a), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function tick(ts) {
    if (disposed) return;
    if (doc.hidden || !settings.enabled) {
      rafId = null;
      return;
    }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    step(dt);
    render();
    rafId = win.requestAnimationFrame(tick);
  }

  function ensureRunning() {
    if (disposed || !settings.enabled || doc.hidden) return;
    if (rafId === null && typeof win.requestAnimationFrame === "function") {
      lastTs = 0;
      rafId = win.requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId !== null && typeof win.cancelAnimationFrame === "function") {
      win.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function onVisibilityChange() {
    if (doc.hidden) stopLoop();
    else ensureRunning();
  }

  let ro = null;
  if (typeof win.ResizeObserver === "function") {
    ro = new win.ResizeObserver(() => resize());
    ro.observe(cardEl);
  }
  doc.addEventListener("visibilitychange", onVisibilityChange);

  resize();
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
      if (next.theme) theme = next.theme;
      if (next.settings) settings = next.settings;
      if (typeof next.isDark === "boolean") isDark = next.isDark;
      if (typeof next.reducedMotion === "boolean") reducedMotion = next.reducedMotion;
      if (themeChanged) {
        particles = [];
        fireworks = [];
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
      if (kind === "send" && (theme.hasFireworks || (theme.festiveSparkleBurst && prof.mult >= 1.5))) {
        spawnFirework(origin.x);
        if (prof.mult >= 2.3) {
          spawnFirework(rand(SIDE_PAD + 48, SIDE_PAD + Math.max(72, cardW - 48)));
        }
      }
      ensureRunning();
    },
    getStats() {
      return {
        themeId: theme.id,
        intensity: settings.intensity,
        particleCount: particles.length,
        fireworkCount: fireworks.length,
        running: rafId !== null,
        disposed,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      doc.removeEventListener("visibilitychange", onVisibilityChange);
      if (ro) {
        try { ro.disconnect(); } catch { /* ignore */ }
      }
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      try {
        cardEl.style.boxShadow = prevBoxShadow;
        cardEl.style.borderColor = prevBorderColor;
        if (forcedRelative) cardEl.style.position = prevPosition;
      } catch { /* ignore */ }
      particles = [];
      fireworks = [];
    },
  };
}
