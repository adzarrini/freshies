// Extends app.json.
// - EXPO_BASE_URL sets the path the web build is served under, e.g. /freshies for
//   https://adzarrini.github.io/freshies/ (see scripts/deploy-web.sh). Left unset,
//   the dev server runs at the root as usual.
// - APPLE_TEAM_ID signs the iPhone build (app and widget). It lives in .env.local,
//   which git ignores, so the team ID stays out of the public repo.
module.exports = ({ config }) => ({
  ...config,
  ios: { ...config.ios, ...(process.env.APPLE_TEAM_ID ? { appleTeamId: process.env.APPLE_TEAM_ID } : {}) },
  experiments: { ...config.experiments, ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}) },
});
