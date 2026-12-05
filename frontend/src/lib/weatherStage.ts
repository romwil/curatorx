/**
 * Weather Channel stage geometry (design/specs/weather.md, boards in
 * design/boards/weather/). The TV boards are drawn on a fixed 1920×1080 stage
 * and the iPad boards on 1194×834; the app scales the whole stage to fit. These
 * helpers turn the forecast payload into the boards' stage-pixel positions.
 */

type Row = Record<string, any>;

export const TV_STAGE = { width: 1920, height: 1080 } as const;
export const IPAD_STAGE = { width: 1194, height: 834 } as const;

/** Uniform scale that fits a stage inside the viewport (letterboxed). */
export function stageScale(
  viewportWidth: number,
  viewportHeight: number,
  stage: { width: number; height: number } = TV_STAGE,
): number {
  const w = Number(viewportWidth);
  const h = Number(viewportHeight);
  if (!(w > 0) || !(h > 0)) return 1;
  return Math.min(w / stage.width, h / stage.height);
}

function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function degrees(value: unknown): string {
  const n = num(value);
  return n == null ? "—" : `${Math.round(n)}°`;
}

/** "4 PM" → "4P", "12 AM" → "12A" (the hourly axis). */
export function shortHourLabel(label: unknown): string {
  const text = String(label || "").trim();
  const match = text.match(/^(\d{1,2})(?::\d{2})?\s*([AP])\.?M\.?$/i);
  if (!match) return text;
  return `${Number(match[1])}${match[2].toUpperCase()}`;
}

/** "2026-11-04T06:21" or "6:21 AM" → "6:21 AM". */
export function clockLabel(value: unknown): string {
  const text = String(value || "");
  const iso = text.match(/T(\d{2}):(\d{2})/);
  if (iso) {
    const hour = Number(iso[1]);
    return `${hour % 12 || 12}:${iso[2]} ${hour >= 12 ? "PM" : "AM"}`;
  }
  return text;
}

/** Minutes after midnight for an ISO local time or a "6:21 AM" clock. */
export function minutesOfDay(value: unknown): number | null {
  const text = String(value || "");
  const iso = text.match(/T(\d{2}):(\d{2})/);
  if (iso) return Number(iso[1]) * 60 + Number(iso[2]);
  const clock = text.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!clock) return null;
  let hour = Number(clock[1]) % 12;
  if (clock[3].toUpperCase() === "PM") hour += 12;
  return hour * 60 + Number(clock[2]);
}

export type HourPoint = {
  x: number;
  y: number;
  temp: number | null;
  label: string;
  precip: number;
  barY: number;
  barHeight: number;
};

/**
 * The 12-hour board (tv-hourly): points 140 → 1780 px, the warmest at y 317 and
 * the coolest at y 567; rain bars on a baseline at y 860, 3.2 px per percent.
 */
export function hourlyChart(
  hours: Row[],
  {
    x0 = 140,
    x1 = 1780,
    top = 317,
    bottom = 567,
    base = 860,
    perPct = 3.2,
  }: { x0?: number; x1?: number; top?: number; bottom?: number; base?: number; perPct?: number } = {},
): HourPoint[] {
  const rows = (Array.isArray(hours) ? hours : []).slice(0, 12);
  const temps = rows.map((h) => num(h?.temp)).filter((n): n is number => n != null);
  const max = temps.length ? Math.max(...temps) : 0;
  const min = temps.length ? Math.min(...temps) : 0;
  const span = max - min;
  const step = rows.length > 1 ? (x1 - x0) / (rows.length - 1) : 0;
  return rows.map((row, index) => {
    const temp = num(row?.temp);
    const y = temp == null ? bottom : span ? top + ((max - temp) / span) * (bottom - top) : (top + bottom) / 2;
    const precip = Math.max(0, Math.min(100, num(row?.precip) ?? 0));
    const barHeight = Math.round(precip * perPct);
    return {
      x: Math.round(x0 + index * step),
      y: Math.round(y),
      temp,
      label: shortHourLabel(row?.label),
      precip,
      barY: base - barHeight,
      barHeight,
    };
  });
}

/** Index of the first warmest hour, or -1. */
export function warmestIndex(hours: Row[]): number {
  let best = -1;
  let bestTemp = -Infinity;
  (hours || []).forEach((row, index) => {
    const t = num(row?.temp);
    if (t != null && t > bestTemp) {
      bestTemp = t;
      best = index;
    }
  });
  return best;
}

