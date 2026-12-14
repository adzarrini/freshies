# Freshies

Which Colorado resort got the most snow, and which is about to?

**Live:** https://adzarrini.github.io/freshies/

- Two ranked lists: I-70 and Winter Park (Winter Park, Arapahoe Basin, Keystone, Breckenridge, Vail, Copper), and Steamboat, Crested Butte and Aspen's four mountains. Each ranks by snow last night (4 PM–8 AM), then the past 3 and 7 days.
- Each resort shows last night's snow (purple) and a 7-day snowfall forecast by day (blue).
- Tap a resort for every source's numbers, how much each counts, any source that failed, and a day-by-day forecast.

### Where the snow that already fell comes from

A weighted mean of every reading available for the resort (`src/lib/past.ts`):

| Source | Weight | Read by |
|---|---|---|
| Ski patrol new-snow boards (via the Colorado Avalanche Information Center) | 100% | collector |
| The resort's morning snow report | 80%, 60% on weekends | collector |
| Ski patrol snow-height sensors | 60% | collector |
| USDA SNOTEL stations | 60%, less with distance | app, live |
| NOAA National Snowfall Analysis | 30% | collector |

Each weight also drops the further a reading's data falls behind (1/24 per hour, to 25%), and a reading far from the rest is set aside as a likely fault. The weather model is used only when nothing measured is available.

The collector (`collector/collect.py`) runs hourly on GitHub Actions and publishes `snow.json` on the `data` branch; it also records any source it could not use, which the app flags.

Built with Expo (React Native), so the same code runs on iPhone, Android and the web. Forecasts by [Open-Meteo](https://open-meteo.com) (CC BY 4.0); SNOTEL by USDA NRCS; snowfall analysis by NOAA NOHRSC; station data via the Colorado Avalanche Information Center.

### iPhone widget

`targets/widget` is a SwiftUI widget (home screen, wide; lock screen, under the clock and above it) for the I-70 & Winter Park resorts: mornings (5 AM–2 PM) the most snow last night, otherwise the most forecast snow for the next ski day. It fetches `widget.json`, which the hourly workflow builds with the app's own code (`scripts/widget-summary.ts`), so it stays current without the app being opened.

## Run it

```
npm install
npm run web          # in the browser at http://localhost:8081
npx expo start       # on a phone with Expo Go (scan the QR code)
npm run deploy:web   # publish the web build to GitHub Pages
npx expo prebuild -p ios --clean   # generate the Xcode project, widget included; then build to a phone from Xcode
```

Roadmap: [TODO.md](TODO.md). Resort logos belong to their resorts.
