import "server-only";
import { cacheLife, cacheTag } from "next/cache";

// Route weather (PRD section 7). Provider: MET Norway (Locationforecast 2.0).
// - 100% free for commercial use under CC BY 4.0 — no API key required.
// - Accepts exact ground elevation (`altitude` in metres) for accurate mountain temperatures.
// - Requires a unique identifying User-Agent header and CC BY 4.0 attribution.
// - A provider failure is never cached and never blocks the page (NFR Reliability).

export const FORECAST_DAYS = 10;

const NPT_OFFSET_MIN = 5 * 60 + 45; // Nepal Time is fixed UTC+05:45 (no DST)
const MET_BASE = "https://api.met.no/weatherapi/locationforecast/2.0/complete";
const DEFAULT_UA = "PalaTrekking/1.0 (https://pala-trekking.vercel.app)";

export interface WeatherPoint {
  id: string;
  lat: number;
  lon: number;
  elevationM: number;
}

export interface DailyWeather {
  date: string;
  code: number;
  tMax: number | null;
  tMin: number | null;
  feelsMin: number | null;
  precipProb: number | null;
  snowfallCm: number | null;
  windMax: number | null;
  gustMax: number | null;
  windDir: number | null;
  sunrise: string | null;
  sunset: string | null;
}

export interface CurrentWeather {
  time: string;
  code: number;
  temp: number | null;
  feels: number | null;
  humidity: number | null;
  wind: number | null;
  gust: number | null;
  windDir: number | null;
}

export interface PointWeather {
  current: CurrentWeather | null;
  daily: DailyWeather[];
}

export interface RouteWeather {
  fetchedAt: string;
  points: Record<string, PointWeather>;
}

interface MetEntry {
  time: string;
  data: {
    instant?: {
      details?: {
        air_temperature?: number;
        apparent_air_temperature?: number;
        relative_humidity?: number;
        wind_from_direction?: number;
        wind_speed?: number;
        wind_speed_of_gust?: number;
      };
    };
    next_1_hours?: {
      summary?: { symbol_code?: string };
      details?: {
        precipitation_amount?: number;
        probability_of_precipitation?: number;
      };
    };
    next_6_hours?: {
      summary?: { symbol_code?: string };
      details?: {
        air_temperature_max?: number;
        air_temperature_min?: number;
        precipitation_amount?: number;
        probability_of_precipitation?: number;
      };
    };
    next_12_hours?: {
      summary?: { symbol_code?: string };
      details?: { probability_of_precipitation?: number };
    };
  };
}

/** Map MET Norway symbol_code to WMO weather codes used by lib/weather-codes.ts. */
function symbolToWmo(symbol?: string): number {
  if (!symbol) return -1;
  const s = symbol.replace(/_(day|night|polartwilight)$/, "");
  if (s.includes("thunder")) return 95;
  if (s === "fog") return 45;
  if (s.includes("snowshowers") || s.includes("sleetshowers")) return 85;
  if (s.includes("snow") || s.includes("sleet")) return 71;
  if (s.includes("rainshowers")) return 80;
  if (s.includes("lightrain") || s.includes("drizzle")) return 51;
  if (s.includes("rain")) return 61;
  if (s === "cloudy") return 3;
  if (s === "partlycloudy") return 2;
  if (s === "fair") return 1;
  if (s === "clearsky") return 0;
  return -1;
}

const SEVERITY: Record<number, number> = {
  [-1]: 0, 0: 1, 1: 2, 2: 3, 3: 4, 45: 5, 51: 6, 61: 7, 80: 8, 71: 9, 85: 10, 95: 11,
};

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Wind chill (<= 10 °C & wind >= 4.8 km/h) or Steadman apparent temperature. */
function feelsLike(tempC: number | null, windKmh: number | null, humidity: number | null): number | null {
  if (tempC == null) return null;
  const w = windKmh ?? 0;
  if (tempC <= 10 && w >= 4.8) {
    const p = Math.pow(w, 0.16);
    return round1(13.12 + 0.6215 * tempC - 11.37 * p + 0.3965 * tempC * p);
  }
  if (humidity != null) {
    const e = (humidity / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
    return round1(tempC + 0.33 * e - 0.7 * (w / 3.6) - 4.0);
  }
  return round1(tempC);
}

/** Convert UTC ISO string to Nepal local YYYY-MM-DDTHH:MM (UTC+05:45). */
function toNptIso(utcIso: string): string {
  return new Date(Date.parse(utcIso) + NPT_OFFSET_MIN * 60_000).toISOString().slice(0, 16);
}

/** NOAA sunrise & sunset approximation in Nepal Time (YYYY-MM-DDTHH:MM), accurate to ~1 min. */
function sunTimes(lat: number, lon: number, dateIso: string): { sunrise: string | null; sunset: string | null } {
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return { sunrise: null, sunset: null };
  const startOfYear = Date.UTC(y, 0, 0);
  const doy = Math.floor((Date.UTC(y, m - 1, d) - startOfYear) / 86_400_000);
  const rad = Math.PI / 180;
  const gamma = ((2 * Math.PI) / 365) * (doy - 1);
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const cosHa =
    Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) -
    Math.tan(lat * rad) * Math.tan(decl);
  if (cosHa < -1 || cosHa > 1) return { sunrise: null, sunset: null };
  const haDeg = Math.acos(cosHa) / rad;
  const fmtMin = (mins: number) => {
    const wrapped = ((Math.round(mins) % 1440) + 1440) % 1440;
    const hh = String(Math.floor(wrapped / 60)).padStart(2, "0");
    const mm = String(wrapped % 60).padStart(2, "0");
    return `${dateIso}T${hh}:${mm}`;
  };
  const noonUtcMin = 720 - 4 * lon - eqTime;
  return {
    sunrise: fmtMin(noonUtcMin - haDeg * 4 + NPT_OFFSET_MIN),
    sunset: fmtMin(noonUtcMin + haDeg * 4 + NPT_OFFSET_MIN),
  };
}

