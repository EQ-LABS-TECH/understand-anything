import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'benchmarks/tests/**/*.test.{js,mjs,ts,tsx}',
      'infrastructure/**/*.test.{js,mjs,ts,tsx}',
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/*.backup-*',
      '**/probe_*.test.*',
    ],
  },
});
