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
  // Sobe apenas o dev server quando o alvo é o ambiente local (o app não depende de API).
  ...(local
    ? {
        webServer: [
          {
            command: 'pnpm exec ng serve --port 4200',
            url: 'http://localhost:4200',
            reuseExistingServer: true,
            timeout: 180000,
          },
        ],
      }
    : {}),
  projects: browsers.map((browserName) => ({ name: browserName, use: { browserName } })),
});
