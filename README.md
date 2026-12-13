# Freshies

Which Colorado resort got the most snow, and which is about to?

**Live:** https://adzarrini.github.io/freshies/

- Ranks Winter Park, Arapahoe Basin, Keystone, Breckenridge, Vail and Copper Mountain by snow at the summit last night (4 PM–8 AM), then the past 3 and 7 days.
- Each resort shows last night's snow (purple) and a 7-day snowfall forecast by day (blue), with base and summit totals.
- Tap a resort for the past and forecast totals and a day-by-day table with weather, temperatures and wind.

Built with Expo (React Native), so the same code runs on iPhone, Android and the web. Weather data by [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Snow amounts are model estimates, not measured resort reports.

## Run it

```
npm install
npm run web          # in the browser at http://localhost:8081
npx expo start       # on a phone with Expo Go (scan the QR code)
npm run deploy:web   # publish the web build to GitHub Pages
```

Roadmap: [TODO.md](TODO.md). Resort logos belong to their resorts.
