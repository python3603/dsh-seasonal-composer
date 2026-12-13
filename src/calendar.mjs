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

export function getSolarYmd(date = new Date(), timeZone = undefined) {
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
export function getChineseLunarDate(date = new Date()) {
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
export function isChineseNewYearEve(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const tomorrow = new Date(d.getTime() + 86400000);
  const nextLunar = getChineseLunarDate(tomorrow);
  return Boolean(nextLunar && !nextLunar.isLeap && nextLunar.month === 1 && nextLunar.day === 1);
}

/**
 * 气象学四季划分（北半球默认，可选南半球）
 * @returns {"spring"|"summer"|"autumn"|"winter"}
 */
export function getMeteorologicalSeason(date = new Date(), hemisphere = "north", timeZone = undefined) {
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

export function getSeasonCode(season, hemisphere = "north") {
  const northCodes = { spring: "MAM · 3–5月", summer: "JJA · 6–8月", autumn: "SON · 9–11月", winter: "DJF · 12–2月" };
  const southCodes = { spring: "SON · 9–11月", summer: "DJF · 12–2月", autumn: "MAM · 3–5月", winter: "JJA · 6–8月" };
  return (hemisphere === "south" ? southCodes : northCodes)[season] || "";
}

/**
 * 节日解析（带合理节庆窗口与优先级；农历闰月不触发传统节日）
 * 返回匹配的节日 ID 或 null。
 */
export function detectFestival(date = new Date(), timeZone = undefined) {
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
export function resolveActiveState(settings, date = new Date(), timeZone = undefined) {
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
