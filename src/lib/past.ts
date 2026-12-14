/**
 * Snow that already fell at a resort: a weighted mean of every reading the app
 * has, weighted by how reliable each kind of measurement is.
 *
 * Reliability weights (TRUST below), and why:
 *
 *   Patrol station, new-snow board  1.0  On the mountain, hourly, and a board that only
 *                                         collects new snow is the automated form of the
 *                                         manual board-and-ruler method, the reference
 *                                         standard for new snow.
 *   Resort snow report              0.8  Ski patrol's manual stake reading, but once a day,
 *                                         and resorts reported about 23% more new snow on
 *                                         weekends than weekdays with no matching rise in
 *                                         government data (Zinman & Zitzewitz, AEJ: Applied
 *                                         2016), so 0.6 for reports published on a weekend.
 *                                         Aspen Snowmass reports no overnight number; its
 *                                         24 h total stands in at 0.6.
 *   Patrol station, height only     0.6  On the mountain, but depth sensors undercount new
 *                                         snow as the pack settles during a storm, and bounce
 *                                         in falling snow and wind.
 *   SNOTEL station                  0.6  Same depth-sensor limits, whole-inch readings, and
 *                                         it sits off the slopes; scaled down further with
 *                                         distance (full within 2 mi, half at 10 mi or more).
 *   NOAA snowfall analysis          0.3  Gridded from sparse observations and radar; NOAA
 *                                         itself notes poor quality in complex terrain, and
 *                                         it ran at about half the on-the-ground numbers here.
 *   Weather model                   0    Ran at a third to a half of the measured snow; used
 *                                         only when there is nothing else.
 *
 * Recency: each reading's weight is also scaled by how far its data falls short of
 * the end of the window (8 AM for last night, now for the past 3 and 7 days). Up
 * to date counts fully; it falls by 1/24 per hour behind, to a floor of 25%. So a
 * 5 AM report still counts nearly fully for last night, but less for "past 3 days"
 * by evening, when the hourly stations have seen the whole day.
 *
 * Several stations of one kind share that kind's weight, with a small bonus for
 * the extra coverage. With 3 or more readings, any that is far from the weighted
 * median (off by more than 2" and by more than the median itself) is treated as
 * a likely sensor fault and keeps 10% of its weight.
 */
import type { Resort } from '@/data/resorts';
import { STATIONS } from '@/data/stations';
import { COLLECTED_STALE_SECONDS, type Collected } from './collected';
import { snowLastNight, snowPastHours, type ResortForecast } from './forecast';
import { isFresh, latestReading, newSnowBetween, newSnowPastHours, type StationSeries } from './observed';

export type SourceId = 'resort' | 'patrol' | 'snotel' | 'noaa' | 'model';
export type Window = 'lastNight' | 'past3' | 'past7';
export const WINDOWS: Window[] = ['lastNight', 'past3', 'past7'];

export const SOURCE_NAMES: Record<SourceId, string> = {
  resort: 'Resort snow report',
  patrol: 'Ski patrol station',
  snotel: 'SNOTEL station',
  noaa: 'NOAA snowfall analysis',
  model: 'Weather model',
};

export const TRUST = {
  patrolBoard: 1.0,
  report: 0.8,
  reportWeekend: 0.6,
  report24h: 0.6,
  patrolHeight: 0.6,
  snotel: 0.6,
  noaa: 0.3,
} as const;

/** One measurement: a station, a report or the NOAA grid, with its amounts and its weight for each window. */
export type Reading = {
  source: SourceId;
  name: string;
  detail: string;
  asOf?: number;
  /** The reading's reliability before recency, sharing and outlier checks. */
  trust: number;
  /** When the data for each window ends, if it differs from asOf (NOAA's windows end at different times). */
  windowAsOf: Partial<Record<Window, number>>;
  /** Recency factor per window, 0.25-1. */
  recency: Record<Window, number>;
  amounts: Partial<Record<Window, number>>;
  /** The weight each amount got in the mean, after sharing and outlier checks; 0 where it had no amount. */
  weight: Record<Window, number>;
  /** Windows where this reading was set aside as a likely fault. */
  outlier: Partial<Record<Window, boolean>>;
};

export type PastSnow = Record<Window, number> & {
  /** True when the numbers are the weather model's, because nothing measured was available. */
  modelOnly: boolean;
  /** How many readings went into last night's number. */
  sources: number;
  readings: Reading[];
};

/** Overnight = lifts close (4 PM) to first chair (8 AM), resort local time. */
const OVERNIGHT_START_HOUR = 16;
const OVERNIGHT_END_HOUR = 8;
const FRESH_SECONDS = 6 * 3600;
/** A report older than this is not used for the 3- and 7-day totals. */
const REPORT_MAX_AGE_SECONDS = 30 * 3600;
const EXTRA_STATION_BONUS = 0.25;
const OUTLIER_KEEP = 0.1;
const RECENCY_FLOOR = 0.25;

