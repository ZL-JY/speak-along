const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { startPreview } = require('../tools/preview.cjs');

const browser = process.env.SPEAK_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const output = path.resolve(__dirname, '../build');
const passage = 'Echocardiography revealed hyperlipidemia and comorbidities. Anticoagulation was started for thromboembolism. The echocardiogram showed a pericardial effusion. The bioinformatics pipeline used HISAT2 and featureCounts. The analysis used cheminformatics and hyperparameter tuning. The organised service used Kubernetes and PostgreSQL.';

async function until(check, explanation, attempts = 240) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const value = await check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(explanation);
}

async function main() {
  const preview = await startPreview();
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'speak-medical-'));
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
    }, 'Browser did not open the reader');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    let sequence = 0;
    const pending = new Map();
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

    for (const [name, width, height] of [['tablet', 820, 1180], ['desktop', 1440, 1000]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 1024 });
      await send('Page.navigate', { url: preview.url });
      await until(() => evaluate("document.readyState === 'complete' && !!document.querySelector('#reading-input')"), `Reader did not render at ${width}`);
      await evaluate(`document.querySelector('#reading-input').value = ${JSON.stringify(passage)};
        document.querySelector('#reading-input').dispatchEvent(new Event('input'));`);
      await evaluate("document.querySelector('#reading-form button[type=\"submit\"]').click()");
      await until(() => evaluate("document.querySelectorAll('.reading-sentence').length >= 3"), 'Medical passage did not render');
      await evaluate("document.querySelector('[data-level=\"intermediate\"]').click()");
      await new Promise(resolve => setTimeout(resolve, 300));
      await until(async () => {
        const text = await evaluate("document.querySelector('#reading-translation').textContent");
        return text.length > 10 && !text.includes('正在') && !text.includes('暂时');
      }, 'Medical translation did not finish', 900);
      const words = await evaluate(`Array.from(document.querySelectorAll('.reading-word')).map(word => ({
        english: word.querySelector('.reading-english')?.textContent || '',
        ipa: word.querySelector('.reading-ipa')?.textContent || '',
        hint: word.querySelector('.reading-mnemonic')?.textContent || '',
      })).filter(word => /[A-Za-z]/.test(word.english))`);
      const missingIpa = words.filter(word => !word.ipa).map(word => word.english);
      const missingHint = words.filter(word => !word.hint).map(word => word.english);
      assert.deepEqual(missingIpa, [], `missing IPA at ${name}: ${missingIpa.join(' ')}`);
      assert.deepEqual(missingHint, [], `missing hint at ${name}: ${missingHint.join(' ')}`);
      if (width < 1024) {
        await evaluate("document.querySelector('#reading-result').scrollIntoView({block: 'start'})");
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(path.join(output, `medical-${name}-1.23.png`), Buffer.from(shot.data, 'base64'));
      console.log(`Medical ${name}: ${width}x${height}, ${words.length} words, no missing IPA/hint`);
    }
    console.log('Medical platform checks passed: tablet and desktop.');
  } finally {
    socket?.close();
    edge.kill();
    preview.server.close();
    await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
