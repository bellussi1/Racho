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
        'src/app/features/expenses/allocation.ts',
        'src/app/features/import-export/csv.ts',
        'src/app/core/seo/seo.ts',
        'src/app/shared/handoff/handoff.ts',
        'src/app/core/supabase/supabase.service.ts',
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