/** Index of the first wettest hour with any chance of rain, or -1. */
export function peakRainIndex(hours: Row[]): number {
  let best = -1;
  let bestPct = 0;
  (hours || []).forEach((row, index) => {
    const p = num(row?.precip) ?? 0;
    if (p > bestPct) {
      bestPct = p;
      best = index;
    }
  });
  return best;
}

function hourOf(row: Row | undefined): number | null {
  const m = minutesOfDay(row?.time) ?? minutesOfDay(row?.label?.replace?.(/^(\d{1,2})\s*([AP]M)$/i, "$1:00 $2"));
  return m == null ? null : Math.floor(m / 60);
}

/** The hourly board's headline: "Warmest at 6 PM, then a cool, damp night." */
export function hourlyHeadline(hours: Row[]): string {
  const rows = (Array.isArray(hours) ? hours : []).slice(0, 12);
  if (rows.length < 2) return "";
  const warm = warmestIndex(rows);
  if (warm < 0) return "";
  const peak = rows[warm];
  const peakTemp = num(peak.temp) ?? 0;
  if (warm === rows.length - 1) return `Warming to ${Math.round(peakTemp)}° by ${peak.label}.`;
  const after = rows.slice(warm).map((r) => num(r?.temp)).filter((n): n is number => n != null);
  const drop = peakTemp - Math.min(...after);
  const rain = Math.max(0, ...rows.map((r) => num(r?.precip) ?? 0));
  const adjectives: string[] = [];
  if (drop >= 8) adjectives.push("cool");
  if (rain >= 30) adjectives.push("damp");
  const endHour = hourOf(rows[rows.length - 1]);
  const period =
    endHour == null ? "stretch" : endHour >= 20 || endHour < 6 ? "night" : endHour >= 17 ? "evening" : "afternoon";
  const lead = warm === 0 ? "Warmest now" : `Warmest at ${peak.label}`;
  if (!adjectives.length) return `${lead}, then steady.`;
  return `${lead}, then a ${adjectives.join(", ")} ${period}.`;
}

export type DayColumn = {
  name: string;
  rain: string;
  high: string;
  low: string;
  highTop: number;
  barTop: number;
  barHeight: number;
  lowTop: number;
  today: boolean;
};

