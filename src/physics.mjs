/**
 * 轻量级物理状态引擎：
 *   1. 动态雪脊高度场（64 采样点）：雪花落边自然堆高、高斯平滑、点击雕出缺口、发送/清空一阵风横扫吹散。
 *   2. 卡内霜层融化动力学：打字时平滑融霜，静置空闲后缓缓重新凝霜。
 *   3. 鼠标微风场与灯笼摆动冲量：光标划过对邻近粒子施加有上限的风力推开效果，不拦截任何鼠标事件。
 */

function clampPhys(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export const POINTER_GUST_CONFIG = {
  winter:            { gain: 0.68, capX: 72, capY: 42, radius: 92 },
  christmas:         { gain: 0.68, capX: 74, capY: 42, radius: 94 },
  spring:            { gain: 0.62, capX: 90, capY: 56, radius: 96 },
  summer:            { gain: 0.38, capX: 60, capY: 40, radius: 86 },
  autumn:            { gain: 0.56, capX: 96, capY: 60, radius: 98 },
  "spring-festival": { gain: 0.55, capX: 82, capY: 48, radius: 94 },
  "lantern-festival":{ gain: 0.44, capX: 64, capY: 38, radius: 88 },
  "mid-autumn":      { gain: 0.52, capX: 80, capY: 48, radius: 92 },
  "dragon-boat":     { gain: 0.58, capX: 92, capY: 54, radius: 96 },
  qixi:              { gain: 0.45, capX: 68, capY: 42, radius: 88 },
  valentines:        { gain: 0.52, capX: 78, capY: 48, radius: 92 },
  "new-year":        { gain: 0.56, capX: 84, capY: 50, radius: 94 },
  "national-day":    { gain: 0.56, capX: 84, capY: 50, radius: 94 },
  halloween:         { gain: 0.60, capX: 90, capY: 52, radius: 96 },
};

export function createSnowRidge(binCount = 64) {
  const n = Math.max(16, binCount | 0);
  const heights = new Float32Array(n);
  const tmp = new Float32Array(n);

  function edgeMask(i) {
    const t = i / (n - 1);
    const fade = Math.min(t / 0.08, (1 - t) / 0.08, 1);
    return fade * fade * (3 - 2 * fade);
  }

  function seed(maxHeight = 6) {
    const h = clampPhys(maxHeight, 1.5, 18);
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      // 柔和不对称三峰自然积雪初态
      const wave =
        0.46 +
        0.26 * Math.sin(t * Math.PI * 3.0 + 0.35) +
        0.18 * Math.sin(t * Math.PI * 5.2 - 0.8) +
        0.10 * Math.cos(t * Math.PI * 2.0);
      heights[i] = Math.max(0, wave * h * 0.62 * edgeMask(i));
    }
  }

  function deposit(normX, amount, maxHeight = 12) {
    const cx = clampPhys(normX, 0, 1) * (n - 1);
    const spread = 2.6;
    const lo = Math.max(0, Math.floor(cx - spread * 2));
    const hi = Math.min(n - 1, Math.ceil(cx + spread * 2));
    for (let i = lo; i <= hi; i += 1) {
      const d = (i - cx) / spread;
      const w = Math.exp(-0.5 * d * d);
      const cap = maxHeight * edgeMask(i);
      heights[i] = Math.min(cap, heights[i] + amount * w * edgeMask(i));
    }
  }

  function carve(normX, radiusNorm = 0.075, depth = 5.5) {
    const cx = clampPhys(normX, 0, 1) * (n - 1);
    const radBins = Math.max(2, radiusNorm * (n - 1));
    const lo = Math.max(0, Math.floor(cx - radBins));
    const hi = Math.min(n - 1, Math.ceil(cx + radBins));
    let removed = 0;
    for (let i = lo; i <= hi; i += 1) {
      const d = (i - cx) / radBins;
      if (Math.abs(d) >= 1) continue;
      const factor = 0.5 * (1 + Math.cos(d * Math.PI));
      const before = heights[i];
      const next = Math.max(0, before - depth * factor);
      removed += before - next;
      heights[i] = next;
    }
    return removed;
  }

  function sweepRange(fromNorm, toNorm, shaveFraction = 0.72) {
    const a = Math.max(0, Math.floor(clampPhys(fromNorm, 0, 1) * (n - 1)));
    const b = Math.min(n - 1, Math.ceil(clampPhys(toNorm, 0, 1) * (n - 1)));
    const swept = [];
    for (let i = a; i <= b; i += 1) {
      const before = heights[i];
      if (before > 0.35) {
        const lost = before * clampPhys(shaveFraction, 0.2, 0.95);
        heights[i] = Math.max(0, before - lost);
        swept.push({ normX: i / (n - 1), amount: lost, heightBefore: before });
      }
    }
    return swept;
  }

  function relax(dt, maxHeight = 12, regrowRate = 0.14) {
    const k = clampPhys(dt * 1.4, 0, 0.22);
    for (let i = 0; i < n; i += 1) {
      const l = i > 0 ? heights[i - 1] : 0;
      const c = heights[i];
      const r = i < n - 1 ? heights[i + 1] : 0;
      const avg = (l + c * 2 + r) * 0.25;
      let next = c + (avg - c) * k;
      // 极缓自然微补雪，防止完全被吹空后长时间光秃
      const targetFloor = maxHeight * 0.22 * edgeMask(i);
      if (next < targetFloor) {
        next = Math.min(targetFloor, next + regrowRate * dt);
      }
      tmp[i] = clampPhys(next, 0, maxHeight * edgeMask(i));
    }
    heights.set(tmp);
  }

  function sample(normX) {
    const f = clampPhys(normX, 0, 1) * (n - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(n - 1, i0 + 1);
    const frac = f - i0;
    return heights[i0] * (1 - frac) + heights[i1] * frac;
  }

  function averageHeight() {
    let sum = 0;
    for (let i = 0; i < n; i += 1) sum += heights[i];
    return sum / n;
  }

  return {
    binCount: n,
    heights,
    seed,
    deposit,
    carve,
    sweepRange,
    relax,
    sample,
    averageHeight,
  };
}

/**
 * 霜层融化状态机：
 *   - 空闲无输入时霜层缓慢凝结至 1.0；
 *   - 打字 / 草稿增长时平滑融化；
 *   - 文本清空后等待短暂停顿再缓缓复霜。
 */
export function createFrostState() {
  let level = 0.85;
  let target = 0.92;
  let idleSeconds = 4;
  let lastDraftLen = 0;

  return {
    notifyDraft(len) {
      const cur = Math.max(0, len | 0);
      const grew = cur > lastDraftLen;
      const cleared = lastDraftLen >= 2 && cur === 0;
      lastDraftLen = cur;
      if (grew) {
        idleSeconds = 0;
        const meltDepth = clampPhys(cur / 32, 0.22, 0.92);
        target = Math.min(target, 1 - meltDepth);
      } else if (cur > 0) {
        idleSeconds = 0;
        target = Math.min(0.65, 1 - clampPhys(cur / 40, 0.15, 0.88));
      } else if (cleared) {
        idleSeconds = 0;
        target = 0.25;
      }
      return { grew, cleared };
    },
    step(dt) {
      idleSeconds += dt;
      if (lastDraftLen === 0 && idleSeconds > 2.4) {
        target = Math.min(1, target + dt * 0.14);
      } else if (lastDraftLen > 0 && idleSeconds > 6.5) {
        const floor = Math.max(0.12, 0.72 - lastDraftLen * 0.015);
        if (target < floor) target = Math.min(floor, target + dt * 0.06);
      }
      const rate = target < level ? 3.2 : 0.75; // 融霜快、复霜缓
      level += (target - level) * Math.min(1, dt * rate);
      level = clampPhys(level, 0.06, 1);
      return level;
    },
    getLevel() {
      return level;
    },
    reset() {
      level = 0.85;
      target = 0.92;
      idleSeconds = 4;
      lastDraftLen = 0;
    },
  };
}

/**
 * 鼠标微风力场：给半径内的粒子施加有上限的风速推力。
 */
export function applyPointerWind(particles, px, py, vx, vy, themeId) {
  const speed = Math.hypot(vx, vy);
  if (speed < 12) return 0;
  const cfg = POINTER_GUST_CONFIG[themeId] || POINTER_GUST_CONFIG.winter;
  const r2 = cfg.radius * cfg.radius;
  const pushX = clampPhys(vx * cfg.gain, -cfg.capX, cfg.capX);
  const pushY = clampPhys(vy * cfg.gain * 0.55 - Math.min(18, speed * 0.04), -cfg.capY, cfg.capY);
  let affected = 0;

  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    const dx = p.x - px;
    const dy = p.y - py;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r2) continue;
    const falloff = 1 - Math.sqrt(d2) / cfg.radius;
    const w = falloff * falloff;
    p.vx = clampPhys(p.vx + pushX * w, -120, 120);
    p.vy = clampPhys(p.vy + pushY * w, -110, 110);
    p.vrot = clampPhys(p.vrot + (pushX > 0 ? 1.4 : -1.4) * w, -6, 6);
    affected += 1;
  }
  return affected;
}
