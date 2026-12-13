// Extends app.json. EXPO_BASE_URL sets the path the web build is served under,
// e.g. /freshies for https://adzarrini.github.io/freshies/ (see scripts/deploy-web.sh).
// Left unset, the dev server runs at the root as usual.
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}) },
});