function parseMetSeries(lat: number, lon: number, series: MetEntry[]): PointWeather {
  if (!series.length) return { current: null, daily: [] };

  const first = series[0];
  const inst = first.data.instant?.details;
  const firstSym =
    first.data.next_1_hours?.summary?.symbol_code ??
    first.data.next_6_hours?.summary?.symbol_code ??
    first.data.next_12_hours?.summary?.symbol_code;
  const curTemp = typeof inst?.air_temperature === "number" ? round1(inst.air_temperature) : null;
  const curWind = typeof inst?.wind_speed === "number" ? round1(inst.wind_speed * 3.6) : null;
  const curGust = typeof inst?.wind_speed_of_gust === "number" ? round1(inst.wind_speed_of_gust * 3.6) : null;
  const curHum = typeof inst?.relative_humidity === "number" ? Math.round(inst.relative_humidity) : null;
  const curDir = typeof inst?.wind_from_direction === "number" ? Math.round(inst.wind_from_direction) : null;

  const curFeels =
    typeof inst?.apparent_air_temperature === "number"
      ? round1(inst.apparent_air_temperature)
      : feelsLike(curTemp, curWind, curHum);

  const current: CurrentWeather = {
    time: toNptIso(first.time),
    code: symbolToWmo(firstSym),
    temp: curTemp,
    feels: curFeels,
    humidity: curHum,
    wind: curWind,
    gust: curGust,
    windDir: curDir,
  };

  type Bucket = {
    code: number;
    tMax: number | null;
    tMin: number | null;
    feelsMin: number | null;
    precipProb: number | null;
    snowMm: number;
    windMax: number | null;
    gustMax: number | null;
    windDir: number | null;
    lastSixHourMs: number;
  };
  const days = new Map<string, Bucket>();

  for (const entry of series) {
    const npt = toNptIso(entry.time);
    const dayKey = npt.slice(0, 10);
    let b = days.get(dayKey);
    if (!b) {
      if (days.size >= FORECAST_DAYS) continue;
      b = {
        code: -1,
        tMax: null,
        tMin: null,
        feelsMin: null,
        precipProb: null,
        snowMm: 0,
        windMax: null,
        gustMax: null,
        windDir: null,
        lastSixHourMs: -Infinity,
      };
      days.set(dayKey, b);
    }

    const d = entry.data.instant?.details;
    const t = typeof d?.air_temperature === "number" ? d.air_temperature : null;
    const w = typeof d?.wind_speed === "number" ? d.wind_speed * 3.6 : null;
    const g = typeof d?.wind_speed_of_gust === "number" ? d.wind_speed_of_gust * 3.6 : null;
    const h = typeof d?.relative_humidity === "number" ? d.relative_humidity : null;
    const dir = typeof d?.wind_from_direction === "number" ? Math.round(d.wind_from_direction) : null;

    const n1 = entry.data.next_1_hours;
    const n6 = entry.data.next_6_hours;
    const n12 = entry.data.next_12_hours;

    const tMaxCand = [t, n6?.details?.air_temperature_max].filter((v): v is number => typeof v === "number");
    const tMinCand = [t, n6?.details?.air_temperature_min].filter((v): v is number => typeof v === "number");
    for (const v of tMaxCand) if (b.tMax == null || v > b.tMax) b.tMax = v;
    for (const v of tMinCand) if (b.tMin == null || v < b.tMin) b.tMin = v;

    const fl =
      typeof d?.apparent_air_temperature === "number"
        ? round1(d.apparent_air_temperature)
        : feelsLike(t, w, h);
    if (fl != null && (b.feelsMin == null || fl < b.feelsMin)) b.feelsMin = fl;

    if (w != null && (b.windMax == null || w > b.windMax)) {
      b.windMax = w;
      if (dir != null) b.windDir = dir;
    }
    if (g != null && (b.gustMax == null || g > b.gustMax)) b.gustMax = g;

    const prob =
      n1?.details?.probability_of_precipitation ??
      n6?.details?.probability_of_precipitation ??
      n12?.details?.probability_of_precipitation;
    if (typeof prob === "number" && (b.precipProb == null || prob > b.precipProb)) b.precipProb = prob;

    const sym = n1?.summary?.symbol_code ?? n6?.summary?.symbol_code ?? n12?.summary?.symbol_code;
    const code = symbolToWmo(sym);
    if ((SEVERITY[code] ?? 0) > (SEVERITY[b.code] ?? 0)) b.code = code;

    // Accumulate snowfall without double-counting overlapping 1h vs 6h windows.
    const isSnow = Boolean(sym && (sym.includes("snow") || sym.includes("sleet"))) || (t != null && t <= 1.0);
    if (isSnow) {
      if (typeof n1?.details?.precipitation_amount === "number") {
        b.snowMm += n1.details.precipitation_amount;
      } else if (typeof n6?.details?.precipitation_amount === "number") {
        const ms = Date.parse(entry.time);
        if (ms - b.lastSixHourMs >= 6 * 3600_000) {
          b.snowMm += n6.details.precipitation_amount;
          b.lastSixHourMs = ms;
        }
      }
    }
  }

  const daily: DailyWeather[] = [...days.entries()].map(([date, b]) => {
    const { sunrise, sunset } = sunTimes(lat, lon, date);
    return {
      date,
      code: b.code,
      tMax: b.tMax != null ? round1(b.tMax) : null,
      tMin: b.tMin != null ? round1(b.tMin) : null,
      feelsMin: b.feelsMin != null ? round1(b.feelsMin) : null,
      precipProb: b.precipProb != null ? Math.round(b.precipProb) : null,
      snowfallCm: b.snowMm > 0 ? round1(b.snowMm) : 0, // ~1 cm mountain snow per 1 mm water equiv.
      windMax: b.windMax != null ? round1(b.windMax) : null,
      gustMax: b.gustMax != null ? round1(b.gustMax) : null,
      windDir: b.windDir,
      sunrise,
      sunset,
    };
  });

  return { current, daily };
}

