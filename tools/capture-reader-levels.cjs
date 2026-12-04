const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { startPreview } = require('./preview.cjs');

const browser = process.env.SPEAK_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const output = path.resolve(__dirname, '../build');
const passage = process.env.SPEAK_PASSAGE || 'Hello, Alex! The public library opens at nine. Visitors can borrow books and attend free workshops.';
const prefix = process.env.SPEAK_SCREENSHOT_PREFIX || 'reader';

async function until(check, explanation, attempts = 1200) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const value = await check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(explanation);
}

async function main() {
  const preview = await startPreview();
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'speak-levels-'));
  const edge = spawn(browser, [
    '--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run',
    '--disable-background-networking', '--disable-extensions',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, preview.url,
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
      return targets.find(item => item.type === 'page' && item.url === preview.url);
    }, 'Browser did not open the reader page');

    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });

    let sequence = 0;
    const pending = new Map();
    socket.addEventListener('close', () => {
      for (const request of pending.values()) request.reject(new Error('Browser closed during screenshot run.'));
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
        }, 15000);
        pending.set(id, {
          resolve: value => { clearTimeout(timeout); resolve(value); },
          reject: error => { clearTimeout(timeout); reject(error); },
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true });
      if (result.exceptionDetails) throw new Error(result.result.description);
      return result.result.value;
    }

    const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);

    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1000, deviceScaleFactor: 2, mobile: true });
    await until(() => evaluate("!!document.querySelector('#reading-input') && document.readyState === 'complete'"), 'Reader page did not render');
    await evaluate(`document.querySelector('#reading-input').value = ${JSON.stringify(passage)};
      document.querySelector('#reading-input').dispatchEvent(new Event('input'));`);
    await click('#reading-form button[type="submit"]');
    await until(() => evaluate("document.querySelectorAll('.reading-sentence').length > 0"), 'Passage did not render');
    await until(async () => {
      const text = await evaluate("document.querySelector('#reading-translation').textContent");
      return text.length > 20 && !text.includes('正在') && !text.includes('暂时无法');
    }, 'Local translation did not finish');

    for (const level of ['beginner', 'intermediate', 'advanced']) {
      await click(`[data-level="${level}"]`);
      await new Promise(resolve => setTimeout(resolve, 250));
      const clip = await evaluate(`(() => {
        const levels = document.querySelector('#reading-levels').getBoundingClientRect();
        const result = document.querySelector('#reading-result').getBoundingClientRect();
        return {
          x: 0,
          y: Math.max(0, levels.top + scrollY - 12),
          width: innerWidth,
          height: result.bottom - levels.top + 24,
        };
      })()`);
      const shot = await send('Page.captureScreenshot', {
        format: 'png', captureBeyondViewport: true,
        clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 2 },
      });
      const file = path.join(output, `${prefix}-${level}-1.13.png`);
      await fs.writeFile(file, Buffer.from(shot.data, 'base64'));
      console.log(file, `${clip.width * 2}x${Math.round(clip.height * 2)}`);
    }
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
