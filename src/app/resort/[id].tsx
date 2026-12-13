import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { resortById } from '@/data/resorts';
import { snowLastNight, snowNextHours, snowPastHours, upcomingDays } from '@/lib/forecast';
import { dayLabel, feet, snow, temp, wind } from '@/lib/format';
import { sky, WeatherIcon } from '@/components/WeatherIcon';
import { useForecasts } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { PassPill, ResortBadge, WINDOWS } from '@/components/ui';

const RAIN_IN = 0.02; // daily rain at the base above this gets a warning

export default function ResortDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const resort = resortById(id);
  const { forecasts } = useForecasts();
  const f = resort ? forecasts[resort.id] : undefined;

  if (!resort) {
    return <Text style={{ padding: 24, color: t.text }}>Resort not found.</Text>;
  }

  const summitDays = f ? upcomingDays(f.summit, f.utcOffsetSeconds) : [];
  const baseDays = f ? upcomingDays(f.base, f.utcOffsetSeconds) : [];
  const maxDay = Math.max(1, ...summitDays.map((d) => d.snowIn));

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: resort.name }} />
      <View style={styles.metaRow}>
        <ResortBadge resort={resort} size={52} />
        {resort.pass.map((p) => <PassPill key={p} pass={p} />)}
        <Text style={{ color: t.muted, fontSize: 13 }}>
          {resort.region} · base {feet(resort.baseFt)} · summit {feet(resort.summitFt)}
        </Text>
      </View>

      {!f ? (
        <Text style={{ color: t.muted, marginTop: 16 }}>Loading forecast…</Text>
      ) : (
        <>
          <View style={styles.tiles}>
            {[
              { label: 'Last night', summit: snowLastNight(f.summit, f.utcOffsetSeconds), base: snowLastNight(f.base, f.utcOffsetSeconds) },
              { label: 'Past 3 days', summit: snowPastHours(f.summit, 72), base: snowPastHours(f.base, 72) },
              { label: 'Past 7 days', summit: snowPastHours(f.summit, 168), base: snowPastHours(f.base, 168) },
            ].map((p) => (
              <View key={p.label} style={[styles.tile, { backgroundColor: t.pastSoft }]}>
                <Text style={[styles.tileLabel, { color: t.past }]}>{p.label}</Text>
                <Text style={[styles.tileBig, { color: t.past }]}>{snow(p.summit)}</Text>
                <Text style={[styles.tileSmall, { color: t.past }]}>base {snow(p.base)}</Text>
              </View>
            ))}
          </View>
          <View style={styles.tiles}>
            {WINDOWS.map((w) => (
              <View key={w.hours} style={[styles.tile, { backgroundColor: t.card }]}>
                <Text style={[styles.tileLabel, { color: t.muted }]}>Next {w.label}</Text>
                <Text style={[styles.tileBig, { color: t.snow }]}>{snow(snowNextHours(f.summit, w.hours))}</Text>
                <Text style={[styles.tileSmall, { color: t.muted }]}>base {snow(snowNextHours(f.base, w.hours))}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.table, { backgroundColor: t.card }]}>
            <View style={[styles.row, { borderBottomColor: t.line }]}>
              <Text style={[styles.th, styles.cDay, { color: t.muted }]}>Day</Text>
              <Text style={[styles.th, styles.cSnow, { color: t.muted }]}>Summit snow</Text>
              <Text style={[styles.th, styles.cBase, { color: t.muted }]}>Base</Text>
              <Text style={[styles.th, styles.cTemp, { color: t.muted }]}>Hi / Lo</Text>
            </View>
            {summitDays.map((d, i) => {
              const b = baseDays[i];
              const rainAtBase = b && b.rainIn >= RAIN_IN;
              return (
                <View key={d.time} style={[styles.row, { borderBottomColor: t.line }]}>
                  <View style={styles.cDay}>
                    <Text style={[styles.day, { color: t.text }]}>{dayLabel(d.time, f.utcOffsetSeconds, i)}</Text>
                    <View style={styles.sky}>
                      <WeatherIcon code={d.weatherCode} t={t} />
                      <Text style={[styles.skyLabel, { color: t.muted }]}>{sky(d.weatherCode).label}</Text>
                    </View>
                  </View>
                  <View style={styles.cSnow}>
                    <View style={[styles.barTrack, { backgroundColor: t.snowSoft }]}>
                      <View style={[styles.bar, { width: `${(d.snowIn / maxDay) * 100}%`, backgroundColor: t.snow }]} />
                    </View>
                    <Text style={[styles.snowVal, { color: d.snowIn >= 0.05 ? t.text : t.muted }]}>{snow(d.snowIn)}</Text>
                  </View>
                  <View style={styles.cBase}>
                    <Text style={[styles.cell, { color: t.muted }]}>{b ? snow(b.snowIn) : '–'}</Text>
                    {rainAtBase ? <Text style={[styles.rain, { color: t.warn }]}>rain</Text> : null}
                  </View>
                  <View style={styles.cTemp}>
                    <Text style={[styles.cell, { color: t.text }]}>{temp(d.highF)} / {temp(d.lowF)}</Text>
                    <Text style={[styles.gust, { color: t.muted }]}>gusts {wind(d.gustMph)}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          <Text style={[styles.note, { color: t.muted }]}>
            Temperatures and gusts are at the summit. "Rain" marks days when the model expects rain at the base elevation.
            Snowfall comes straight from the weather model, which assumes fairly wet snow, so light Colorado powder can
            come in deeper than shown.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 16, gap: 14 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderRadius: 14, padding: 12, alignItems: 'center' },
  tileLabel: { fontSize: 12, fontWeight: '600' },
  tileBig: { fontSize: 28, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  tileSmall: { fontSize: 12, fontVariant: ['tabular-nums'] },
  table: { borderRadius: 14, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  th: { fontSize: 11.5, fontWeight: '600' },
  cDay: { width: 64 },
  sky: { alignItems: 'flex-start', marginTop: 3, gap: 1 },
  skyLabel: { fontSize: 10.5 },
  cSnow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  cBase: { width: 44, alignItems: 'flex-end' },
  cTemp: { width: 82, alignItems: 'flex-end' },
  day: { fontSize: 14, fontWeight: '600' },
  barTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4 },
  snowVal: { width: 38, textAlign: 'right', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  cell: { fontSize: 13.5, fontVariant: ['tabular-nums'] },
  rain: { fontSize: 11, fontWeight: '700' },
  gust: { fontSize: 11 },
  note: { fontSize: 12, lineHeight: 17 },
});
