import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: 'coverage',
      include: [
        'src/domain/**/*.ts',
        'src/app/expense/allocation.ts',
        'src/app/transfer/csv.ts',
        'src/app/public/seo.ts',
        'src/app/public/handoff.ts',
      ],
      exclude: ['**/*.spec.ts'],
      thresholds: {
        'src/domain/**/*.ts': {
          statements: 95,
          branches: 90,
          functions: 100,
          lines: 95,
        },
      },
    },
  },
});
