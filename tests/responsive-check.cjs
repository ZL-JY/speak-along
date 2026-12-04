const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { startPreview } = require('../tools/preview.cjs');

const browser = process.env.SPEAK_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const output = path.resolve(__dirname, '../build');

async function until(check, explanation, attempts = 200) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const value = await check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(explanation);
}

async function main() {
  const preview = await startPreview();
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'speak-responsive-'));
  const edge = spawn(browser, [
    '--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run',
    '--disable-background-networking', '--disable-extensions',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, preview.homeUrl,
  ], { windowsHide: true, stdio: 'ignore' });

  let socket;
  try {
    const port = await until(async () => {
      try {
        const activePort = await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8');
        return activePort.split('\n')[0].trim();
      } catch { return null; }
    }, 'Browser did not start');

    const target = await until(async () => {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      return targets.find(item => item.type === 'page' && item.url === preview.homeUrl);
    }, 'Browser did not open the index page');

    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });

    let sequence = 0;
    const pending = new Map();
    socket.addEventListener('close', () => {
      for (const request of pending.values()) request.reject(new Error('Browser closed during responsive check.'));
      pending.clear();
    });
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    });

    function send(method, params = {}) {
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`Browser timed out during ${method}.`));
        }, 20000);
        pending.set(id, {
          resolve: value => { clearTimeout(timeout); resolve(value); },
          reject: error => { clearTimeout(timeout); reject(error); },
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
      if (result.exceptionDetails) throw new Error(result.result.description);
      return result.result.value;
    }

    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await until(() => evaluate("document.readyState === 'complete' && !!document.querySelector('.practice-grid')"), 'Index page did not render');

    const manifestUrl = await evaluate("document.querySelector('link[rel=manifest]').href");
    const manifest = await (await fetch(manifestUrl)).json();
    assert.equal(manifest.short_name, '开口练');
    assert.ok(manifest.icons.some(icon => icon.sizes === '512x512'));
    console.log('PWA manifest:', manifest.name, manifest.icons.length, 'icons');

    const serviceWorker = await evaluate(`Promise.race([
      navigator.serviceWorker.ready.then(registration => ({
        active: Boolean(registration.active), scope: registration.scope,
      })),
      new Promise((_, reject) => setTimeout(() => reject(new Error('service worker did not activate')), 20000)),
    ])`);
    assert.equal(serviceWorker.active, true);
    const cacheNames = await evaluate('caches.keys()');
    assert.ok(cacheNames.some(name => name.startsWith('speak-along-')), 'service worker cache missing');
    const cachedReader = await evaluate(`caches.open(${JSON.stringify(cacheNames.find(name => name.startsWith('speak-along-')))})
      .then(cache => cache.match(new URL('reader.html', location.href).href)).then(Boolean)`);
    assert.equal(cachedReader, true);
    console.log('PWA service worker:', serviceWorker.scope, 'cache:', cacheNames.join(', '));

    const indexMetrics = {};
    for (const [name, width, height] of [['phone', 390, 844], ['tablet', 820, 1180], ['desktop-small', 1024, 800], ['desktop', 1440, 1000]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 760 });
      await send('Page.navigate', { url: preview.homeUrl });
      await until(() => evaluate("document.readyState === 'complete' && !!document.querySelector('.practice-grid')"), `Index did not render at ${width}`);
      await new Promise(resolve => setTimeout(resolve, 250));
      const metrics = await evaluate(`(() => {
        const tabs = document.querySelector('.tabs');
        const main = document.querySelector('main');
        const grid = document.querySelector('.practice-grid');
        const tabStyle = getComputedStyle(tabs);
        const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
        return {
          innerWidth, scrollWidth: document.documentElement.scrollWidth,
          tabsPosition: tabStyle.position, tabsDirection: tabStyle.flexDirection,
          tabsLeft: tabs.getBoundingClientRect().left, mainLeft: main.getBoundingClientRect().left,
          columns,
        };
      })()`);
      assert.ok(metrics.scrollWidth <= width + 1, `Index overflows at ${width}: ${metrics.scrollWidth}`);
      if (width === 390) {
        assert.equal(metrics.columns, 1);
        assert.equal(metrics.tabsPosition, 'fixed');
      } else if (width === 820) {
        assert.equal(metrics.columns, 2);
        assert.equal(metrics.tabsPosition, 'fixed');
      } else {
        assert.equal(metrics.columns, 2);
        assert.equal(metrics.tabsDirection, 'column');
        assert.equal(metrics.tabsPosition, 'sticky');
        assert.ok(metrics.tabsLeft < metrics.mainLeft, 'Desktop sidebar should sit left of main');
      }
      indexMetrics[name] = metrics;
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(path.join(output, `responsive-index-${name}.png`), Buffer.from(shot.data, 'base64'));
      console.log(`Index ${name}: ${width}x${height}, columns=${metrics.columns}, nav=${metrics.tabsPosition}`);
    }

    for (const [name, width, height] of [['tablet', 820, 1180], ['desktop-small', 1024, 800], ['desktop', 1440, 1000]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 1024 });
      await send('Page.navigate', { url: preview.url });
      await until(() => evaluate("document.readyState === 'complete' && !!document.querySelector('#reading-news')"), `Reader did not render at ${width}`);
      await evaluate("document.querySelector('#reading-news').click()");
      await until(() => evaluate("document.querySelectorAll('.reading-sentence').length > 1"), 'News passage did not render');
      await new Promise(resolve => setTimeout(resolve, 250));
      const metrics = await evaluate(`(() => {
        const main = document.querySelector('.reader-main');
        const composer = document.querySelector('.reader-composer').getBoundingClientRect();
        const result = document.querySelector('#reading-result').getBoundingClientRect();
        return {
          display: getComputedStyle(main).display,
          columns: getComputedStyle(main).gridTemplateColumns.split(' ').filter(Boolean).length,
          composerRight: composer.right, composerBottom: composer.bottom,
          resultLeft: result.left, resultTop: result.top,
          innerWidth, scrollWidth: document.documentElement.scrollWidth,
        };
      })()`);
      assert.ok(metrics.scrollWidth <= width + 1, `Reader overflows at ${width}: ${metrics.scrollWidth}`);
      if (width >= 1024) {
        assert.equal(metrics.display, 'grid');
        assert.equal(metrics.columns, 2);
        assert.ok(metrics.resultLeft >= metrics.composerRight, 'Reader result should sit right of composer');
      } else {
        assert.notEqual(metrics.display, 'grid');
        assert.ok(metrics.resultTop >= metrics.composerBottom, 'Tablet reader should stack composer and result');
        await evaluate("document.querySelector('#reading-result').scrollIntoView({block: 'start'})");
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(path.join(output, `responsive-reader-${name}.png`), Buffer.from(shot.data, 'base64'));
      console.log(`Reader ${name}: ${width}x${height}, display=${metrics.display}, columns=${metrics.columns}`);
    }

    console.log('Responsive checks passed: phone, tablet, desktop, PWA manifest and service worker.');
  } finally {
    socket?.close();
    edge.kill();
    preview.server.close();
    await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
