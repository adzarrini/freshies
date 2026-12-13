/**
 * One shared copy of the forecasts for every screen, refreshed on launch, on
 * pull-to-refresh, and when the app returns to the foreground with stale data.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { RESORTS } from '@/data/resorts';
import { fetchForecasts, type ResortForecast } from './forecast';

type State = {
  forecasts: Record<string, ResortForecast>;
  loading: boolean;
  error: string | null;
  updatedAt: number | null;
};

const STALE_MS = 30 * 60 * 1000;
let state: State = { forecasts: {}, loading: false, error: null, updatedAt: null };
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let inFlight: Promise<void> | null = null;
export function refresh(): Promise<void> {
  if (inFlight) return inFlight;
  set({ loading: true, error: null });
  inFlight = fetchForecasts(RESORTS)
    .then((forecasts) => set({ forecasts, updatedAt: Date.now(), loading: false }))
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
