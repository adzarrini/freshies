/// <reference types="node" />
/**
 * Writes widget.json, the little summary the iPhone widget reads. It covers the
 * I-70 & Winter Park list only: the resorts with the most snow last night (the same weighted estimate as the app), and
 * the resorts with the most forecast snow for each of the next few days.
 *
 * Runs in the hourly GitHub workflow after the collector, bundled with esbuild so
 * it uses the app's own code (src/lib) and can't drift from what the app shows:
 *
 *   npx esbuild scripts/widget-summary.ts --bundle --platform=node --loader:.png=empty --outfile=summary.cjs
 *   node summary.cjs snow.json widget.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { RESORTS as ALL } from '@/data/resorts';
import type { Collected } from '@/lib/collected';
import { fetchForecasts } from '@/lib/forecast';
import { fetchStations } from '@/lib/observed';
import { allStations, pastSnow } from '@/lib/past';

type Pick = { id: string; name: string; inches: number };
const TOP = 3;
/** The widget ranks only the I-70 & Winter Park list. */
const RESORTS = ALL.filter((r) => r.group === 'i70');
const round1 = (v: number) => Math.round(v * 10) / 10;

/** A unix time as the resort's local date, YYYY-MM-DD. */
const localDate = (unix: number, offset: number) => new Date((unix + offset) * 1000).toISOString().slice(0, 10);

async function main(snowPath: string, outPath: string) {
  const collected: Collected = JSON.parse(readFileSync(snowPath, 'utf8'));
  const [forecasts, stations] = await Promise.all([fetchForecasts(RESORTS), fetchStations(allStations(RESORTS))]);
  const now = Date.now();
  const offset = forecasts[RESORTS[0].id].utcOffsetSeconds;

  // Last night: the same weighted estimate and the same ranking as the app's list.
  const past = RESORTS.map((r) => ({ r, p: pastSnow(r, forecasts[r.id], stations, collected, now) }));
  const t = (v: number) => Math.round(v * 10);
  past.sort(
    (a, b) =>
      t(b.p.lastNight) - t(a.p.lastNight) || t(b.p.past3) - t(a.p.past3) || t(b.p.past7) - t(a.p.past7) || a.r.name.localeCompare(b.r.name),
  );

  // Forecast: summit snowfall for each of the next 4 local days.
  const today = localDate(now / 1000, offset);
  const days = new Map<string, Pick[]>();
  for (const r of RESORTS) {
    const f = forecasts[r.id];
    for (const d of f.summit.days) {
      const date = localDate(d.time, f.utcOffsetSeconds);
      if (date < today) continue;
      if (!days.has(date)) days.set(date, []);
      days.get(date)!.push({ id: r.id, name: r.name, inches: round1(d.snowIn) });
    }
  }
  const forecast = [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 4)
    .map(([date, picks]) => ({ date, top: picks.sort((a, b) => b.inches - a.inches || a.name.localeCompare(b.name)).slice(0, TOP) }));

  const out = {
    generated: Math.floor(now / 1000),
    // "Last night" is the night that ended this morning (or is still going, before 8 AM).
    overnight: {
      date: today,
      top: past.slice(0, TOP).map(({ r, p }) => ({ id: r.id, name: r.name, inches: round1(p.lastNight), past3: round1(p.past3) })),
    },
    forecast,
  };
  writeFileSync(outPath, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
}

main(process.argv[2] ?? 'snow.json', process.argv[3] ?? 'widget.json').catch((e) => {
  console.error(e);
  process.exit(1);
});
