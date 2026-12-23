const { defineConfig, devices } = require('playwright/test');

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: 'pwa-webkit.spec.cjs',
  outputDir: '../build/pwa-test-results',
  reporter: 'list',
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 10_000 },
  use: {
    ...devices['iPhone 13'],
    browserName: 'webkit',
    actionTimeout: 15_000,
    navigationTimeout: 25_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
