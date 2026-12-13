import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Pass } from '@/data/resorts';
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

/** Small bar chart of daily snowfall. `max` is shared across cards so bars compare between resorts. */
export function SnowBars({ values, max, height = 28 }: { values: number[]; max: number; height?: number }) {
  const t = useTheme();
  return (
    <View style={[styles.bars, { height }]}>
      {values.map((v, i) => (
        <View key={i} style={styles.barSlot}>
          <View
            style={{
              height: v > 0.05 ? Math.max(3, (v / Math.max(max, 1)) * height) : 2,
              backgroundColor: v > 0.05 ? t.snow : t.line,
              borderRadius: 2,
            }}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', borderRadius: 9, padding: 2 },
  segItem: { flex: 1, paddingVertical: 6, borderRadius: 7, alignItems: 'center' },
  segText: { fontSize: 13, fontWeight: '600' },
  pill: { borderWidth: 1, borderRadius: 99, paddingHorizontal: 7, paddingVertical: 1 },
  pillText: { fontSize: 11, fontWeight: '700' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  barSlot: { flex: 1, justifyContent: 'flex-end' },
});
