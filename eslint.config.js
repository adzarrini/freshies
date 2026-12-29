// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/*', 'ios/*', 'android/*', '.expo/*']),
  expoConfig,
  {
    rules: {
      // Apostrophes and quotes are fine in <Text>; still catch a stray > or }, which is usually a typo.
      'react/no-unescaped-entities': ['error', { forbid: ['>', '}'] }],
    },
  },
]);
