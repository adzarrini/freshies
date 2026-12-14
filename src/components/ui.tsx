import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { Pass, Resort } from '@/data/resorts';
import { snow } from '@/lib/format';
import { useTheme } from '@/lib/theme';

export type Window = 24 | 72 | 168;
export const WINDOWS: { hours: Window; label: string }[] = [
  { hours: 24, label: '24 hours' },
  { hours: 72, label: '3 days' },
  { hours: 168, label: '7 days' },
];

/** The resort's logo in a circle: a bundled image if the resort has one, otherwise its website icon
 * (via Google's favicon service) on white.
 * Falls back to the resort's initials if there's no usable logo or it fails to load (e.g. offline). */
export function ResortBadge({ resort, size = 44 }: { resort: Resort; size?: number }) {
  const t = useTheme();
  const [failed, setFailed] = useState(false);
  const circle = { width: size, height: size, borderRadius: size / 2 };
  if (resort.logoImage) {
    return <Image source={resort.logoImage} style={circle} accessibilityLabel={`${resort.name} logo`} />;
  }
  if (resort.logo === false || failed) {
    const initials = resort.initials ?? resort.name.split(' ').slice(0, 2).map((w) => w[0]).join('');
    return (
      <View style={[styles.badge, circle, { backgroundColor: resort.color }]}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.36 }}>{initials}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.badge, circle, { backgroundColor: '#fff', borderColor: t.line, borderWidth: StyleSheet.hairlineWidth }]}>
      <Image
        source={{ uri: `https://www.google.com/s2/favicons?domain=${resort.site}&sz=128` }}
        style={{ width: size * 0.68, height: size * 0.68 }}
        resizeMode="contain"
        onError={() => setFailed(true)}
        accessibilityLabel={`${resort.name} logo`}
      />
    </View>
  );
}

export function PassPill({ pass }: { pass: Pass }) {
  const t = useTheme();
  const color = pass === 'Ikon' ? t.ikon : t.epic;
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <Text style={[styles.pillText, { color }]}>{pass}</Text>
    </View>
  );
}

type Bar = { label: string; value: number };

/** One bar with its amount and label underneath. */
function BarSlot({ bar, max, height, color, labelColor }: { bar: Bar; max: number; height: number; color: string; labelColor: string }) {
  const t = useTheme();
  const has = bar.value >= 0.05;
  return (
    <View style={styles.barSlot}>
      <View style={{ height, justifyContent: 'flex-end' }}>
        <View
          style={{
            height: has ? Math.max(3, (bar.value / Math.max(max, 1)) * height) : 2,
            backgroundColor: has ? color : t.line,
            borderRadius: 2,
          }}
        />
      </View>
      <Text style={[styles.barValue, { color: has ? labelColor : t.muted }]} numberOfLines={1}>
        {has ? snow(bar.value) : '0″'}
      </Text>
      <Text style={[styles.barDay, { color: labelColor === t.text ? t.muted : labelColor }]} numberOfLines={1}>{bar.label}</Text>
    </View>
  );
}

/** Bar chart of daily snowfall with the amount and day under each bar. `past` (last night's snow)
 * is drawn first, in its own color on a tinted background, split off from the forecast days.
 * `max` is shared across cards so bars compare between resorts. */
export function SnowBars({ days, past, max, height = 28 }: { days: Bar[]; past?: Bar; max: number; height?: number }) {
  const t = useTheme();
  return (
    <View style={styles.bars}>
      {past ? (
        <>
          <View style={[styles.pastBox, { backgroundColor: t.pastSoft }]}>
            <BarSlot bar={past} max={max} height={height} color={t.past} labelColor={t.past} />
          </View>
          <View style={[styles.divider, { backgroundColor: t.line }]} />
        </>
      ) : null}
      {days.map((d, i) => (
        <BarSlot key={i} bar={d} max={max} height={height} color={t.snow} labelColor={t.text} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pill: { borderWidth: 1, borderRadius: 99, paddingHorizontal: 7, paddingVertical: 1 },
  pillText: { fontSize: 11, fontWeight: '700' },
  bars: { flexDirection: 'row', gap: 3 },
  pastBox: { flex: 1.15, minWidth: 0, flexDirection: 'row', borderRadius: 6, paddingHorizontal: 3, paddingTop: 4, paddingBottom: 2, marginTop: -4, marginBottom: -2 },
  divider: { width: 1, marginHorizontal: 3 },
  barSlot: { flex: 1, minWidth: 0 },
  barValue: { fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 4, fontVariant: ['tabular-nums'] },
  barDay: { fontSize: 10.5, textAlign: 'center', marginTop: 1 },
});
