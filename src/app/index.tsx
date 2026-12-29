import { useMemo } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { GROUPS, RESORTS, type Resort } from '@/data/resorts';
import { upcomingDays, type ResortForecast } from '@/lib/forecast';
import { pastSnow, problemsFor } from '@/lib/past';
import { ago, dayLabel, feet, snow } from '@/lib/format';
import { refresh, useForecasts } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { PassPill, ResortBadge, SnowBars } from '@/components/ui';

type Row = { resort: Resort; forecast?: ResortForecast; summit: number; base: number; days: { label: string; value: number }[]; nightSnow: number; past3: number; past7: number; modelOnly: boolean; sources: number; problems: number };

export default function ResortList() {
  const t = useTheme();
  const { forecasts, stations, collected, collectedError, loading, error, updatedAt } = useForecasts();
  const sections = useMemo(() => {
    const list = RESORTS.map((resort) => {
      const f = forecasts[resort.id];
      const days = f ? upcomingDays(f.summit, f.utcOffsetSeconds) : [];
      const baseDays = f ? upcomingDays(f.base, f.utcOffsetSeconds) : [];
      const past = pastSnow(resort, f, stations, collected);
      return {
        resort,
        forecast: f,
        // The big number is the sum of the 7 daily bars, so the card adds up.
        summit: days.reduce((sum, d) => sum + d.snowIn, 0),
        base: baseDays.reduce((sum, d) => sum + d.snowIn, 0),
        nightSnow: past.lastNight,
        past3: past.past3,
        past7: past.past7,
        modelOnly: past.modelOnly,
        sources: past.sources,
        problems: problemsFor(resort, stations, collected, collectedError).length,
        days: f ? days.map((d, i) => ({ label: dayLabel(d.time, f.utcOffsetSeconds, i), value: d.snowIn })) : [],
      };
    });
    // Freshest powder first: last night's snow, then the past 3 and 7 days, then the 7-day forecast.
    // Compare at the 0.1″ shown on screen, so a trace that displays as 0″ counts as 0 and
    // resorts that look tied fall through to the next measure.
    const r = (v: number) => Math.round(v * 10);
    list.sort(
      (a, b) =>
        r(b.nightSnow) - r(a.nightSnow) ||
        r(b.past3) - r(a.past3) ||
        r(b.past7) - r(a.past7) ||
        r(b.summit) - r(a.summit) ||
        a.resort.name.localeCompare(b.resort.name),
    );
    // Each group is its own ranked list, in the same order of measures.
    return GROUPS.map((g) => ({ ...g, data: list.filter((row) => row.resort.group === g.id) as Row[] })).filter((g) => g.data.length);
  }, [forecasts, stations, collected, collectedError]);

  // One scale for every card in both lists, so bars compare across them.
  const barMax = Math.max(1, ...sections.flatMap((s) => s.data.flatMap((r) => [r.nightSnow, ...r.days.map((d) => d.value)])));

  return (
    <SectionList
      contentInsetAdjustmentBehavior="automatic"
      sections={sections}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => (
        <Text style={[styles.section, { color: t.muted }]}>{section.title}</Text>
      )}
      keyExtractor={(r) => r.resort.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={loading && !!updatedAt} onRefresh={refresh} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={[styles.sub, { color: t.muted }]}>
            Ranked by snow last night (4 PM–8 AM), then the past 3 days · updated {ago(updatedAt)}
            {Platform.OS === 'web' ? (
              <Text style={{ color: t.accent }} onPress={refresh}>{loading ? ' · refreshing…' : ' · refresh'}</Text>
            ) : null}
          </Text>
          {error ? (
            <Pressable onPress={refresh} style={[styles.error, { backgroundColor: t.warnSoft }]}>
              <Text style={{ color: t.warn }}>Couldn't load the forecast: {error}. Tap to retry.</Text>
            </Pressable>
          ) : null}
          {loading && !updatedAt ? <ActivityIndicator style={{ marginTop: 24 }} /> : null}
        </View>
      }
      renderItem={({ item, index }) => (
        <Pressable
          onPress={() => router.push(`/resort/${item.resort.id}`)}
          style={({ pressed }) => [styles.card, { backgroundColor: t.card, opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={styles.cardTop}>
            <Text style={[styles.rank, { color: t.muted }]}>{index + 1}</Text>
            <ResortBadge resort={item.resort} />
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, { color: t.text }]}>{item.resort.name}</Text>
                {item.resort.pass.map((p) => <PassPill key={p} pass={p} />)}
              </View>
              <Text style={[styles.meta, { color: t.muted }]}>
                {feet(item.resort.baseFt)} – {feet(item.resort.summitFt)}
              </Text>
              {item.forecast ? (
                <Text style={[styles.meta, { color: t.past }]}>
                  {item.modelOnly ? 'Est.' : 'Fell in'} past 3 days <Text style={styles.pastNum}>{snow(item.past3)}</Text> · 7 days{' '}
                  <Text style={styles.pastNum}>{snow(item.past7)}</Text>
                  {item.problems ? <Text style={{ color: t.warn }}> · ⚠ {item.problems} source{item.problems === 1 ? '' : 's'}</Text> : null}
                </Text>
              ) : null}
            </View>
            {item.forecast ? (
              <View style={styles.totals}>
                <Text style={[styles.big, { color: item.summit >= 0.05 ? t.snow : t.muted }]}>{snow(item.summit)}</Text>
                {/* Two short lines: this column doesn't shrink, so a long one squeezes the resort name on a phone. */}
                <Text style={[styles.small, { color: t.muted }]}>next 7 days</Text>
                <Text style={[styles.small, { color: t.muted }]}>base {snow(item.base)}</Text>
              </View>
            ) : null}
          </View>
          {item.days.length ? (
            <View style={{ marginTop: 10 }}>
              <SnowBars past={{ label: 'Night', value: item.nightSnow }} days={item.days} max={barMax} />
            </View>
          ) : null}
        </Pressable>
      )}
      ListFooterComponent={
        <Text style={[styles.footer, { color: t.muted }]} onPress={() => Linking.openURL('https://open-meteo.com/')}>
          Purple: snow that already fell (last night is 4 PM–8 AM), a weighted average of each resort's snow report, ski patrol's stations, USDA SNOTEL stations and NOAA's snowfall analysis, weighted by reliability (see a resort's page) · blue: forecast for the next 7 days at the summit, from Open-Meteo.com
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  // maxWidth keeps the list readable on a laptop browser; no effect on a phone.
  list: { padding: 16, gap: 10, width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: { gap: 10, marginBottom: 4 },
  section: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 10, marginBottom: 2 },
  sub: { fontSize: 13 },
  error: { padding: 12, borderRadius: 10 },
  card: { borderRadius: 14, padding: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // Wraps, so the pass pill drops below a long name instead of cutting it off.
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  rank: { fontSize: 13, fontWeight: '700', width: 14, marginRight: -4 },
  name: { fontSize: 17, fontWeight: '700', flexShrink: 1 },
  meta: { fontSize: 12.5, marginTop: 2 },
  pastNum: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  totals: { alignItems: 'flex-end' },
  big: { fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  small: { fontSize: 12.5, fontVariant: ['tabular-nums'] },
  footer: { fontSize: 12, textAlign: 'center', marginTop: 12, marginBottom: 24 },
});