export function lastNightWindow(utcOffsetSeconds: number, nowMs = Date.now()): [number, number] {
  const now = nowMs / 1000;
  const localMidnight = Math.floor((now + utcOffsetSeconds) / 86400) * 86400 - utcOffsetSeconds;
  return [localMidnight - (24 - OVERNIGHT_START_HOUR) * 3600, Math.min(now, localMidnight + OVERNIGHT_END_HOUR * 3600)];
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const ft = (n: number | null | undefined) => (n ? ` ${n.toLocaleString('en-US')} ft` : '');

function milesTo(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

/** Full weight within 2 miles, falling to half at 10 miles and beyond. */
const distanceFactor = (mi: number) => Math.max(0.5, Math.min(1, 1 - (mi - 2) / 16));

function reading(source: SourceId, name: string, detail: string, trust: number, amounts: Partial<Record<Window, number | null | undefined>>, asOf?: number): Reading {
  const clean: Partial<Record<Window, number>> = {};
  for (const w of WINDOWS) if (isNum(amounts[w])) clean[w] = amounts[w] as number;
  return { source, name, detail, trust, amounts: clean, asOf, windowAsOf: {}, recency: { lastNight: 1, past3: 1, past7: 1 }, weight: { lastNight: 0, past3: 0, past7: 0 }, outlier: {} };
}

/** Every reading the app has for a resort, before weighting. */
export function gatherReadings(resort: Resort, forecast: ResortForecast | undefined, series: Record<string, StationSeries>, collected: Collected | null, nowMs = Date.now()): Reading[] {
  const now = nowMs / 1000;
  const offset = forecast?.utcOffsetSeconds ?? -7 * 3600;
  const [start, end] = lastNightWindow(offset, nowMs);
  const c = collected?.resorts[resort.id];
  const out: Reading[] = [];

  const report = c?.report;
  if (report && now - report.updated <= REPORT_MAX_AGE_SECONDS) {
    const weekday = new Date((report.updated + offset) * 1000).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const is24h = report.area === '24 h total';
    const trust = weekend ? TRUST.reportWeekend : TRUST.report;
    const r = reading(
      'resort',
      SOURCE_NAMES.resort,
      `${resort.name}'s morning report${report.area && !is24h ? `, ${report.area}` : ''}${is24h ? ', 24 h total for last night' : ''}${weekend ? ', weekend' : ''}`,
      trust,
      // It only counts for last night if it was published after lifts closed yesterday.
      { lastNight: report.updated > start ? report.lastNight : undefined, past3: report.past3, past7: report.past7 },
      report.updated,
    );
    if (is24h) r.trust = Math.min(trust, TRUST.report24h);
    out.push(r);
  }

  for (const p of c?.patrol ?? []) {
    if (now - p.latest > FRESH_SECONDS) continue;
    const board = p.method === 'board';
    out.push(
      reading(
        'patrol',
        p.name,
        `${board ? 'New-snow board' : 'Snow-height sensor'},${ft(p.elevationFt)}`,
        board ? TRUST.patrolBoard : TRUST.patrolHeight,
        { lastNight: p.lastNight, past3: p.past3, past7: p.past7 },
        p.latest,
      ),
    );
  }

  for (const s of resort.snotel.map((t) => series[t]).filter((x) => isFresh(x, nowMs))) {
    const st = STATIONS[s.triplet];
    const mi = st ? milesTo(resort, st) : 10;
    out.push(
      reading(
        'snotel',
        `${s.name} SNOTEL`,
        `Snow depth,${ft(s.elevationFt)}, ${Math.round(mi)} mi away`,
        TRUST.snotel * distanceFactor(mi),
        { lastNight: newSnowBetween(s, start, end), past3: newSnowPastHours(s, 72, nowMs), past7: newSnowPastHours(s, 168, nowMs) },
        latestReading(s),
      ),
    );
  }

  const noaa = c?.noaa;
  if (noaa && (isNum(noaa.past3) || isNum(noaa.past7))) {
    out.push(
      reading('noaa', SOURCE_NAMES.noaa, '4 km grid at the resort; last night is 5 PM–5 AM', TRUST.noaa, {
        lastNight: noaa.lastNightReady ? noaa.lastNight : undefined,
        past3: noaa.past3,
        past7: noaa.past7,
      }, noaa.asOf),
    );
    out[out.length - 1].windowAsOf = { lastNight: noaa.lastNightAsOf, past3: noaa.asOf, past7: noaa.past7AsOf ?? noaa.asOf };
  }
  return out;
}

function weightedMedian(xs: { v: number; w: number }[]): number {
  const s = [...xs].sort((a, b) => a.v - b.v);
  const half = s.reduce((a, x) => a + x.w, 0) / 2;
  let acc = 0;
  for (const x of s) {
    acc += x.w;
    if (acc >= half) return x.v;
  }
  return s[s.length - 1].v;
}

/** Weights each reading for one window and returns the weighted mean, or undefined if no reading has that window. */
/** 1 when the data reaches the end of the window, 1/24 less per hour short of it, never below 25%. */
export function recencyFactor(dataEnd: number | undefined, windowEnd: number): number {
  if (dataEnd === undefined) return 1;
  const behindHours = Math.max(0, windowEnd - dataEnd) / 3600;
  return Math.max(RECENCY_FLOOR, 1 - behindHours / 24);
}

function combine(readings: Reading[], w: Window, windowEnd: number): number | undefined {
  const have = readings.filter((r) => isNum(r.amounts[w]));
  if (!have.length) return undefined;

  // Stations of one kind share its weight, with a small bonus for the extra coverage.
  const count = (src: SourceId) => have.filter((r) => r.source === src).length;
  for (const r of have) {
    const n = count(r.source);
    r.recency[w] = recencyFactor(r.windowAsOf[w] ?? r.asOf, windowEnd);
    r.weight[w] = (r.trust * r.recency[w] * (1 + EXTRA_STATION_BONUS * (n - 1))) / n;
  }

  if (have.length >= 3) {
    const med = weightedMedian(have.map((r) => ({ v: r.amounts[w]!, w: r.weight[w] })));
    for (const r of have) {
      const off = Math.abs(r.amounts[w]! - med);
      if (off > 2 && off > med) {
        r.weight[w] *= OUTLIER_KEEP;
        r.outlier[w] = true;
      }
    }
  }

  const total = have.reduce((a, r) => a + r.weight[w], 0);
  return have.reduce((a, r) => a + r.amounts[w]! * r.weight[w], 0) / total;
}

export function pastSnow(
  resort: Resort,
  forecast: ResortForecast | undefined,
  series: Record<string, StationSeries>,
  collected: Collected | null,
  nowMs = Date.now(),
): PastSnow {
  const readings = gatherReadings(resort, forecast, series, collected, nowMs);
  const [, nightEnd] = lastNightWindow(forecast?.utcOffsetSeconds ?? -7 * 3600, nowMs);
  const model = forecast
    ? {
        lastNight: snowLastNight(forecast.summit, forecast.utcOffsetSeconds, nowMs),
        past3: snowPastHours(forecast.summit, 72, nowMs),
        past7: snowPastHours(forecast.summit, 168, nowMs),
      }
    : undefined;
  const result: Record<Window, number> = { lastNight: 0, past3: 0, past7: 0 };
  let modelOnly = false;
  for (const w of WINDOWS) {
    const v = combine(readings, w, w === 'lastNight' ? nightEnd : nowMs / 1000);
    if (v !== undefined) result[w] = v;
    else if (model) {
      result[w] = model[w];
      modelOnly = true;
    }
  }
  if (model && modelOnly) {
    readings.push(reading('model', SOURCE_NAMES.model, 'Open-Meteo estimate at the summit; used only when nothing measured is available', 0, model));
  }
  return { ...result, modelOnly, sources: readings.filter((r) => r.weight.lastNight > 0).length, readings };
}

export type Problem = { name: string; message: string };

/**
 * Sources this resort should have but could not use: what the collector flagged on its
 * last run, SNOTEL stations with no recent readings, and the collector itself if it has
 * stopped running or could not be reached.
 */
export function problemsFor(resort: Resort, series: Record<string, StationSeries>, collected: Collected | null, collectedError: boolean, nowMs = Date.now()): Problem[] {
  const out: Problem[] = [];
  if (collectedError || !collected) {
    out.push({ name: 'Snow reports, patrol stations and NOAA', message: 'could not be loaded, so only SNOTEL is used' });
  } else {
    const ageH = (nowMs / 1000 - collected.generated) / 3600;
    if (ageH * 3600 > COLLECTED_STALE_SECONDS) {
      out.push({ name: 'Snow reports, patrol stations and NOAA', message: `were last collected ${Math.round(ageH)} hours ago` });
    }
    for (const p of collected.resorts[resort.id]?.problems ?? []) out.push({ name: p.name, message: p.message });
  }
  for (const t of resort.snotel) {
    const s = series[t];
    if (!isFresh(s, nowMs)) out.push({ name: `${STATIONS[t]?.name ?? t} SNOTEL`, message: s ? 'has not reported in the past 6 hours' : 'could not be read' });
  }
  return out;
}

/** Every station any resort uses, for one request. */
export function allStations(resorts: Resort[]) {
  return [...new Set(resorts.flatMap((r) => r.snotel))].map((t) => STATIONS[t]).filter(Boolean);
}

