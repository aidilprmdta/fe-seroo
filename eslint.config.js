// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/**',
      'dist-web/**',
      '.expo/**',
      'node_modules/**',
      'assets/**',
    ],
  },
  {
    // React Compiler hooks rules baru (expo 58) menandai pola lama yang sudah
    // berjalan (load-on-mount, ref animasi). Turunkan ke warning sampai migrasi
    // pola effect/ref selesai; jangan hapus rule.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
    },
  },
]);
