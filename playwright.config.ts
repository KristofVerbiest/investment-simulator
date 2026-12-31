import { defineConfig, devices } from '@playwright/test';

// Not the default port of `npm start`, which could be serving another project.
const url = 'http://localhost:4300';

// Angular Material looks at the user agent to choose between hover and touch.
const { userAgent } = devices['Pixel 7'];

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: 2,
  timeout: 15_000,
  // A slow build server shouldn't block a deployment. The trace shows what went wrong.
  retries: process.env['CI'] ? 1 : 0,
  forbidOnly: !!process.env['CI'],
  use: {
    baseURL: url,
    trace: 'on-first-retry',
    // Without the gradual changes in the charts, that would be halfway in the screenshots.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1200, height: 900 } } },
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent },
    },
  ],
  webServer: { command: 'npm start -- --port 4300', url, reuseExistingServer: true },
});
