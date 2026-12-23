const { test, expect } = require('playwright/test');

const sample = 'The public library opens at nine.';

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

test('iPhone-sized layout, install metadata and offline shell', async ({ page, context }) => {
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

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#sentence-text')).toHaveText('Could you say that again?');
  await page.getByRole('link', { name: '短文跟读' }).click();
  await expect(page.getByRole('heading', { name: '短文跟读' })).toBeVisible();
});

test('local translation, IPA and draft after an offline reopen', async ({ page, context }) => {
  await openCachedPage(page, '/reader.html');
  await page.locator('#reading-input').fill(sample);
  await page.getByRole('button', { name: '生成练习' }).click();
  await expect(page.getByRole('button', { name: 'library', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '音标', exact: true }).click();
  await expect(page.locator('.reading-ipa').first()).toBeVisible();
  await expect(page.locator('#reading-translation')).toContainText('图书馆', { timeout: 75_000 });

  await context.setOffline(true);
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

test('a previously played lesson can play again offline', async ({ page, context }) => {
  await openCachedPage(page, '/index.html');
  await playSample(page);
  await context.setOffline(true);
  await page.reload();
  await playSample(page);
});
