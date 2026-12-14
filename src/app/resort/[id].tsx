import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { resortById } from '@/data/resorts';
import { snowNextHours, upcomingDays } from '@/lib/forecast';
import { pastSnow, problemsFor, SOURCE_NAMES, WINDOWS as WINDOW_IDS, type PastSnow, type Reading, type Window } from '@/lib/past';
import { clock, dayLabel, feet, snow, temp, wind } from '@/lib/format';
import { sky, WeatherIcon } from '@/components/WeatherIcon';
import { useForecasts } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { PassPill, ResortBadge, WINDOWS } from '@/components/ui';

const RAIN_IN = 0.02; // daily rain at the base above this gets a warning

/** A reading's share of the total weight for one window. */
function shareOf(past: PastSnow, r: Reading, w: Window): number {
  const total = past.readings.reduce((a, x) => a + x.weight[w], 0);
  return total > 0 ? r.weight[w] / total : 0;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

const countFor = (past: PastSnow, w: Window) => past.readings.filter((r) => r.weight[w] > 0).length;

export default function ResortDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const resort = resortById(id);
  const { forecasts, stations, collected, collectedError } = useForecasts();
  const f = resort ? forecasts[resort.id] : undefined;

  if (!resort) {
    return <Text style={{ padding: 24, color: t.text }}>Resort not found.</Text>;
  }

  const summitDays = f ? upcomingDays(f.summit, f.utcOffsetSeconds) : [];
  const baseDays = f ? upcomingDays(f.base, f.utcOffsetSeconds) : [];
  const maxDay = Math.max(1, ...summitDays.map((d) => d.snowIn));
  const past = pastSnow(resort, f, stations, collected);
  const problems = problemsFor(resort, stations, collected, collectedError);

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
            {(
              [
                ['lastNight', 'Last night'],
                ['past3', 'Past 3 days'],
                ['past7', 'Past 7 days'],
              ] as const
            ).map(([w, label]) => (
              <View key={w} style={[styles.tile, { backgroundColor: t.pastSoft }]}>
                <Text style={[styles.tileLabel, { color: t.past }]}>{label}</Text>
                <Text style={[styles.tileBig, { color: t.past }]}>{snow(past[w])}</Text>
                <Text style={[styles.tileSmall, { color: t.past }]}>
                  {past.modelOnly && !past.readings.some((r) => r.weight[w] > 0) ? 'model estimate' : `weighted, ${countFor(past, w)} source${countFor(past, w) === 1 ? '' : 's'}`}
                </Text>
              </View>
            ))}
          </View>
          {problems.length ? (
            <View style={[styles.problems, { backgroundColor: t.warnSoft }]}>
              <Text style={[styles.srcName, { color: t.warn }]}>
                {problems.length === 1 ? '1 source has a problem' : `${problems.length} sources have problems`}; the estimate uses the rest
              </Text>
              {problems.map((p, i) => (
                <Text key={i} style={[styles.srcDetail, { color: t.warn }]}>
                  • {p.name} {p.message}
                </Text>
              ))}
            </View>
          ) : null}
          <View style={[styles.table, { backgroundColor: t.card }]}>
            <View style={[styles.row, { borderBottomColor: t.line }]}>
              <Text style={[styles.th, { flex: 1, color: t.muted }]}>Every source · share of the weight</Text>
              <Text style={[styles.th, styles.cNum, { color: t.muted }]}>Last night</Text>
              <Text style={[styles.th, styles.cNum, { color: t.muted }]}>3 days</Text>
              <Text style={[styles.th, styles.cNum, { color: t.muted }]}>7 days</Text>
            </View>
            {past.readings.map((r, i) => (
              <View key={`${r.source}-${r.name}-${i}`} style={[styles.row, { borderBottomColor: t.line }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.srcName, { color: t.text }]}>{r.name}</Text>
                  <Text style={[styles.srcDetail, { color: t.muted }]}>
                    {r.source === 'patrol' || r.source === 'snotel' ? `${SOURCE_NAMES[r.source]} · ` : ''}
                    {r.detail}
                    {r.asOf ? ` · as of ${clock(r.asOf, f.utcOffsetSeconds)}` : ''} · reliability {Math.round(r.trust * 100)}%
                    {r.recency.lastNight < 0.995 || r.recency.past3 < 0.995 ? ` · recency ${pct(r.recency.lastNight)} last night, ${pct(r.recency.past3)} 3 days` : ''}
                  </Text>
                </View>
                {WINDOW_IDS.map((w) => {
                  const v = r.amounts[w];
                  const share = shareOf(past, r, w);
                  return (
                    <View key={w} style={styles.cNum}>
                      <Text style={[styles.srcVal, { color: v === undefined || r.outlier[w] ? t.muted : t.text }, r.outlier[w] && styles.struck]}>
                        {v === undefined ? '–' : snow(v)}
                      </Text>
                      <Text style={[styles.share, { color: r.outlier[w] ? t.warn : t.muted }]}>
                        {v === undefined ? '' : r.outlier[w] ? 'outlier' : `${Math.round(share * 100)}%`}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
            <View style={[styles.row, { borderBottomColor: 'transparent' }]}>
              <Text style={[styles.srcName, { flex: 1, color: t.past }]}>Weighted estimate</Text>
              {WINDOW_IDS.map((w) => (
                <Text key={w} style={[styles.cNum, styles.srcVal, { color: t.past }]}>{snow(past[w])}</Text>
              ))}
            </View>
          </View>
          <Text style={[styles.note, { color: t.muted }]}>
            Each reading counts by how reliable its kind of measurement is: ski patrol new-snow boards 100%; the resort's
            report 80% (60% on weekends, when resorts have been found to report about 23% more snow); patrol snow-height
            sensors and SNOTEL stations 60% (SNOTEL less with distance); NOAA's analysis 30%. Stations of one kind share
            their weight. Each also counts less the further its data falls short of the end of the period (8 AM for last night, now for 3 and 7 days): 1/24 less per hour behind, to a floor of 25%. A reading far from the rest is treated as a likely sensor fault and kept at 10%.
          </Text>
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
  cNum: { width: 58, textAlign: 'right' },
  srcName: { fontSize: 13.5, fontWeight: '600' },
  srcDetail: { fontSize: 11.5, marginTop: 1 },
  srcVal: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'right' },
  share: { fontSize: 10.5, textAlign: 'right', fontVariant: ['tabular-nums'] },
  struck: { textDecorationLine: 'line-through' },
  problems: { borderRadius: 12, padding: 12, gap: 3 },
});
