import type { ImageSourcePropType } from 'react-native';

export type Pass = 'Ikon' | 'Epic';

export type Group = 'i70' | 'further';
export const GROUPS: { id: Group; title: string }[] = [
  { id: 'i70', title: 'I-70 & Winter Park' },
  { id: 'further', title: 'Steamboat, Crested Butte & Aspen' },
];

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
  /** Initials for the badge, when the name's first letters would not do. */
  initials?: string;
  /** Which list the resort appears in on the home screen. */
  group: Group;
  /**
   * SNOTEL stations (see data/stations.ts) for snow that already fell, nearest
   * first. With two, the app averages them: the resort sits between them.
   */
  snotel: string[];
};

// Phase 1: a fixed list. Worldwide search (OpenSkiMap data) replaces this in Phase 4.
export const RESORTS: Resort[] = [
  { id: 'winter-park', name: 'Winter Park', region: 'Colorado', pass: ['Ikon'], lat: 39.8868, lon: -105.7625, baseFt: 9000, summitFt: 12060, site: 'winterparkresort.com', color: '#C8102E', snotel: ['335:CO:SNTL', '1186:CO:SNTL'], group: 'i70' },
  { id: 'arapahoe-basin', name: 'Arapahoe Basin', region: 'Colorado', pass: ['Ikon'], lat: 39.6423, lon: -105.8717, baseFt: 10520, summitFt: 13050, site: 'arapahoebasin.com', logoImage: require('../../assets/logos/arapahoe-basin.png'), color: '#1F3A93', snotel: ['505:CO:SNTL'], group: 'i70' },
  { id: 'keystone', name: 'Keystone', region: 'Colorado', pass: ['Epic'], lat: 39.6045, lon: -105.9441, baseFt: 9280, summitFt: 12408, site: 'keystoneresort.com', color: '#E4572E', snotel: ['505:CO:SNTL'], group: 'i70' },
  { id: 'breckenridge', name: 'Breckenridge', region: 'Colorado', pass: ['Epic'], lat: 39.4806, lon: -106.0667, baseFt: 9600, summitFt: 12998, site: 'breckenridge.com', color: '#8E1B2B', snotel: ['415:CO:SNTL', '531:CO:SNTL'], group: 'i70' },
  { id: 'vail', name: 'Vail', region: 'Colorado', pass: ['Epic'], lat: 39.6061, lon: -106.355, baseFt: 8120, summitFt: 11570, site: 'vail.com', color: '#1565C0', snotel: ['842:CO:SNTL'], group: 'i70' },
  { id: 'copper', name: 'Copper Mountain', region: 'Colorado', pass: ['Ikon'], lat: 39.5022, lon: -106.1511, baseFt: 9712, summitFt: 12313, site: 'coppercolorado.com', color: '#0097A7', snotel: ['415:CO:SNTL'], group: 'i70' },
  { id: 'steamboat', name: 'Steamboat', region: 'Colorado', pass: ['Ikon'], lat: 40.4572, lon: -106.8045, baseFt: 6900, summitFt: 10568, site: 'steamboat.com', color: '#1B5E9E', snotel: ['457:CO:SNTL', '709:CO:SNTL'], group: 'further' },
  { id: 'crested-butte', name: 'Crested Butte', region: 'Colorado', pass: ['Epic'], lat: 38.8991, lon: -106.9658, baseFt: 9375, summitFt: 12162, site: 'skicb.com', color: '#B22234', snotel: ['380:CO:SNTL'], group: 'further' },
  // The four Aspen Snowmass mountains share one website icon, so they get initials instead.
  // No SNOTEL station is within 11 miles of them; ski patrol's stations cover them (collector).
  { id: 'aspen-mountain', name: 'Aspen Mountain', region: 'Colorado', pass: ['Ikon'], lat: 39.1861, lon: -106.8186, baseFt: 7945, summitFt: 11212, site: 'aspensnowmass.com', logoImage: require('../../assets/logos/aspen.png'), color: '#1D1D1F', initials: 'AM', snotel: [], group: 'further' },
  { id: 'aspen-highlands', name: 'Aspen Highlands', region: 'Colorado', pass: ['Ikon'], lat: 39.182, lon: -106.8556, baseFt: 8040, summitFt: 12392, site: 'aspensnowmass.com', logoImage: require('../../assets/logos/aspen.png'), color: '#2E6B4F', initials: 'AH', snotel: [], group: 'further' },
  { id: 'snowmass', name: 'Snowmass', region: 'Colorado', pass: ['Ikon'], lat: 39.2084, lon: -106.949, baseFt: 8104, summitFt: 12510, site: 'aspensnowmass.com', logoImage: require('../../assets/logos/aspen.png'), color: '#3A5BA0', initials: 'SM', snotel: [], group: 'further' },
  { id: 'buttermilk', name: 'Buttermilk', region: 'Colorado', pass: ['Ikon'], lat: 39.2058, lon: -106.8608, baseFt: 7870, summitFt: 9900, site: 'aspensnowmass.com', logoImage: require('../../assets/logos/aspen.png'), color: '#C98A1B', initials: 'BM', snotel: [], group: 'further' },
];

export const resortById = (id: string) => RESORTS.find((r) => r.id === id);
