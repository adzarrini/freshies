/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'widget',
  name: 'FreshiesWidget',
  displayName: 'Freshies',
  icon: '../../assets/icon.png',
  // containerBackground needs iOS 17.
  deploymentTarget: '17.0',
  colors: {
    $accent: '#3B82F6',
    past: { color: '#7C3AED', darkColor: '#B794F6' },
    forecast: { color: '#3B82F6', darkColor: '#6FA3F7' },
  },
  // No entitlements: the widget fetches its own data, so it needs no App Group
  // (which a free Apple ID may not be able to sign).
};
