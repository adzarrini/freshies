import type { Station } from '@/lib/observed';

/** SNOTEL stations used for measured snowfall, with their coordinates for the distance shown in the app. */
export const STATIONS: Record<string, Station & { lat: number; lon: number }> = {
  '335:CO:SNTL': { triplet: '335:CO:SNTL', name: 'Berthoud Summit', elevationFt: 11300, lat: 39.80364, lon: -105.77786 },
  '1186:CO:SNTL': { triplet: '1186:CO:SNTL', name: 'Fool Creek', elevationFt: 11130, lat: 39.86866, lon: -105.86765 },
  '505:CO:SNTL': { triplet: '505:CO:SNTL', name: 'Grizzly Peak', elevationFt: 11110, lat: 39.64646, lon: -105.8694 },
  '531:CO:SNTL': { triplet: '531:CO:SNTL', name: 'Hoosier Pass', elevationFt: 11600, lat: 39.36092, lon: -106.05999 },
  '842:CO:SNTL': { triplet: '842:CO:SNTL', name: 'Vail Mountain', elevationFt: 10290, lat: 39.61765, lon: -106.38019 },
  '415:CO:SNTL': { triplet: '415:CO:SNTL', name: 'Copper Mountain', elevationFt: 10500, lat: 39.48917, lon: -106.17154 },
  '457:CO:SNTL': { triplet: '457:CO:SNTL', name: 'Dry Lake', elevationFt: 8240, lat: 40.5337, lon: -106.7814 },
  '709:CO:SNTL': { triplet: '709:CO:SNTL', name: 'Rabbit Ears', elevationFt: 9390, lat: 40.36735, lon: -106.74118 },
  '380:CO:SNTL': { triplet: '380:CO:SNTL', name: 'Butte', elevationFt: 10190, lat: 38.89435, lon: -106.95327 },
};
