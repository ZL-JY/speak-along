const { test: base, expect } = require('playwright/test');
const { startPreview } = require('../tools/preview.cjs');

const sample = 'The public library opens at nine.';

const test = base.extend({
  preview: async ({}, use) => {
    const { server, homeUrl } = await startPreview();
    // Stop the origin itself so requests made by the service worker also fail.
    async function disconnect() {
      if (!server.listening) return;
      await new Promise(resolve => {
        server.close(resolve);
        server.closeAllConnections();
      });
    }
    try {
      await use({ disconnect, origin: new URL(homeUrl).origin });
    } finally {
      await disconnect();
    }
  },
  baseURL: async ({ preview }, use) => {
    await use(preview.origin);
  },
});

async function openCachedPage(page, path) {
  await page.goto(path);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js'),
    undefined, { timeout: 25_000 });
}

test.beforeEach(({ page }) => {
  page.on('pageerror', error => console.error('Page error:', error.message));
  page.on('console', message => {
    if (message.type() === 'error') console.error('Browser error:', message.text());
  });
});

test('iPhone-sized layout, install metadata and offline shell', async ({ page, preview }) => {
  await openCachedPage(page, '/index.html');
  await expect(page.locator('#sentence-text')).toHaveText('Could you say that again?');
  const fitsScreen = await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth);
  expect(fitsScreen).toBe(true);
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]'))
    .toHaveAttribute('content', 'yes');
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('./index.html');
  console.log('PASS: iPhone-sized layout, PWA metadata and active service worker');

  await preview.disconnect();
  await page.reload();
  await expect(page.locator('#sentence-text')).toHaveText('Could you say that again?');
  await page.getByRole('link', { name: '短文跟读' }).click();
  await expect(page.getByRole('heading', { name: '短文跟读' })).toBeVisible();
});

test('local translation, IPA and draft after an offline reopen', async ({ page, context, preview }) => {
  await openCachedPage(page, '/reader.html');
  await page.locator('#reading-input').fill(sample);
  await page.getByRole('button', { name: '生成练习' }).click();
  await expect(page.getByRole('button', { name: 'library', exact: true })).toBeVisible();
  await page.locator('button[data-level="advanced"]').click();
  await expect(page.locator('.reading-ipa').first()).toBeVisible();
  await expect(page.locator('#reading-translation')).toContainText('图书馆', { timeout: 75_000 });
  console.log('PASS: Generated IPA and Chinese translation in WebKit');

  await preview.disconnect();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/reader.html');
  await expect(reopened.locator('#reading-input')).toHaveValue(sample);
  await expect(reopened.locator('#reading-result')).toHaveAttribute('data-level', 'advanced');
  await expect(reopened.locator('#reading-translation')).toContainText('图书馆', { timeout: 75_000 });
});

async function playSample(page) {
  await page.getByRole('button', { name: '听整句' }).click();
  await expect.poll(() => page.locator('audio').evaluate(audio => ({
    started: audio.currentTime > 0,
    error: audio.error?.message ?? null,
  })), { message: 'Bundled MP3 advances the playback clock' }).toEqual({
    started: true,
    error: null,
  });
}

test('a previously played lesson can play again offline', async ({ page, preview }) => {
  await openCachedPage(page, '/index.html');
  await playSample(page);
  console.log('PASS: Bundled lesson audio plays with the origin available');
  await preview.disconnect();
  await page.reload();
  await playSample(page);
});
