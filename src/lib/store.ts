/**
 * One shared copy of the forecasts for every screen, refreshed on launch, on
 * pull-to-refresh, and when the app returns to the foreground with stale data.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { RESORTS } from '@/data/resorts';
import { fetchForecasts, type ResortForecast } from './forecast';
import { fetchStations, type StationSeries } from './observed';
import { allStations } from './past';
import { fetchCollected, type Collected } from './collected';

type State = {
  forecasts: Record<string, ResortForecast>;
  /** Hourly SNOTEL readings by station; empty if that request failed (the app then falls back to the model). */
  stations: Record<string, StationSeries>;
  /** Resort reports, patrol stations and NOAA, from the hourly collector; null until loaded or if it failed. */
  collected: Collected | null;
  /** True when the last attempt to load the collector's data failed. */
  collectedError: boolean;
  loading: boolean;
  error: string | null;
  updatedAt: number | null;
};

const STALE_MS = 30 * 60 * 1000;
let state: State = { forecasts: {}, stations: {}, collected: null, collectedError: false, loading: false, error: null, updatedAt: null };
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let inFlight: Promise<void> | null = null;
export function refresh(): Promise<void> {
  if (inFlight) return inFlight;
  set({ loading: true, error: null });
  // Station data is a bonus: if it fails, the screens use the model's estimate of past snow.
  const stations = fetchStations(allStations(RESORTS)).catch(() => state.stations);
  let collectedError = false;
  const collected = fetchCollected().catch(() => {
    collectedError = true;
    return state.collected;
  });
  inFlight = Promise.all([fetchForecasts(RESORTS), stations, collected])
    .then(([forecasts, stations, collected]) => set({ forecasts, stations, collected, collectedError, updatedAt: Date.now(), loading: false }))
    .catch((e: unknown) => set({ error: e instanceof Error ? e.message : String(e), loading: false }))
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

function refreshIfStale() {
  if (!state.updatedAt || Date.now() - state.updatedAt > STALE_MS) void refresh();
}

let appStateHooked = false;
export function useForecasts(): State {
  useEffect(() => {
    refreshIfStale();
    if (appStateHooked) return;
    appStateHooked = true;
    AppState.addEventListener('change', (s) => {
      if (s === 'active') refreshIfStale();
    });
  }, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
