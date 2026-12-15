import { defineConfig } from '@playwright/test';

const browsers = (process.env['E2E_BROWSERS'] ?? 'chromium,firefox,webkit').split(',') as (
  'chromium' | 'firefox' | 'webkit'
)[];
const baseURL = process.env['E2E_BASE_URL'] ?? 'http://localhost:4200';
const local = baseURL.startsWith('http://localhost:4200');

export default defineConfig({
  testDir: 'tests',
  timeout: 90000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Sobe API local e dev server automaticamente quando o alvo é o ambiente local.
  ...(local
    ? {
        webServer: [
          {
            command: 'pnpm exec tsx server/index.ts',
            url: 'http://127.0.0.1:8787/api/groups',
            reuseExistingServer: true,
            timeout: 60000,
          },
          {
            command: 'node scripts/sync-env.mjs && pnpm exec ng serve --port 4200',
            url: 'http://localhost:4200',
            reuseExistingServer: true,
            timeout: 180000,
          },
        ],
      }
    : {}),
  projects: browsers.map((browserName) => ({ name: browserName, use: { browserName } })),
});
