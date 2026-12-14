/**
 * Snowfall the hourly collector (collector/collect.py, run by GitHub Actions)
 * gathered from sources a browser cannot read directly: resorts' own snow
 * reports, ski patrol's on-mountain stations (via the Colorado Avalanche
 * Information Center) and NOAA's National Snowfall Analysis.
 */

export const SNOW_URL = process.env.EXPO_PUBLIC_SNOW_URL ?? 'https://raw.githubusercontent.com/adzarrini/freshies/data/snow.json';

type Amounts = { lastNight: number; past3: number; past7: number };

export type CollectedReport = Amounts & { updated: number; area: string };
/** One ski patrol station; amounts are null where the station had a faulty day. */
export type CollectedPatrol = {
  id: string;
  name: string;
  elevationFt: number | null;
  method: 'board' | 'height';
  latest: number;
  lastNight: number | null;
  past3: number | null;
  past7: number | null;
};
export type CollectedNoaa = Partial<Amounts> & { asOf?: number; past7AsOf?: number; lastNightReady?: boolean; lastNightAsOf?: number };

/** A source the collector expected but could not use on its last run. */
export type CollectedProblem = { source: 'resort' | 'patrol' | 'noaa'; name: string; message: string };

export type CollectedResort = {
  report?: CollectedReport | null;
  patrol?: CollectedPatrol[] | null;
  noaa?: CollectedNoaa | null;
  problems?: CollectedProblem[];
};

/** The collector runs hourly; older than this and it has probably stopped. */
export const COLLECTED_STALE_SECONDS = 3 * 3600;
export type Collected = { generated: number; resorts: Record<string, CollectedResort> };

export async function fetchCollected(): Promise<Collected> {
  const res = await fetch(SNOW_URL);
  if (!res.ok) throw new Error(`Snow sources request failed (HTTP ${res.status})`);
  return res.json();
}
