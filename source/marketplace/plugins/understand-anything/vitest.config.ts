import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'src/**/*.test.{js,mjs,ts,tsx}',
      'tests/**/*.test.{js,mjs,ts,tsx}',
      'scripts/**/*.test.{js,mjs,ts,tsx}',
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/*.backup-*',
      '**/probe_*.test.*',
    ],
  },
});
