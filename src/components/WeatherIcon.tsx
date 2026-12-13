import Svg, { Circle, Path } from 'react-native-svg';
import type { Theme } from '@/lib/theme';

export type Sky = 'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

/** WMO weather codes (as returned by Open-Meteo) to a sky type and a short word for it. */
export function sky(code: number): { kind: Sky; label: string } {
  if (code === 0) return { kind: 'sun', label: 'Sunny' };
  if (code <= 2) return { kind: 'partly', label: 'Some sun' };
  if (code === 3) return { kind: 'cloud', label: 'Cloudy' };
  if (code === 45 || code === 48) return { kind: 'fog', label: 'Fog' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { kind: 'rain', label: 'Rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { kind: 'snow', label: 'Snow' };
  if (code >= 95) return { kind: 'storm', label: 'Storm' };
  return { kind: 'cloud', label: 'Cloudy' };
}

const SUN = '#F5A524';
// A cloud in the top two thirds of the 24×24 box, leaving room for rain, snow or a bolt below.
const CLOUD_HIGH = 'M7 15.5h10a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.7 1.2A2.9 2.9 0 0 0 7 15.5z';
// The same cloud, centred, for plain cloudy days.
const CLOUD_MID = 'M7 17.5h10a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.7 1.2A2.9 2.9 0 0 0 7 17.5z';

/** A minimal line icon for the day's weather. */
export function WeatherIcon({ code, t, size = 22 }: { code: number; t: Theme; size?: number }) {
  const { kind } = sky(code);
  const line = { fill: 'none', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'sun' ? (
        <>
          <Circle cx="12" cy="12" r="4" stroke={SUN} {...line} />
          <Path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" stroke={SUN} {...line} />
        </>
      ) : null}
      {kind === 'partly' ? (
        <>
          <Circle cx="9" cy="9" r="3" stroke={SUN} {...line} />
          <Path d="M9 3.5v1M3.5 9h1M5.1 5.1l.7.7M12.9 5.1l-.7.7" stroke={SUN} {...line} />
          <Path d="M10 19.5h8a3 3 0 0 0 .3-6 4.2 4.2 0 0 0-8.1 1A2.5 2.5 0 0 0 10 19.5z" stroke={t.muted} {...line} />
        </>
      ) : null}
      {kind === 'cloud' ? <Path d={CLOUD_MID} stroke={t.muted} {...line} /> : null}
      {kind === 'fog' ? <Path d="M4 8h16M6 12h12M4 16h16M8 20h8" stroke={t.muted} {...line} /> : null}
      {kind === 'rain' ? (
        <>
          <Path d={CLOUD_HIGH} stroke={t.muted} {...line} />
          <Path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5" stroke={t.accent} {...line} />
        </>
      ) : null}
      {kind === 'snow' ? (
        <>
          <Path d={CLOUD_HIGH} stroke={t.muted} {...line} />
          <Circle cx="8" cy="19.5" r="1.1" fill={t.snow} />
          <Circle cx="12" cy="21" r="1.1" fill={t.snow} />
          <Circle cx="16" cy="19.5" r="1.1" fill={t.snow} />
        </>
      ) : null}
      {kind === 'storm' ? (
        <>
          <Path d={CLOUD_HIGH} stroke={t.muted} {...line} />
          <Path d="M13 16.5l-2.5 3.5h3l-2 3" stroke={t.warn} {...line} />
        </>
      ) : null}
    </Svg>
  );
}
