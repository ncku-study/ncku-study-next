import { defineConfig } from '@playwright/test';

const port = Number(process.env.E2E_PORT || 3000);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  outputDir: './.playwright-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 3,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', channel: 'chrome', viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { browserName: 'chromium', channel: 'chrome', viewport: { width: 768, height: 1024 } } },
    { name: 'mobile', use: { browserName: 'chromium', channel: 'chrome', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: process.env.E2E_MANAGED_SERVER === 'true' ? undefined : {
    command: `node ./node_modules/next/dist/bin/next dev --port ${port}`,
    url: `${baseURL}/api/health?e2e=1`,
    env: {
      USE_MOCK: 'true', E2E_MOCK_DATA: 'true',
      NODE_OPTIONS: '--max-old-space-size=8192',
      AUTH_SECRET: 'e2e-local-test-secret-only',
      DISCORD_WEBHOOK_MAJOR: '', DISCORD_WEBHOOK_STUDY: '',
    },
    reuseExistingServer: true,
    timeout: 120 * 1000,
  },
});
