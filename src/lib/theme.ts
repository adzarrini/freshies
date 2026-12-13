import { useColorScheme } from 'react-native';

const light = {
  bg: '#F2F4F7',
  card: '#FFFFFF',
  text: '#101828',
  muted: '#667085',
  line: '#E4E7EC',
  accent: '#2F6FDE',
  snow: '#3B82F6',
  snowSoft: '#DBEAFE',
  past: '#7C3AED',
  pastSoft: '#F1EAFE',
  warn: '#B54708',
  warnSoft: '#FEF0C7',
  ikon: '#E85D04',
  epic: '#1D4ED8',
};

const dark: typeof light = {
  bg: '#0B0D12',
  card: '#171A21',
  text: '#F2F4F7',
  muted: '#98A2B3',
  line: '#2A2F3A',
  accent: '#6F9CF0',
  snow: '#60A5FA',
  snowSoft: '#1E2B45',
  past: '#B794F6',
  pastSoft: '#251E3A',
  warn: '#FDB022',
  warnSoft: '#3A2A10',
  ikon: '#FB8C3C',
  epic: '#6F9CF0',
};

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);