function titleCase(text: string): string {
  const t = String(text || "").toLowerCase();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

/**
 * The 5-day board (tv-five-day): every day on one temperature scale. The
 * warmest high sits at y 133 and the coolest low at y 385 of each card's
 * 520 px plot; highs are labelled 70 px above the bar, lows 14 px below.
 */
export function fiveDayColumns(
  days: Row[],
  { top = 133, span = 252 }: { top?: number; span?: number } = {},
): DayColumn[] {
  const rows = (Array.isArray(days) ? days : []).slice(0, 5);
  const highs = rows.map((d) => num(d?.high)).filter((n): n is number => n != null);
  const lows = rows.map((d) => num(d?.low)).filter((n): n is number => n != null);
  const max = highs.length ? Math.max(...highs) : 0;
  const min = lows.length ? Math.min(...lows) : 0;
  const k = max > min ? span / (max - min) : 0;
  return rows.map((day, index) => {
    const hi = num(day?.high) ?? max;
    const lo = num(day?.low) ?? hi;
    const barTop = Math.round(top + (max - hi) * k);
    const barHeight = Math.max(8, Math.round((hi - lo) * k));
    const precip = num(day?.precip);
    return {
      name: index === 0 ? "Today" : titleCase(day?.weekday || String(day?.weekday_name || "").slice(0, 3)),
      rain: precip == null ? "" : `${Math.round(precip)}% rain`,
      high: degrees(day?.high),
      low: degrees(day?.low),
      highTop: barTop - 70,
      barTop,
      barHeight,
      lowTop: barTop + barHeight + 14,
      today: index === 0,
    };
  });
}

/** Phone 5-day range bars, as percentages of the row's track. */
export function rangeBars(days: Row[]): Array<{ left: number; width: number }> {
  const rows = (Array.isArray(days) ? days : []).slice(0, 5);
  const highs = rows.map((d) => num(d?.high)).filter((n): n is number => n != null);
  const lows = rows.map((d) => num(d?.low)).filter((n): n is number => n != null);
  const max = highs.length ? Math.max(...highs) : 0;
  const min = lows.length ? Math.min(...lows) : 0;
  const span = max - min || 1;
  return rows.map((day) => {
    const hi = num(day?.high) ?? max;
    const lo = num(day?.low) ?? hi;
    return {
      left: Math.round(((lo - min) / span) * 1000) / 10,
      width: Math.max(4, Math.round(((hi - lo) / span) * 1000) / 10),
    };
  });
}

export function firstSentence(text: unknown): string {
  const t = String(text || "").trim();
  const match = t.match(/^.*?[.!?](?=\s|$)/);
  return match ? match[0] : t;
}

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

/** Compass point → degrees clockwise from north (NW → 315). */
export function compassDegrees(dir: unknown): number | null {
  const i = COMPASS.indexOf(String(dir || "").toUpperCase().trim());
  return i < 0 ? null : i * 22.5;
}

export function pressureNote(trend: unknown, short = false): string {
  const t = String(trend || "").toLowerCase();
  if (t === "rising") return short ? "↑ rising" : "↑ rising — fair weather holding";
  if (t === "falling") return short ? "↓ falling" : "↓ falling — change on the way";
  if (t === "steady") return short ? "→ steady" : "→ steady — little change";
  return "";
}

export function visibilityNote(miles: unknown, short = false): string {
  const v = num(miles);
  if (v == null) return "";
  if (v >= 10) return short ? "clear" : "clear to the horizon";
  if (v >= 5) return short ? "light haze" : "a little haze";
  if (v >= 1) return "hazy";
  return "fog";
}

/** The daylight arc: M10 130 Q210 -50 410 130, so x = 10 + 400t. */
export function sunOnArc(fraction: number): { x: number; y: number } {
  const t = Math.max(0, Math.min(1, fraction));
  return { x: Math.round(10 + 400 * t), y: Math.round(130 - 360 * t + 360 * t * t) };
}

export type Daylight = {
  rise: string;
  set: string;
  fraction: number;
  note: string;
  shortNote: string;
};

export function daylight(sunrise: unknown, sunset: unknown, now: Date = new Date()): Daylight | null {
  const start = minutesOfDay(sunrise);
  const end = minutesOfDay(sunset);
  if (start == null || end == null || end <= start) return null;
  const minute = now.getHours() * 60 + now.getMinutes();
  const fraction = (minute - start) / (end - start);
  const rise = clockLabel(sunrise);
  const set = clockLabel(sunset);
  let note: string;
  let shortNote: string;
  if (minute < start) {
    note = `Sunrise in ${start - minute} minutes`;
    shortNote = `sunrise in ${start - minute} min`;
  } else if (minute >= end) {
    note = `The sun set at ${set}`;
    shortNote = `sun set at ${set.replace(/ [AP]M$/, "")}`;
  } else {
    const left = end - minute;
    note = `${left} minute${left === 1 ? "" : "s"} of sun left`;
    shortNote = `${left} min of sun left`;
  }
  return { rise, set, fraction: Math.max(0, Math.min(1, fraction)), note, shortNote };
}

const MONTHS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

/** "2026-11-20" → "NOVEMBER 20". */
export function almanacDate(isoDate: unknown): string {
  const m = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}`;
}

/** 589 → "9 h 49 m". */
export function dayLength(minutes: unknown): string {
  const n = num(minutes);
  if (n == null) return "";
  return `${Math.floor(n / 60)} h ${Math.round(n % 60)} m`;
}

/** -120 → "2 minutes less than yesterday". */
export function dayLengthDelta(seconds: unknown): string {
  const n = num(seconds);
  if (n == null || n === 0) return "";
  const abs = Math.abs(n);
  const word = n < 0 ? "less" : "more";
  if (abs < 60) return `${Math.round(abs)} seconds ${word} than yesterday`;
  const minutes = Math.round(abs / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"} ${word} than yesterday`;
}

const SYNODIC = 29.53;

/** "New moon in 4 days" / "Full moon in 3 days" from the moon's age. */
export function nextMoon(ageDays: unknown): string {
  const age = num(ageDays);
  if (age == null) return "";
  const toFull = SYNODIC / 2 - age;
  if (toFull > 0.5) {
    const d = Math.round(toFull);
    return `Full moon in ${d} day${d === 1 ? "" : "s"}`;
  }
  if (toFull > -0.5) return "Full moon tonight";
  const toNew = Math.round(SYNODIC - age);
  if (toNew <= 0) return "New moon tonight";
  return `New moon in ${toNew} day${toNew === 1 ? "" : "s"}`;
}

/**
 * The almanac moon is a lit disc with a shadow disc over it. The shadow slides
 * off as the moon fills: 90 px at a thin crescent (the board), clear at full.
 * Waxing moons are lit on the right, so the shadow sits to the left.
 */
export function moonShadowOffset(illumination: unknown, ageDays: unknown): number {
  const lit = Math.max(0, Math.min(100, num(illumination) ?? 0));
  const offset = Math.round(60 + lit * 2.6);
  const waxing = (num(ageDays) ?? 20) < SYNODIC / 2;
  return waxing ? -offset : offset;
}
