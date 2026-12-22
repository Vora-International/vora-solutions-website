import { defineConfig } from '@playwright/test';

const chrome = (width, height, extra = {}) => ({ viewport: { width, height }, ...extra });

export default defineConfig({
  testDir: 'tests',
  timeout: 180_000,
  expect: { timeout: 6000 },
  workers: 2,
  retries: 0,
  reporter: [['list']],
  use: {
    actionTimeout: 8000,
    baseURL: 'http://localhost:4173',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'node scripts/serve.mjs', url: 'http://localhost:4173' },
  projects: [
    { name: 'desktop', use: chrome(1280, 800) },
    { name: 'tablet', use: chrome(870, 800) },
    { name: 'phone', use: chrome(375, 780, { hasTouch: true, isMobile: true }) },
    { name: 'small-phone', use: chrome(320, 640, { hasTouch: true, isMobile: true }) },
  ],
});
