import type { ImageSourcePropType } from 'react-native';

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
  /** The resort's website, used for its logo. */
  site: string;
  /** False when the site's icon is too small to look good; the app draws initials instead. */
  logo?: boolean;
  /** A bundled, full-bleed square logo; used instead of the website icon when the site's is too small. */
  logoImage?: ImageSourcePropType;
  /** Badge color for the initials fallback. */
  color: string;
};

// Phase 1: a fixed list. Worldwide search (OpenSkiMap data) replaces this in Phase 4.
export const RESORTS: Resort[] = [
  { id: 'winter-park', name: 'Winter Park', region: 'Colorado', pass: ['Ikon'], lat: 39.8868, lon: -105.7625, baseFt: 9000, summitFt: 12060, site: 'winterparkresort.com', color: '#C8102E' },
  { id: 'arapahoe-basin', name: 'Arapahoe Basin', region: 'Colorado', pass: ['Ikon'], lat: 39.6423, lon: -105.8717, baseFt: 10520, summitFt: 13050, site: 'arapahoebasin.com', logoImage: require('../../assets/logos/arapahoe-basin.png'), color: '#1F3A93' },
  { id: 'keystone', name: 'Keystone', region: 'Colorado', pass: ['Epic'], lat: 39.6045, lon: -105.9441, baseFt: 9280, summitFt: 12408, site: 'keystoneresort.com', color: '#E4572E' },
  { id: 'breckenridge', name: 'Breckenridge', region: 'Colorado', pass: ['Epic'], lat: 39.4806, lon: -106.0667, baseFt: 9600, summitFt: 12998, site: 'breckenridge.com', color: '#8E1B2B' },
  { id: 'vail', name: 'Vail', region: 'Colorado', pass: ['Epic'], lat: 39.6061, lon: -106.355, baseFt: 8120, summitFt: 11570, site: 'vail.com', color: '#1565C0' },
  { id: 'copper', name: 'Copper Mountain', region: 'Colorado', pass: ['Ikon'], lat: 39.5022, lon: -106.1511, baseFt: 9712, summitFt: 12313, site: 'coppercolorado.com', color: '#0097A7' },
];

export const resortById = (id: string) => RESORTS.find((r) => r.id === id);
