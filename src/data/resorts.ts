export type Pass = 'Ikon' | 'Epic';

export type Resort = {
  id: string;
  name: string;
  region: string;
  pass: Pass[];
  lat: number;
  lon: number;
  /** Elevations in feet, from each resort's published mountain stats. */
  baseFt: number;
  summitFt: number;
};

// Phase 1: a fixed list. Worldwide search (OpenSkiMap data) replaces this in Phase 4.
export const RESORTS: Resort[] = [
  { id: 'winter-park', name: 'Winter Park', region: 'Colorado', pass: ['Ikon'], lat: 39.8868, lon: -105.7625, baseFt: 9000, summitFt: 12060 },
  { id: 'arapahoe-basin', name: 'Arapahoe Basin', region: 'Colorado', pass: ['Ikon'], lat: 39.6423, lon: -105.8717, baseFt: 10520, summitFt: 13050 },
  { id: 'keystone', name: 'Keystone', region: 'Colorado', pass: ['Epic'], lat: 39.6045, lon: -105.9441, baseFt: 9280, summitFt: 12408 },
  { id: 'breckenridge', name: 'Breckenridge', region: 'Colorado', pass: ['Epic'], lat: 39.4806, lon: -106.0667, baseFt: 9600, summitFt: 12998 },
  { id: 'vail', name: 'Vail', region: 'Colorado', pass: ['Epic'], lat: 39.6061, lon: -106.355, baseFt: 8120, summitFt: 11570 },
  { id: 'copper', name: 'Copper Mountain', region: 'Colorado', pass: ['Ikon'], lat: 39.5022, lon: -106.1511, baseFt: 9712, summitFt: 12313 },
];

export const resortById = (id: string) => RESORTS.find((r) => r.id === id);
