// Medição local de Web Vitals (LCP, CLS, long tasks) no build de produção.
// Uso: npm run build && npm run api && npm run preview (em outro terminal) && node scripts/perf-audit.mjs
import { chromium } from '@playwright/test';

const base = process.env['AUDIT_BASE_URL'] ?? 'http://127.0.0.1:4300';
const paths = ['/', '/dividir-conta', '/dividir-conta-restaurante', '/calculadora-de-churrasco'];
const viewports = [
  { name: 'mobile 390x844', width: 390, height: 844 },
  { name: 'desktop 1440x900', width: 1440, height: 900 },
];

const browser = await chromium.launch();
try {
  for (const viewport of viewports) {
    for (const path of paths) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.addInitScript(() => {
        const metrics = { lcp: 0, cls: 0, longTasks: 0, longTaskMs: 0 };
        Object.defineProperty(window, '__metrics', { value: metrics });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) metrics.lcp = entry.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) metrics.cls += entry.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            metrics.longTasks++;
            metrics.longTaskMs += entry.duration;
          }
        }).observe({ type: 'longtask', buffered: true });
      });
      await page.goto(base + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1200);
      const data = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const fcp = performance.getEntriesByName('first-contentful-paint')[0];
        const metrics = window.__metrics;
        return {
          lcp: Math.round(metrics.lcp),
          cls: Number(metrics.cls.toFixed(4)),
          fcp: Math.round(fcp?.startTime ?? 0),
          dcl: Math.round(nav.domContentLoadedEventEnd),
          load: Math.round(nav.loadEventEnd),
          longTasks: metrics.longTasks,
          longTaskMs: Math.round(metrics.longTaskMs),
          transferredKb: Math.round(
            performance
              .getEntriesByType('resource')
              .reduce((total, entry) => total + (entry.transferSize || 0), 0) / 1024,
          ),
        };
      });
      console.log(viewport.name.padEnd(18), path.padEnd(28), JSON.stringify(data));
      await context.close();
    }
  }
} finally {
  await browser.close();
}
