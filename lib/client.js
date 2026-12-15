/**
 * dsh-seasonal-composer — 客户端产物（由 scripts/build.mjs 自动生成，请勿直接手改）
 * 兼容 DeepSeek Harness 0.2.x / 0.3.0-rc.1 / 0.3.x+
 */
window.__ModuleLoader__.load({
  id: "dsh-seasonal-composer",
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;

    var React = require("react");
    var ReactDOM = require("react-dom");

    /* ── calendar.mjs ── */
    /**
     * 气象学四季与农历/公历节日解析引擎
     *
     * - 气象学四季（WMO / 中国气象局标准）：
     *   北半球：春 3–5 月 (MAM)、夏 6–8 月 (JJA)、秋 9–11 月 (SON)、冬 12–2 月 (DJF)
     *   南半球：相对北半球偏移 6 个月
     * - 农历转换：使用运行环境内置 ICU (`Intl.DateTimeFormat('en-u-ca-chinese')`)，
     *   按 Asia/Shanghai 时区精确计算朔望月、闰月与大小月除夕。
     */
    
    const LUNAR_MONTH_NAMES = [
      "", "正月", "二月", "三月", "四月", "五月", "六月",
      "七月", "八月", "九月", "十月", "冬月", "腊月"
    ];
    
    const LUNAR_DAY_NAMES = [
      "",
      "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
      "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
      "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十"
    ];
    
    let cachedLunarFormatter = null;
    let cachedSolarFormatter = null;
    
    function getLunarFormatter() {
      if (cachedLunarFormatter) return cachedLunarFormatter;
      try {
        cachedLunarFormatter = new Intl.DateTimeFormat("en-u-ca-chinese", {
          year: "numeric",
          month: "numeric",
          day: "numeric",
          timeZone: "Asia/Shanghai",
        });
      } catch {
        cachedLunarFormatter = null;
      }
      return cachedLunarFormatter;
    }
    
    function getSolarFormatter(timeZone) {
      if (!timeZone) {
        if (cachedSolarFormatter) return cachedSolarFormatter;
        try {
          cachedSolarFormatter = new Intl.DateTimeFormat("en-CA", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          });
        } catch {
          cachedSolarFormatter = null;
        }
        return cachedSolarFormatter;
      }
      try {
        return new Intl.DateTimeFormat("en-CA", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          timeZone,
        });
      } catch {
        return null;
      }
    }
    function getSolarYmd(date = new Date(), timeZone = undefined) {
      const d = date instanceof Date ? date : new Date(date);
      const fmt = getSolarFormatter(timeZone);
      if (fmt && typeof fmt.formatToParts === "function") {
        const parts = fmt.formatToParts(d);
        let y = 0;
        let m = 0;
        let day = 0;
        for (let i = 0; i < parts.length; i += 1) {
          if (parts[i].type === "year") y = Number(parts[i].value);
          else if (parts[i].type === "month") m = Number(parts[i].value);
          else if (parts[i].type === "day") day = Number(parts[i].value);
        }
        if (y && m && day) return { year: y, month: m, day };
      }
      return {
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        day: d.getDate(),
      };
    }
    
    /**
     * 将 Date 转为农历（基于 Asia/Shanghai，保证全球设备都能准确匹配中国传统节日）。
     * 返回 { year, month, day, isLeap, label }，环境不支持时返回 null。
     */
    function getChineseLunarDate(date = new Date()) {
      const fmt = getLunarFormatter();
      if (!fmt) return null;
      try {
        const d = date instanceof Date ? date : new Date(date);
        const parts = fmt.formatToParts(d);
        let year = 0;
        let rawMonth = "";
        let day = 0;
        for (let i = 0; i < parts.length; i += 1) {
          const p = parts[i];
          if (p.type === "relatedYear" || p.type === "year") {
            const parsed = parseInt(p.value, 10);
            if (!Number.isNaN(parsed)) year = parsed;
          } else if (p.type === "month") {
            rawMonth = String(p.value || "");
          } else if (p.type === "day") {
            day = parseInt(p.value, 10) || 0;
          }
        }
        const isLeap = /bis|leap/i.test(rawMonth);
        const month = parseInt(rawMonth.replace(/[^0-9]/g, ""), 10) || 0;
        if (!month || !day) return null;
        const monthLabel = (isLeap ? "闰" : "") + (LUNAR_MONTH_NAMES[month] || (month + "月"));
        const dayLabel = LUNAR_DAY_NAMES[day] || (day + "日");
        return {
          year,
          month,
          day,
          isLeap,
          label: monthLabel + dayLabel,
        };
      } catch {
        return null;
      }
    }
    
    /**
     * 判定是否为农历除夕（自动兼容腊月廿九小月除夕与腊月三十大月除夕）。
     */
    function isChineseNewYearEve(date = new Date()) {
      const d = date instanceof Date ? date : new Date(date);
      const tomorrow = new Date(d.getTime() + 86400000);
      const nextLunar = getChineseLunarDate(tomorrow);
      return Boolean(nextLunar && !nextLunar.isLeap && nextLunar.month === 1 && nextLunar.day === 1);
    }
    
    /**
     * 气象学四季划分（北半球默认，可选南半球）
     * @returns {"spring"|"summer"|"autumn"|"winter"}
     */
    function getMeteorologicalSeason(date = new Date(), hemisphere = "north", timeZone = undefined) {
      const { month } = getSolarYmd(date, timeZone);
      const north =
        month >= 3 && month <= 5
          ? "spring"
          : month >= 6 && month <= 8
            ? "summer"
            : month >= 9 && month <= 11
              ? "autumn"
              : "winter";
      if (hemisphere === "south") {
        const flip = { spring: "autumn", summer: "winter", autumn: "spring", winter: "summer" };
        return flip[north];
      }
      return north;
    }
    function getSeasonCode(season, hemisphere = "north") {
      const northCodes = { spring: "MAM · 3–5月", summer: "JJA · 6–8月", autumn: "SON · 9–11月", winter: "DJF · 12–2月" };
      const southCodes = { spring: "SON · 9–11月", summer: "DJF · 12–2月", autumn: "MAM · 3–5月", winter: "JJA · 6–8月" };
      return (hemisphere === "south" ? southCodes : northCodes)[season] || "";
    }
    
    /**
     * 节日解析（带合理节庆窗口与优先级；农历闰月不触发传统节日）
     * 返回匹配的节日 ID 或 null。
     */
    function detectFestival(date = new Date(), timeZone = undefined) {
      const d = date instanceof Date ? date : new Date(date);
      const solar = getSolarYmd(d, timeZone);
      const lunar = getChineseLunarDate(d);
    
      // 1. 春节（除夕 ～ 正月初七）— 最高优先级
      if (isChineseNewYearEve(d)) return "spring-festival";
      if (lunar && !lunar.isLeap && lunar.month === 1 && lunar.day >= 1 && lunar.day <= 7) {
        return "spring-festival";
      }
    
      // 2. 元宵节（正月十四 ～ 十六）
      if (lunar && !lunar.isLeap && lunar.month === 1 && lunar.day >= 14 && lunar.day <= 16) {
        return "lantern-festival";
      }
    
      // 3. 圣诞节（12月23日 ～ 12月26日）
      if (solar.month === 12 && solar.day >= 23 && solar.day <= 26) {
        return "christmas";
      }
    
      // 4. 元旦跨年（12月31日 ～ 1月2日）
      if ((solar.month === 12 && solar.day === 31) || (solar.month === 1 && solar.day <= 2)) {
        return "new-year";
      }
    
      // 5. 中秋节（八月十四 ～ 八月十六）
      if (lunar && !lunar.isLeap && lunar.month === 8 && lunar.day >= 14 && lunar.day <= 16) {
        return "mid-autumn";
      }
    
      // 6. 国庆节（10月1日 ～ 10月3日）
      if (solar.month === 10 && solar.day >= 1 && solar.day <= 3) {
        return "national-day";
      }
    
      // 7. 端午节（五月初四 ～ 五月初六）
      if (lunar && !lunar.isLeap && lunar.month === 5 && lunar.day >= 4 && lunar.day <= 6) {
        return "dragon-boat";
      }
    
      // 8. 七夕节（七月初七）
      if (lunar && !lunar.isLeap && lunar.month === 7 && lunar.day === 7) {
        return "qixi";
      }
    
      // 9. 情人节（2月14日）
      if (solar.month === 2 && solar.day === 14) {
        return "valentines";
      }
    
      // 10. 万圣节（10月30日 ～ 11月1日）
      if ((solar.month === 10 && solar.day >= 30) || (solar.month === 11 && solar.day === 1)) {
        return "halloween";
      }
    
      return null;
    }
    
    /**
     * 结合当前日期与用户设置解析最终生效的主题状态
     */
    function resolveActiveState(settings, date = new Date(), timeZone = undefined) {
      const hemisphere = settings && settings.hemisphere === "south" ? "south" : "north";
      const solar = getSolarYmd(date, timeZone);
      const lunar = getChineseLunarDate(date);
      const naturalSeason = getMeteorologicalSeason(date, hemisphere, timeZone);
      const naturalFestival = detectFestival(date, timeZone);
    
      const override = settings && settings.override ? String(settings.override) : "auto";
      const festivalsEnabled = !settings || settings.festivals !== false;
    
      let activeId = naturalSeason;
      let source = "season";
      if (override && override !== "auto") {
        activeId = override;
        source = "manual";
      } else if (festivalsEnabled && naturalFestival) {
        activeId = naturalFestival;
        source = "festival";
      }
    
      return {
        activeId,
        source,
        naturalSeason,
        naturalFestival,
        hemisphere,
        solar,
        solarLabel:
          solar.year +
          "-" +
          String(solar.month).padStart(2, "0") +
          "-" +
          String(solar.day).padStart(2, "0"),
        lunar,
        lunarLabel: lunar ? "农历" + lunar.label : "",
        seasonCode: getSeasonCode(naturalSeason, hemisphere),
      };
    }
    
    /* ── themes.mjs ── */
    /**
     * 四季与 10 大节日视觉主题定义（同时精细调校浅色 / 深色主题对比度）
     */
    const SEASON_IDS = ["spring", "summer", "autumn", "winter"];
    const FESTIVAL_IDS = [
      "spring-festival",
      "christmas",
      "lantern-festival",
      "mid-autumn",
      "new-year",
      "dragon-boat",
      "qixi",
      "valentines",
      "national-day",
      "halloween",
    ];
    const THEMES = {
      /* ──────────────── 四季（气象学标准） ──────────────── */
      spring: {
        id: "spring",
        kind: "season",
        icon: "🌸",
        svgIcon: "spring",
        label: "春季",
        shortLabel: "春季",
        subtitle: "落樱微风 · 新芽晨曦",
        monthsNorth: "3–5月",
        monthsSouth: "9–11月",
        rimStyle: "blossom",
        accentLight: "#ec4899",
        accentDark: "#f9a8d4",
        glowLight: "rgba(244, 114, 182, 0.26)",
        glowDark: "rgba(249, 168, 212, 0.34)",
        borderLight: "rgba(236, 72, 153, 0.36)",
        borderDark: "rgba(249, 168, 212, 0.42)",
        particleKinds: ["petal", "petal", "petal", "sprout-spark"],
        colorsLight: ["#f472b6", "#fb7185", "#fda4af", "#f9a8d4", "#86efac"],
        colorsDark: ["#fbcfe8", "#f9a8d4", "#fda4af", "#ffffff", "#bbf7d0"],
        maxParticles: 28,
        spawnRate: 4.0,
        gravity: 20,
        wind: 18,
        sizeRange: [5.5, 10.8],
        riseMode: false,
        hasFireworks: false,
      },
      summer: {
        id: "summer",
        kind: "season",
        icon: "☀️",
        svgIcon: "summer",
        label: "夏季",
        shortLabel: "夏季",
        subtitle: "流萤晴海 · 仲夏微光",
        monthsNorth: "6–8月",
        monthsSouth: "12–2月",
        rimStyle: "ocean-breeze",
        accentLight: "#0284c7",
        accentDark: "#38bdf8",
        glowLight: "rgba(14, 165, 233, 0.24)",
        glowDark: "rgba(56, 189, 248, 0.34)",
        borderLight: "rgba(14, 165, 233, 0.36)",
        borderDark: "rgba(56, 189, 248, 0.44)",
        particleKinds: ["firefly", "firefly", "bubble", "sparkle"],
        colorsLight: ["#0ea5e9", "#38bdf8", "#f59e0b", "#14b8a6", "#facc15"],
        colorsDark: ["#7dd3fc", "#fde047", "#38bdf8", "#5eead4", "#fef08a"],
        maxParticles: 28,
        spawnRate: 3.6,
        gravity: -10,
        wind: 10,
        sizeRange: [2.8, 6.8],
        riseMode: true,
        hasFireworks: false,
      },
      autumn: {
        id: "autumn",
        kind: "season",
        icon: "🍁",
        svgIcon: "autumn",
        label: "秋季",
        shortLabel: "秋季",
        subtitle: "枫叶银杏 · 琥珀暖风",
        monthsNorth: "9–11月",
        monthsSouth: "3–5月",
        rimStyle: "autumn-leaves",
        accentLight: "#ea580c",
        accentDark: "#fb923c",
        glowLight: "rgba(234, 88, 12, 0.24)",
        glowDark: "rgba(251, 146, 60, 0.34)",
        borderLight: "rgba(234, 88, 12, 0.36)",
        borderDark: "rgba(251, 146, 60, 0.42)",
        particleKinds: ["maple", "maple", "ginkgo", "ginkgo"],
        colorsLight: ["#ea580c", "#dc2626", "#d97706", "#f59e0b", "#b45309"],
        colorsDark: ["#fb923c", "#f87171", "#fbbf24", "#fcd34d", "#fdba74"],
        maxParticles: 26,
        spawnRate: 3.5,
        gravity: 24,
        wind: 22,
        sizeRange: [6.5, 11.8],
        riseMode: false,
        hasFireworks: false,
      },
      winter: {
        id: "winter",
        kind: "season",
        icon: "❄️",
        svgIcon: "winter",
        label: "冬季",
        shortLabel: "冬季",
        subtitle: "飞雪凝霜 · 冰晶微积",
        monthsNorth: "12–2月",
        monthsSouth: "6–8月",
        rimStyle: "snow-frost",
        accentLight: "#2563eb",
        accentDark: "#93c5fd",
        glowLight: "rgba(59, 130, 246, 0.24)",
        glowDark: "rgba(147, 197, 253, 0.36)",
        borderLight: "rgba(59, 130, 246, 0.34)",
        borderDark: "rgba(186, 230, 253, 0.46)",
        particleKinds: ["snowflake", "snowflake", "snowdot", "snowdot"],
        colorsLight: ["#3b82f6", "#60a5fa", "#93c5fd", "#0284c7", "#cbd5e1"],
        colorsDark: ["#ffffff", "#e0f2fe", "#bae6fd", "#dbeafe", "#93c5fd"],
        maxParticles: 34,
        spawnRate: 5.0,
        gravity: 22,
        wind: 8,
        sizeRange: [2.6, 8.2],
        riseMode: false,
        hasFireworks: false,
      },
    
      /* ──────────────── 节日限定特效 ──────────────── */
      "spring-festival": {
        id: "spring-festival",
        kind: "festival",
        icon: "🏮",
        label: "春节",
        shortLabel: "春节",
        subtitle: "红灯鎏金 · 繁花微焰",
        rimStyle: "spring-lanterns",
        accentLight: "#dc2626",
        accentDark: "#f87171",
        glowLight: "rgba(220, 38, 38, 0.30)",
        glowDark: "rgba(239, 68, 68, 0.42)",
        borderLight: "rgba(220, 38, 38, 0.48)",
        borderDark: "rgba(251, 191, 36, 0.52)",
        particleKinds: ["gold-foil", "gold-foil", "sparkle", "ember"],
        colorsLight: ["#dc2626", "#f59e0b", "#fbbf24", "#ef4444", "#eab308"],
        colorsDark: ["#fca5a5", "#fde047", "#fbbf24", "#f87171", "#fffbeb"],
        maxParticles: 38,
        spawnRate: 5.2,
        gravity: 16,
        wind: 6,
        sizeRange: [3.4, 8.2],
        riseMode: false,
        hasFireworks: true,
        fireworkPalette: ["#ef4444", "#fbbf24", "#fde047", "#fb7185", "#ffffff"],
      },
      christmas: {
        id: "christmas",
        kind: "festival",
        icon: "🎄",
        label: "圣诞节",
        shortLabel: "圣诞",
        subtitle: "复古彩灯串 · 圣诞飞雪",
        rimStyle: "christmas-lights",
        accentLight: "#16a34a",
        accentDark: "#4ade80",
        glowLight: "rgba(22, 163, 74, 0.25)",
        glowDark: "rgba(74, 222, 128, 0.32)",
        borderLight: "rgba(220, 38, 38, 0.38)",
        borderDark: "rgba(250, 204, 21, 0.44)",
        particleKinds: ["snowflake", "snowflake", "snowdot", "sparkle"],
        colorsLight: ["#dc2626", "#16a34a", "#f59e0b", "#3b82f6", "#60a5fa"],
        colorsDark: ["#ffffff", "#e0f2fe", "#fde047", "#fca5a5", "#86efac"],
        maxParticles: 38,
        spawnRate: 5.4,
        gravity: 21,
        wind: 7,
        sizeRange: [2.8, 8.4],
        riseMode: false,
        hasFireworks: false,
        festiveSparkleBurst: true,
      },
      "lantern-festival": {
        id: "lantern-festival",
        kind: "festival",
        icon: "🪔",
        label: "元宵节",
        shortLabel: "元宵",
        subtitle: "暖橙天灯 · 缓缓升空",
        rimStyle: "sky-lanterns",
        accentLight: "#d97706",
        accentDark: "#fbbf24",
        glowLight: "rgba(245, 158, 11, 0.28)",
        glowDark: "rgba(251, 191, 36, 0.38)",
        borderLight: "rgba(217, 119, 6, 0.42)",
        borderDark: "rgba(251, 191, 36, 0.48)",
        particleKinds: ["sky-lantern", "sky-lantern", "ember", "sparkle"],
        colorsLight: ["#f59e0b", "#ea580c", "#dc2626", "#fbbf24"],
        colorsDark: ["#fde68a", "#fbbf24", "#fb923c", "#f87171"],
        maxParticles: 26,
        spawnRate: 2.9,
        gravity: -16,
        wind: 5,
        sizeRange: [6.8, 12.2],
        riseMode: true,
        hasFireworks: false,
        festiveSparkleBurst: true,
      },
      "mid-autumn": {
        id: "mid-autumn",
        kind: "festival",
        icon: "🌕",
        label: "中秋节",
        shortLabel: "中秋",
        subtitle: "金桂飘香 · 清辉满月",
        rimStyle: "moon-glow",
        accentLight: "#ca8a04",
        accentDark: "#fde047",
        glowLight: "rgba(234, 179, 8, 0.26)",
        glowDark: "rgba(253, 224, 71, 0.34)",
        borderLight: "rgba(202, 138, 4, 0.38)",
        borderDark: "rgba(253, 224, 71, 0.46)",
        particleKinds: ["osmanthus", "osmanthus", "sparkle", "firefly"],
        colorsLight: ["#eab308", "#f59e0b", "#d97706", "#fbbf24"],
        colorsDark: ["#fef08a", "#fde047", "#fbbf24", "#ffffff"],
        maxParticles: 30,
        spawnRate: 4.0,
        gravity: 16,
        wind: 14,
        sizeRange: [3.4, 6.6],
        riseMode: false,
        hasFireworks: false,
      },
      "new-year": {
        id: "new-year",
        kind: "festival",
        icon: "🎆",
        label: "元旦跨年",
        shortLabel: "元旦",
        subtitle: "香槟星彩 · 跨年礼花",
        rimStyle: "fireworks-trim",
        accentLight: "#d97706",
        accentDark: "#fcd34d",
        glowLight: "rgba(245, 158, 11, 0.26)",
        glowDark: "rgba(252, 211, 77, 0.36)",
        borderLight: "rgba(217, 119, 6, 0.40)",
        borderDark: "rgba(252, 211, 77, 0.48)",
        particleKinds: ["confetti", "gold-foil", "sparkle"],
        colorsLight: ["#f59e0b", "#6366f1", "#ec4899", "#0ea5e9", "#eab308"],
        colorsDark: ["#fde047", "#a5b4fc", "#f9a8d4", "#7dd3fc", "#ffffff"],
        maxParticles: 36,
        spawnRate: 4.6,
        gravity: 22,
        wind: 8,
        sizeRange: [3.6, 8.0],
        riseMode: false,
        hasFireworks: true,
        fireworkPalette: ["#fde047", "#38bdf8", "#f472b6", "#a78bfa", "#ffffff"],
      },
      "dragon-boat": {
        id: "dragon-boat",
        kind: "festival",
        icon: "🎋",
        label: "端午节",
        shortLabel: "端午",
        subtitle: "青翠竹韵 · 碧波安康",
        rimStyle: "bamboo-wave",
        accentLight: "#059669",
        accentDark: "#34d399",
        glowLight: "rgba(5, 150, 105, 0.24)",
        glowDark: "rgba(52, 211, 153, 0.34)",
        borderLight: "rgba(5, 150, 105, 0.38)",
        borderDark: "rgba(52, 211, 153, 0.44)",
        particleKinds: ["bamboo", "bamboo", "sparkle"],
        colorsLight: ["#059669", "#10b981", "#14b8a6", "#65a30d"],
        colorsDark: ["#34d399", "#6ee7b7", "#5eead4", "#a3e635"],
        maxParticles: 26,
        spawnRate: 3.6,
        gravity: 19,
        wind: 16,
        sizeRange: [6.2, 11.0],
        riseMode: false,
        hasFireworks: false,
      },
      qixi: {
        id: "qixi",
        kind: "festival",
        icon: "🌌",
        label: "七夕节",
        shortLabel: "七夕",
        subtitle: "鹊桥星河 · 紫粉微光",
        rimStyle: "starlight-ribbon",
        accentLight: "#7c3aed",
        accentDark: "#c4b5fd",
        glowLight: "rgba(124, 58, 237, 0.26)",
        glowDark: "rgba(196, 181, 253, 0.38)",
        borderLight: "rgba(124, 58, 237, 0.38)",
        borderDark: "rgba(196, 181, 253, 0.48)",
        particleKinds: ["sparkle", "sparkle", "heart", "firefly"],
        colorsLight: ["#8b5cf6", "#ec4899", "#6366f1", "#f472b6"],
        colorsDark: ["#ddd6fe", "#fbcfe8", "#a5b4fc", "#ffffff"],
        maxParticles: 34,
        spawnRate: 4.4,
        gravity: -8,
        wind: 10,
        sizeRange: [3.4, 7.4],
        riseMode: true,
        hasFireworks: false,
      },
      valentines: {
        id: "valentines",
        kind: "festival",
        icon: "💖",
        label: "情人节",
        shortLabel: "情人节",
        subtitle: "玫瑰粉金 · 轻浮爱心",
        rimStyle: "blossom",
        accentLight: "#e11d48",
        accentDark: "#fda4af",
        glowLight: "rgba(225, 29, 72, 0.24)",
        glowDark: "rgba(251, 113, 133, 0.36)",
        borderLight: "rgba(225, 29, 72, 0.38)",
        borderDark: "rgba(253, 164, 175, 0.46)",
        particleKinds: ["heart", "heart", "petal", "sparkle"],
        colorsLight: ["#e11d48", "#f43f5e", "#ec4899", "#fb7185"],
        colorsDark: ["#fda4af", "#f9a8d4", "#fb7185", "#fff1f2"],
        maxParticles: 30,
        spawnRate: 3.8,
        gravity: -12,
        wind: 8,
        sizeRange: [4.4, 8.6],
        riseMode: true,
        hasFireworks: false,
      },
      "national-day": {
        id: "national-day",
        kind: "festival",
        icon: "🎇",
        label: "国庆节",
        shortLabel: "国庆",
        subtitle: "华彩红金 · 盛世礼花",
        rimStyle: "fireworks-trim",
        accentLight: "#dc2626",
        accentDark: "#fbbf24",
        glowLight: "rgba(220, 38, 38, 0.28)",
        glowDark: "rgba(248, 113, 113, 0.38)",
        borderLight: "rgba(220, 38, 38, 0.46)",
        borderDark: "rgba(251, 191, 36, 0.52)",
        particleKinds: ["sparkle", "gold-foil", "ember"],
        colorsLight: ["#dc2626", "#f59e0b", "#ef4444", "#eab308"],
        colorsDark: ["#f87171", "#fde047", "#fbbf24", "#ffffff"],
        maxParticles: 36,
        spawnRate: 4.6,
        gravity: 16,
        wind: 6,
        sizeRange: [3.4, 7.8],
        riseMode: false,
        hasFireworks: true,
        fireworkPalette: ["#ef4444", "#fde047", "#fbbf24", "#fb923c", "#ffffff"],
      },
      halloween: {
        id: "halloween",
        kind: "festival",
        icon: "🎃",
        label: "万圣节",
        shortLabel: "万圣",
        subtitle: "幽紫南瓜 · 漂浮小蝠",
        rimStyle: "spooky-glow",
        accentLight: "#9333ea",
        accentDark: "#c084fc",
        glowLight: "rgba(147, 51, 234, 0.26)",
        glowDark: "rgba(192, 132, 252, 0.38)",
        borderLight: "rgba(234, 88, 12, 0.44)",
        borderDark: "rgba(192, 132, 252, 0.48)",
        particleKinds: ["bat", "bat", "ghost", "sparkle"],
        colorsLight: ["#7e22ce", "#ea580c", "#4c1d95", "#f97316"],
        colorsDark: ["#c084fc", "#fb923c", "#e9d5ff", "#fdba74"],
        maxParticles: 26,
        spawnRate: 3.2,
        gravity: -11,
        wind: 14,
        sizeRange: [6.2, 11.2],
        riseMode: true,
        hasFireworks: false,
      },
    };
    function getThemeById(id) {
      return THEMES[id] || THEMES.winter;
    }
    
    /* ── settings.mjs ── */
    /**
     * 插件设置读写与标准化（localStorage + 自定义广播事件，零外部依赖）
     */
    const SETTINGS_KEY = "dsh-seasonal-composer.settings.v1";
    const SETTINGS_EVENT = "dsh-seasonal-composer:settings-changed";
    const INTENSITY_LEVELS = [
      { id: "whisper", label: "微光", mult: 0.35, sizeBoost: 0.92, glowBoost: 0.72, burstBoost: 0.55, fwBoost: 0.50 },
      { id: "subtle",  label: "轻柔", mult: 0.65, sizeBoost: 0.96, glowBoost: 0.86, burstBoost: 0.78, fwBoost: 0.75 },
      { id: "normal",  label: "标准", mult: 1.00, sizeBoost: 1.00, glowBoost: 1.00, burstBoost: 1.00, fwBoost: 1.00 },
      { id: "rich",    label: "浓郁", mult: 1.85, sizeBoost: 1.10, glowBoost: 1.28, burstBoost: 1.65, fwBoost: 1.65 },
      { id: "festive", label: "盛典", mult: 2.85, sizeBoost: 1.22, glowBoost: 1.60, burstBoost: 2.50, fwBoost: 2.60 },
    ];
    const PERF_MODES = [
      { id: "eco",      label: "省电", fps: 30,  blurFps: 12, maxDpr: 1.0, hint: "30fps · 1×" },
      { id: "balanced", label: "均衡", fps: 60,  blurFps: 18, maxDpr: 1.5, hint: "60fps · 1.5×" },
      { id: "ultra",    label: "高刷", fps: 120, blurFps: 30, maxDpr: 2.0, hint: "120fps · 2×" },
    ];
    const DEFAULT_SETTINGS = {
      enabled: true,
      override: "auto",       // "auto" | season id | festival id
      hemisphere: "north",    // "north" | "south"
      festivals: true,        // 是否在节日窗口自动启用节日特效
      intensity: "normal",    // "whisper" | "subtle" | "normal" | "rich" | "festive"
      perfMode: "balanced",   // "eco" | "balanced" | "ultra"
      typingBurst: true,      // 打字 / 发送时的轻风迸发互动
      rimDecor: true,         // 顶边特色装饰（微积雪 / 圣诞彩灯 / 春节灯笼 / 满月等）
      borderGlow: true,       // 输入框柔和季节氛围光边
      showPill: true,         // 在输入框右侧槽显示小巧季节状态徽章
    };
    
    const VALID_INTENSITIES = new Set(INTENSITY_LEVELS.map((x) => x.id));
    const VALID_PERF_MODES = new Set(PERF_MODES.map((x) => x.id));
    function normalizeSettings(input) {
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
        typingBurst: src.typingBurst !== false,
        rimDecor: src.rimDecor !== false,
        borderGlow: src.borderGlow !== false,
        showPill: src.showPill !== false,
      };
    }
    function readSettings(storage) {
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
    function writeSettings(partial, storage) {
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
    function intensityProfile(intensity) {
      for (let i = 0; i < INTENSITY_LEVELS.length; i += 1) {
        if (INTENSITY_LEVELS[i].id === intensity) return INTENSITY_LEVELS[i];
      }
      return INTENSITY_LEVELS[2];
    }
    function intensityMultiplier(intensity) {
      return intensityProfile(intensity).mult;
    }
    function perfProfile(perfMode) {
      for (let i = 0; i < PERF_MODES.length; i += 1) {
        if (PERF_MODES[i].id === perfMode) return PERF_MODES[i];
      }
      return PERF_MODES[1];
    }
    
    /* ── renderer.mjs ── */
    /**
     * 高性能 Canvas 2D 四季与节日特效渲染引擎
     *
     * 设计纪律：
     *   1. 零逐帧 ctx.shadowBlur 与零逐帧径向渐变分配：所有发光粒子/星芒/雪花/烟花/灯笼晕光均通过离屏精灵缓存一次烘焙，逐帧仅 drawImage。
     *   2. 高刷屏自适应限帧：按 perfMode（省电 30fps / 均衡 60fps / 高刷 120fps）节流 rAF，失焦自动降频，页面隐藏彻底停帧。
     *   3. GPU 独立合成层隔离（translateZ(0) + will-change: transform + contain: layout style paint），避免牵连父级毛玻璃背景重绘。
     *   4. ResizeObserver 经 rAF 合并防抖，杜绝 ResizeObserver loop；pointer-events: none；dispose() 100% 清理还原。
     */
    
    const TOP_PAD = 74;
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
    
    /* ──────────────── 顶边特色彩蛋装饰（零 shadowBlur，复用缓存光晕精灵） ──────────────── */
    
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
    
    function drawChineseLantern(ctx, lx, yTop, scale, time, phase, sprites, dpr) {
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
    
    function drawRimDecor(ctx, theme, cardW, radius, time, isDark, profile, sprites, dpr) {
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
          // 轻柔双层冰霜外晕描边（替代高开销 shadowBlur）
          ctx.strokeStyle = isDark ? "rgba(186, 230, 253, 0.28)" : "rgba(59, 130, 246, 0.16)";
          ctx.lineWidth = 3.2 * Math.min(1.4, amp);
          ctx.stroke();
          ctx.fillStyle = grad;
          ctx.fill();
        }
        if (richLevel) {
          const glintPts = [0.16, 0.52, 0.84];
          for (let i = 0; i < glintPts.length; i += 1) {
            const gx = x0 + r + (cardW - r * 2) * glintPts[i];
            const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.2 + i * 2.1));
            drawMiniStar(ctx, gx, yTop - 4 * thick, festiveLevel ? 4.8 : 3.6, isDark ? "#e0f2fe" : "#38bdf8", pulse, sprites, dpr);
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
        drawChineseLantern(ctx, x0 + r + 14, yTop, baseScale, time, 0, sprites, dpr);
        drawChineseLantern(ctx, x1 - r - 14, yTop, baseScale, time, 1.4, sprites, dpr);
        if (richLevel && cardW > 360) {
          drawChineseLantern(ctx, x0 + r + 48, yTop + 1, baseScale * 0.78, time, 0.7, sprites, dpr);
          drawChineseLantern(ctx, x1 - r - 48, yTop + 1, baseScale * 0.78, time, 2.2, sprites, dpr);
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
    function createSeasonalRenderer(cardEl, options = {}) {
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
      // 提升为独立 GPU 合成层，避免粒子重绘牵连父级输入框毛玻璃背景重新模糊
      canvas.style.transform = "translateZ(0)";
      canvas.style.willChange = "transform";
      canvas.style.contain = "layout style paint";
      cardEl.appendChild(canvas);
    
      const ctx = canvas.getContext ? canvas.getContext("2d") : null;
      const sprites = createSpriteCache(doc);
    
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
      let isFocused = typeof doc.hasFocus === "function" ? doc.hasFocus() : true;
    
      let particles = [];
      let fireworks = [];
      let spawnAcc = 0;
      let fwCooldown = rand(1.1, 2.2);
      let windGust = 0;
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
    
      function resize(force) {
        if (disposed) return;
        const rect = typeof cardEl.getBoundingClientRect === "function" ? cardEl.getBoundingClientRect() : null;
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
          drawRimDecor(ctx, theme, cardW, cardRadius, elapsed, isDark, prof, sprites, currentDpr);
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
        if (doc.hidden || !settings.enabled) {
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
        if (disposed || !settings.enabled || doc.hidden) return;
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
    
      function onVisibilityChange() {
        if (doc.hidden) stopLoop();
        else ensureRunning();
      }
    
      function onFocus() {
        isFocused = true;
      }
    
      function onBlur() {
        isFocused = false;
      }
    
      let ro = null;
      if (typeof win.ResizeObserver === "function") {
        ro = new win.ResizeObserver(() => scheduleResize());
        ro.observe(cardEl);
      }
      doc.addEventListener("visibilitychange", onVisibilityChange);
      if (typeof win.addEventListener === "function") {
        win.addEventListener("focus", onFocus);
        win.addEventListener("blur", onBlur);
      }
    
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
          const darkChanged = typeof next.isDark === "boolean" && next.isDark !== isDark;
          if (next.theme) theme = next.theme;
          if (next.settings) settings = next.settings;
          if (typeof next.isDark === "boolean") isDark = next.isDark;
          if (typeof next.reducedMotion === "boolean") reducedMotion = next.reducedMotion;
          if (themeChanged) {
            particles = [];
            fireworks = [];
          }
          if (perfChanged || darkChanged) {
            resize(true);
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
          const perf = currentPerf();
          return {
            themeId: theme.id,
            intensity: settings.intensity,
            perfMode: perf.id,
            targetFps: isFocused ? perf.fps : perf.blurFps,
            dpr: currentDpr,
            renderedFrames,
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
          if (resizeRafId !== null && typeof win.cancelAnimationFrame === "function") {
            win.cancelAnimationFrame(resizeRafId);
            resizeRafId = null;
          }
          doc.removeEventListener("visibilitychange", onVisibilityChange);
          if (typeof win.removeEventListener === "function") {
            win.removeEventListener("focus", onFocus);
            win.removeEventListener("blur", onBlur);
          }
          if (ro) {
            try { ro.disconnect(); } catch { /* ignore */ }
          }
          sprites.clear();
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
    
    /* ── client-main.mjs ── */
    /**
     * dsh-seasonal-composer — DSH 客户端集成层
     *
     * 挂接 conversation.input.right 插槽，沿祖先定位当前会话的 [data-composer-card]，
     * 为输入框赋予气象学四季变换与节日彩蛋特效，并在组件卸载/HMR 时 100% 清理。
     */
    const PACKAGE_ID = "dsh-seasonal-composer";
    const SLOT_NAME = "conversation.input.right";
    const ENTRY_ID = "seasonal-composer";
    const STYLE_MARKER = PACKAGE_ID;
    
    const activeCards = new WeakSet();
    const CSS = [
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
    function installStyles(doc) {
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
    function detectDarkTheme(doc) {
      try {
        const d = doc || (typeof document !== "undefined" ? document : null);
        if (!d || !d.body) return false;
        if (d.body.hasAttribute("data-ds-dark-theme")) return true;
        if (d.documentElement && d.documentElement.classList.contains("dark")) return true;
        if (d.body.classList.contains("dark")) return true;
        return false;
      } catch {
        return false;
      }
    }
    function detectReducedMotion(win) {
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
    function findComposerCard(anchorEl) {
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
    function computePopoverPlacement(anchorRect, popSize, viewport) {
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
    function createSeasonalClient(React, ReactDOM) {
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
              "打字/发送互动"
            ),
            React.createElement("label", null,
              React.createElement("input", {
                type: "checkbox",
                checked: settings.rimDecor,
                onChange: function (e) { onChange({ rimDecor: e.target.checked }); },
              }),
              "顶边微装饰"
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
            React.createElement("button", { type: "button", className: "dsc-btn", onClick: onBurst }, "🎆 试放一簇特效"),
            React.createElement("button", { type: "button", className: "dsc-btn", onClick: onReset }, "恢复默认")
          ),
          React.createElement("div", { className: "dsc-tip" }, "快捷键 Alt + Shift + S 可随时开关设置面板")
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
          const mo = new MutationObserver(function () {
            setIsDark(detectDarkTheme(document));
          });
          mo.observe(document.body, { attributes: true, attributeFilter: ["data-ds-dark-theme", "class"] });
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
          function onInput() {
            const now = Date.now();
            if (now - lastTypeBurst < 140) return;
            lastTypeBurst = now;
            renderer.triggerBurst("typing");
          }
          function onKeyDown(e) {
            if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
              renderer.triggerBurst("send");
            }
          }
    
          card.addEventListener("input", onInput, { passive: true });
          card.addEventListener("keydown", onKeyDown, { passive: true });
    
          return function () {
            card.removeEventListener("input", onInput);
            card.removeEventListener("keydown", onKeyDown);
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
    
      const inject = ["slots"];
    
      function apply(ctx) {
        installStyles();
        try {
          if (!ctx || !ctx.slots || typeof ctx.slots.inject !== "function") return;
          ctx.slots.inject(SLOT_NAME, function () {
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
          ENTRY_ID,
          CSS,
          THEMES,
          SEASON_IDS,
          FESTIVAL_IDS,
          DEFAULT_SETTINGS,
          INTENSITY_LEVELS,
          PERF_MODES,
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
          computePopoverPlacement,
          installStyles,
          detectDarkTheme,
          findComposerCard,
          createSeasonalRenderer,
          SeasonalComposerWidget,
          SeasonSvgIcon,
        },
      };
    }

    installStyles();
    var plugin = createSeasonalClient(React, ReactDOM);
    exports.apply = plugin.apply;
    exports.inject = plugin.inject;
    exports.__internals = plugin.__internals;

    return module.exports;
  },
});
