/**
 * Forecast data from Open-Meteo (https://open-meteo.com, CC BY 4.0).
 *
 * Every network call for forecasts goes through fetchForecasts(), so a later
 * Cloudflare Worker can replace Open-Meteo here without touching the screens.
 */
import type { Resort } from '@/data/resorts';

export type DayForecast = {
  /** Local midnight, as a unix timestamp in seconds. */
  time: number;
  snowIn: number;
  rainIn: number;
  highF: number;
  lowF: number;
  gustMph: number;
  weatherCode: number;
};

export type ElevationForecast = {
  elevationFt: number;
  /** Hourly snowfall: hourlyTime[i] (unix seconds) is the END of the hour that hourlySnowIn[i] fell in. */
  hourlyTime: number[];
  hourlySnowIn: number[];
  days: DayForecast[];
};

export type ResortForecast = {
  resortId: string;
  /** Seconds to add to a unix time to get the resort's local clock time. */
  utcOffsetSeconds: number;
  base: ElevationForecast;
  summit: ElevationForecast;
};

const API = 'https://api.open-meteo.com/v1/forecast';
const FT_TO_M = 0.3048;
const DAILY = ['snowfall_sum', 'rain_sum', 'temperature_2m_max', 'temperature_2m_min', 'wind_gusts_10m_max', 'weather_code'];

type ApiLocation = {
  elevation: number;
  utc_offset_seconds: number;
  hourly: { time: number[]; snowfall: (number | null)[] };
  daily: {
    time: number[];
    snowfall_sum: (number | null)[];
    rain_sum: (number | null)[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    wind_gusts_10m_max: (number | null)[];
    weather_code: (number | null)[];
  };
};

const n = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function toElevationForecast(loc: ApiLocation, elevationFt: number): ElevationForecast {
  const d = loc.daily;
  return {
    elevationFt,
    hourlyTime: loc.hourly.time,
    hourlySnowIn: loc.hourly.snowfall.map(n),
    days: d.time.map((time, i) => ({
      time,
      snowIn: n(d.snowfall_sum[i]),
      rainIn: n(d.rain_sum[i]),
      highF: n(d.temperature_2m_max[i]),
      lowF: n(d.temperature_2m_min[i]),
      gustMph: n(d.wind_gusts_10m_max[i]),
      weatherCode: n(d.weather_code[i]),
    })),
  };
}

/** One request for every resort, at both its base and its summit elevation. */
export async function fetchForecasts(resorts: Resort[]): Promise<Record<string, ResortForecast>> {
  if (!resorts.length) return {};
  const points = resorts.flatMap((r) => [
    { r, ft: r.baseFt },
    { r, ft: r.summitFt },
  ]);
  const params = new URLSearchParams({
    latitude: points.map((p) => p.r.lat).join(','),
    longitude: points.map((p) => p.r.lon).join(','),
    elevation: points.map((p) => Math.round(p.ft * FT_TO_M)).join(','),
    hourly: 'snowfall',
    daily: DAILY.join(','),
    temperature_unit: 'fahrenheit',
    precipitation_unit: 'inch',
    wind_speed_unit: 'mph',
    timezone: 'auto',
    timeformat: 'unixtime',
    forecast_days: '8',
    // The past week, for last night's and the past 3 and 7 days' snowfall.
    past_days: '7',
  });
  const res = await fetch(`${API}?${params}`);
  if (!res.ok) throw new Error(`Forecast request failed (HTTP ${res.status})`);
  const body = await res.json();
  const locations: ApiLocation[] = Array.isArray(body) ? body : [body];
  if (locations.length !== points.length) throw new Error('Forecast response had the wrong number of locations');

  const out: Record<string, ResortForecast> = {};
  resorts.forEach((r, i) => {
    const base = locations[2 * i];
    const summit = locations[2 * i + 1];
    out[r.id] = {
      resortId: r.id,
      utcOffsetSeconds: base.utc_offset_seconds,
      base: toElevationForecast(base, r.baseFt),
      summit: toElevationForecast(summit, r.summitFt),
    };
  });
  return out;
}

/** Total snowfall over the next `hours` hours from `nowMs`. */
export function snowNextHours(f: ElevationForecast, hours: number, nowMs = Date.now()): number {
  const now = nowMs / 1000;
  const end = now + hours * 3600;
  let total = 0;
  f.hourlyTime.forEach((t, i) => {
    if (t > now && t <= end) total += f.hourlySnowIn[i];
  });
  return total;
}

/** Total snowfall in the hours ending after `startSec` and at or before `endSec` (unix seconds). */
export function snowBetween(f: ElevationForecast, startSec: number, endSec: number): number {
  let total = 0;
  f.hourlyTime.forEach((t, i) => {
    if (t > startSec && t <= endSec) total += f.hourlySnowIn[i];
  });
  return total;
}

/** Overnight = lifts close (4 PM) to first chair (8 AM), resort local time. */
const OVERNIGHT_START_HOUR = 16;
const OVERNIGHT_END_HOUR = 8;

/** Snow that fell last night: 4 PM yesterday to 8 AM today (or to now, if it is earlier than 8 AM). */
export function snowLastNight(f: ElevationForecast, utcOffsetSeconds: number, nowMs = Date.now()): number {
  const now = nowMs / 1000;
  const localMidnight = Math.floor((now + utcOffsetSeconds) / 86400) * 86400 - utcOffsetSeconds;
  const end = Math.min(now, localMidnight + OVERNIGHT_END_HOUR * 3600);
  const start = localMidnight - (24 - OVERNIGHT_START_HOUR) * 3600;
  return snowBetween(f, start, end);
}

/** Snow that fell over the past `hours` hours (model estimate, not a measurement; see past.ts). */
export function snowPastHours(f: ElevationForecast, hours: number, nowMs = Date.now()): number {
  const now = nowMs / 1000;
  return snowBetween(f, now - hours * 3600, now);
}

/** The forecast days from today on (the API returns today plus 7 more). */
export function upcomingDays(f: ElevationForecast, utcOffsetSeconds: number, nowMs = Date.now()): DayForecast[] {
  const localNow = nowMs / 1000 + utcOffsetSeconds;
  const todayStartLocal = Math.floor(localNow / 86400) * 86400;
  return f.days.filter((d) => d.time + utcOffsetSeconds >= todayStartLocal).slice(0, 7);
}
