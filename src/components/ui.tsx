import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Pass } from '@/data/resorts';
import { snow } from '@/lib/format';
import { useTheme } from '@/lib/theme';

export type Window = 24 | 72 | 168;
export const WINDOWS: { hours: Window; label: string }[] = [
  { hours: 24, label: '24 hours' },
  { hours: 72, label: '3 days' },
  { hours: 168, label: '7 days' },
];

export function WindowPicker({ value, onChange }: { value: Window; onChange: (w: Window) => void }) {
  const t = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: t.line }]}>
      {WINDOWS.map((w) => {
        const on = w.hours === value;
        return (
          <Pressable
            key={w.hours}
            onPress={() => onChange(w.hours)}
            style={[styles.segItem, on && { backgroundColor: t.card }]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.segText, { color: on ? t.text : t.muted }]}>{w.label}</Text>
          </Pressable>
        );
      })}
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

/** Bar chart of daily snowfall with the amount and day under each bar.
 * `max` is shared across cards so bars compare between resorts. */
export function SnowBars({ days, max, height = 28 }: { days: { label: string; value: number }[]; max: number; height?: number }) {
  const t = useTheme();
  return (
    <View style={styles.bars}>
      {days.map((d, i) => {
        const has = d.value >= 0.05;
        return (
          <View key={i} style={styles.barSlot}>
            <View style={{ height, justifyContent: 'flex-end' }}>
              <View
                style={{
                  height: has ? Math.max(3, (d.value / Math.max(max, 1)) * height) : 2,
                  backgroundColor: has ? t.snow : t.line,
                  borderRadius: 2,
                }}
              />
            </View>
            <Text style={[styles.barValue, { color: has ? t.text : t.muted }]} numberOfLines={1}>
              {has ? snow(d.value) : '0″'}
            </Text>
            <Text style={[styles.barDay, { color: t.muted }]} numberOfLines={1}>{d.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', borderRadius: 9, padding: 2 },
  segItem: { flex: 1, paddingVertical: 6, borderRadius: 7, alignItems: 'center' },
  segText: { fontSize: 13, fontWeight: '600' },
  pill: { borderWidth: 1, borderRadius: 99, paddingHorizontal: 7, paddingVertical: 1 },
  pillText: { fontSize: 11, fontWeight: '700' },
  bars: { flexDirection: 'row', gap: 3 },
  barSlot: { flex: 1, minWidth: 0 },
  barValue: { fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 4, fontVariant: ['tabular-nums'] },
  barDay: { fontSize: 10.5, textAlign: 'center', marginTop: 1 },
});
