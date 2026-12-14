# Freshies: roadmap

- [x] Phase 1: forecasts for six Colorado resorts (base and summit), sorted by most snow
- [x] Web app on GitHub Pages (`npm run deploy:web`), ranked by last night's snow, then the past 3 and 7 days;
      purple past-snow bar, labeled daily forecast bars, resort logos, Freshies logo and app icon
- [ ] Settings: switch units (cm, °C, km/h). All formatting lives in `src/lib/format.ts`
- [ ] Phase 3: save favorite resorts on the phone
- [ ] Phase 4: worldwide resort search (OpenSkiMap ski-area data)
- [x] Measured snowfall: SNOTEL, ski patrol stations, resort reports and NOAA, weighted by reliability and recency (hourly collector)
- [ ] Phase 5: Colorado avalanche danger; Synoptic stations and snow-stake cams for the resorts without patrol data
      (most useful next: "last night" is a model estimate today; measured new snow would make the ranking real)
- [ ] Phase 6: snow alerts (local notifications, user-set threshold)
- [ ] Phase 7: native build + home screen widget
- [ ] Phase 8: Cloudflare Worker (forecast cache, scheduled checks, push alerts)

## Ideas
- [ ] Make the last-night window (4 PM–8 AM) adjustable in settings
