/**
 * Measured snowfall from SNOTEL, the USDA's network of automated mountain
 * snow stations (https://www.nrcs.usda.gov/wps/portal/wcc/home/, public domain).
 *
 * Weather models estimate snowfall from forecast precipitation at a fixed,
 * wet snow-to-water ratio, and in the Colorado mountains they came in at a
 * third to a half of what these stations measured over a month. So snow that
 * already fell comes from here, and the model is only a fallback.
 *
 * A station's ultrasonic sensor reads snow depth to the whole inch, and the
 * reading drifts by an inch with temperature. New snow is the rise in depth over
 * a window, measured from the lowest point before it so settling does not hide
 * it, counted only when the station's precipitation gauge or snow scale also
 * went up (or the rise is too big to be drift).
 */

const API = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data';

export type Station = {
  /** SNOTEL id, as "station:state:network". */
  triplet: string;
  name: string;
  elevationFt: number;
};

export type StationSeries = Station & {
  /** Unix seconds of each hourly reading, ascending. */
  time: number[];
  /** Snow depth in inches, smoothed over 3 hours to drop single-reading spikes. */
  depthIn: number[];
  /** Season-to-date precipitation and snow water equivalent, inches (NaN when missing). */
  precIn: number[];
  sweIn: number[];
};

/** Rises smaller than this need the gauge or the scale to agree. */
const CONFIRM_DEPTH_IN = 2;
/** The smallest step the gauge and the scale report. */
const CONFIRM_WATER_IN = 0.1;
/** Older than this and a station's data is not used. */
export const STALE_SECONDS = 6 * 3600;

type ApiValue = { date: string; value?: number };
type ApiStation = {
  stationTriplet: string;
  data: { stationElement: { elementCode: string }; values: ApiValue[] }[];
};

/** SNOTEL times are clock times at a fixed UTC offset (UTC-8 for every station, at present). */
function toUnix(date: string, utcOffsetHours: number): number {
  const [d, hm] = date.split(' ');
  const [y, mo, da] = d.split('-').map(Number);
  const [h, mi] = (hm ?? '00:00').split(':').map(Number);
  return Date.UTC(y, mo - 1, da, h, mi) / 1000 - utcOffsetHours * 3600;
}

function fmt(unix: number, utcOffsetHours: number): string {
  const d = new Date((unix + utcOffsetHours * 3600) * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:00`;
}

function median3(a: number, b: number, c: number) {
  return Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
}

const DATA_UTC_OFFSET_HOURS = -8;

/** Hourly depth, precipitation and snow water for each station, covering the past `days` days. */
export async function fetchStations(stations: Station[], days = 8, nowMs = Date.now()): Promise<Record<string, StationSeries>> {
  if (!stations.length) return {};
  const now = nowMs / 1000;
  const params = new URLSearchParams({
    stationTriplets: stations.map((s) => s.triplet).join(','),
    elements: 'SNWD,PREC,WTEQ',
    duration: 'HOURLY',
    beginDate: fmt(now - days * 86400 - 3 * 3600, DATA_UTC_OFFSET_HOURS),
    endDate: fmt(now + 3600, DATA_UTC_OFFSET_HOURS),
  });
  const res = await fetch(`${API}?${params}`);
  if (!res.ok) throw new Error(`Snow station request failed (HTTP ${res.status})`);
  const body: ApiStation[] = await res.json();

  const out: Record<string, StationSeries> = {};
  for (const s of stations) {
    const raw = body.find((b) => b.stationTriplet === s.triplet);
    if (!raw) continue;
    const byElement = (code: string) => {
      const m = new Map<number, number>();
      for (const v of raw.data.find((d) => d.stationElement.elementCode === code)?.values ?? []) {
        if (typeof v.value === 'number' && Number.isFinite(v.value)) m.set(toUnix(v.date, DATA_UTC_OFFSET_HOURS), v.value);
      }
      return m;
    };
    const depth = byElement('SNWD');
    const prec = byElement('PREC');
    const swe = byElement('WTEQ');
    const time = [...depth.keys()].sort((a, b) => a - b);
    const d = time.map((t) => depth.get(t)!);
    out[s.triplet] = {
      ...s,
      time,
      depthIn: d.map((v, i) => (i === 0 || i === d.length - 1 ? v : median3(d[i - 1], v, d[i + 1]))),
      precIn: time.map((t) => prec.get(t) ?? NaN),
      sweIn: time.map((t) => swe.get(t) ?? NaN),
    };
  }
  return out;
}

/** True when the station has a reading from the past few hours. */
export function isFresh(s: StationSeries | undefined, nowMs = Date.now()): s is StationSeries {
  return !!s && s.time.length > 0 && nowMs / 1000 - s.time[s.time.length - 1] <= STALE_SECONDS;
}

/**
 * How much a cumulative series (precipitation, snow water) gained over [i0, i1]:
 * the median of its last 3 readings minus the median of its first 3, so a
 * single 0.1" blip up and back down does not count.
 */
function gain(v: number[], i0: number, i1: number): number {
  const vals: number[] = [];
  for (let i = i0; i <= i1; i++) if (!Number.isNaN(v[i])) vals.push(v[i]);
  if (vals.length < 2) return 0;
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
  const k = Math.min(3, Math.floor(vals.length / 2) || 1);
  return med(vals.slice(-k)) - med(vals.slice(0, k));
}

/**
 * New snow in the window (startSec, endSec]: the biggest rise in depth above the
 * lowest depth so far, starting from the last reading at or before startSec.
 */
export function newSnowBetween(s: StationSeries, startSec: number, endSec: number): number {
  // The reading at the start of the window is the baseline.
  let i0 = -1;
  for (let i = 0; i < s.time.length && s.time[i] <= startSec; i++) i0 = i;
  if (i0 < 0) i0 = 0;
  let i1 = i0;
  while (i1 + 1 < s.time.length && s.time[i1 + 1] <= endSec) i1++;
  if (i1 <= i0) return 0;

  let low = s.depthIn[i0];
  let rise = 0;
  for (let i = i0; i <= i1; i++) {
    low = Math.min(low, s.depthIn[i]);
    rise = Math.max(rise, s.depthIn[i] - low);
  }
  if (rise <= 0) return 0;
  if (rise >= CONFIRM_DEPTH_IN) return rise;
  const water = Math.max(gain(s.precIn, i0, i1), gain(s.sweIn, i0, i1));
  return water >= CONFIRM_WATER_IN - 1e-9 ? rise : 0;
}

/**
 * New snow over the past `hours`, added up a day at a time so that snow which
 * fell early in the week still counts after it has settled.
 */
export function newSnowPastHours(s: StationSeries, hours: number, nowMs = Date.now()): number {
  const now = nowMs / 1000;
  let total = 0;
  for (let end = now; end > now - hours * 3600 + 1; end -= 86400) {
    total += newSnowBetween(s, Math.max(end - 86400, now - hours * 3600), end);
  }
  return total;
}

/** The time of the newest reading, unix seconds. */
export function latestReading(s: StationSeries): number {
  return s.time[s.time.length - 1];
}