/** Per-stay-point cached fetch so shared stops (Kathmandu, Pokhara, Namche, etc.) are fetched once every 30 min. */
async function fetchPointWeather(latStr: string, lonStr: string, altitude: number): Promise<PointWeather> {
  "use cache";
  cacheLife({ stale: 600, revalidate: 1800, expire: 21600 });
  cacheTag("weather");

  const u = new URL(MET_BASE);
  u.searchParams.set("lat", latStr);
  u.searchParams.set("lon", lonStr);
  u.searchParams.set("altitude", String(altitude));

  const ua = process.env.WEATHER_USER_AGENT?.trim() || DEFAULT_UA;
  let res: Response | null = null;
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    try {
      res = await fetch(u, {
        signal: AbortSignal.timeout(10_000),
        headers: { "User-Agent": ua, Accept: "application/json" },
      });
    } catch (e) {
      if (attempt === 1) throw e;
    }
  }
  if (!res) throw new Error("Weather provider unreachable");
  if (!res.ok) throw new Error(`Weather provider responded ${res.status}`);
  const json = (await res.json()) as { properties?: { timeseries?: MetEntry[] } };
  const series = json.properties?.timeseries;
  if (!Array.isArray(series) || !series.length) throw new Error("Weather provider returned no timeseries");
  return parseMetSeries(Number(latStr), Number(lonStr), series);
}

/** Returns null when the provider is unavailable; callers show the fallback state. */
export async function getRouteWeather(points: WeatherPoint[]): Promise<RouteWeather | null> {
  if (!points.length) return null;
  const sorted = [...points].sort((a, b) => a.id.localeCompare(b.id));
  const out: Record<string, PointWeather> = {};

  // Fetch in small batches of 4 to stay courteous to MET Norway's free endpoint.
  const BATCH = 4;
  for (let i = 0; i < sorted.length; i += BATCH) {
    const chunk = sorted.slice(i, i + BATCH);
    const settled = await Promise.allSettled(
      chunk.map((p) => fetchPointWeather(p.lat.toFixed(4), p.lon.toFixed(4), Math.round(p.elevationM))),
    );
    settled.forEach((r, j) => {
      if (r.status === "fulfilled") out[chunk[j].id] = r.value;
      else console.error("[weather]", chunk[j].id, (r.reason as Error)?.message ?? r.reason);
    });
  }

  if (!Object.keys(out).length) return null;
  return { fetchedAt: new Date().toISOString(), points: out };
}

export { describe, compass, type WeatherIcon } from "./weather-codes";
