const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { startPreview } = require('../tools/preview.cjs');

const browser = process.env.SPEAK_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const page = path.resolve(__dirname, '../android/assets/index.html');

async function until(check, explanation, attempts = 100) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const value = await check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(explanation);
}

async function main() {
  await fs.access(page);
  const recording = process.argv.includes('--recording');
  const preview = recording || process.argv.includes('--reader') ? await startPreview() : undefined;
  const entryUrl = preview?.url || pathToFileURL(page).href;
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'speak-browser-'));
  const browserProcess = spawn(browser, [
    '--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run',
    '--disable-background-networking', '--disable-extensions',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, entryUrl,
  ], { windowsHide: true, stdio: 'ignore' });

  let socket;
  const trace = (message) => { if (process.env.SPEAK_TRACE) console.log(message); };
  try {
    const port = await until(async () => {
      try {
        const activePort = await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8');
        return activePort.split('\n')[0].trim();
      } catch { return null; }
    }, 'Browser did not start');
    const target = await until(async () => {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      return targets.find(item => item.type === 'page' && item.url === entryUrl);
    }, 'Browser did not open the local preview');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });

    let sequence = 0;
    const pending = new Map();
    socket.addEventListener('close', event => {
      for (const request of pending.values()) {
        request.reject(new Error(`Browser closed during ${request.method} (${event.code}).`));
      }
      pending.clear();
    });
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (process.env.SPEAK_TRACE && message.method === 'Runtime.consoleAPICalled') {
        console.log(message.params.type, ...message.params.args.map(argument => argument.value ?? argument.description));
      }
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
        }, 10000);
        const finish = callback => value => {
          clearTimeout(timeout);
          callback(value);
        };
        pending.set(id, { resolve: finish(resolve), reject: finish(reject), method });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true });
      if (result.exceptionDetails) throw new Error(result.result.description);
      return result.result.value;
    }

    const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const read = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).textContent`);

    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    if (process.env.SPEAK_TRACE) await send('Runtime.enable');
    if (recording) {
      await until(() => evaluate("document.readyState === 'complete' && !!document.querySelector('#reading-input')"), 'Reader did not open');
      await evaluate("document.querySelector('#reading-input').value = 'I walk to work. I take the train home.'");
      await click('#reading-form button[type="submit"]');
      await until(() => evaluate("document.querySelector('#recording-target').options.length === 3"), 'Reader recording ranges did not render');
      assert.equal(await read('#recording-text'), 'I walk to work.');
      console.log('Reader recording targets include each passage and the full text.');

      await send('Page.navigate', { url: preview.homeUrl });
      await until(() => evaluate("location.pathname === '/index.html' && document.readyState === 'complete' && !!document.querySelector('#recording-start')"), 'Library recording panel did not render');
      await until(() => evaluate("!!navigator.serviceWorker.controller"), 'Service worker did not take control');
      await new Promise(resolve => {
        preview.server.close(resolve);
        preview.server.closeAllConnections();
      });
      await evaluate(`
        navigator.mediaDevices.getUserMedia = async () => {
          const sample = window.recordingFixtureAudio = new Audio('audio/s01-part-1.mp3');
          await sample.play();
          const stream = sample.captureStream();
          window.recordingFixtureTrack = stream.getAudioTracks()[0];
          return stream;
        };`);
      await click('#recording-practice summary');
      await evaluate(`
        const selector = document.querySelector('#recording-target');
        selector.selectedIndex = 1;
        selector.dispatchEvent(new Event('change'));`);
      assert.equal(await read('#recording-text'), 'Could you');
      await click('#recording-start');
      await until(async () => (await read('#recording-start')) === '结束录音', 'Browser did not start recording the test clip');
      await until(() => evaluate('window.recordingFixtureAudio.currentTime > 0.3'), 'Recording test clip did not advance');
      await click('#recording-start');
      await until(() => evaluate("!document.querySelector('#recording-own').disabled"), 'Recording did not become playable');
      assert.equal(await evaluate('window.recordingFixtureTrack.readyState'), 'ended');
      await click('#recording-own');
      await until(async () => (await read('#recording-own')) === 'B 暂停回放', 'Recorded audio did not play');
      await click('#recording-reference');
      await until(() => evaluate("document.querySelector('audio').currentTime > 0"), 'Reference audio did not play');
      assert.match(await evaluate("document.querySelector('audio').currentSrc"), /s01-part-1\.mp3$/);
      assert.equal(await read('#recording-own'), 'B 听录音');
      await click('#next');
      assert.equal(await evaluate("document.querySelector('#recording-own').disabled"), true);
      console.log('Offline library A/B passed with native MediaRecorder and a cached lesson clip as test input.');
      return;
    }
    if (preview) {
      await until(() => evaluate("!!document.querySelector('#reading-input') && document.readyState === 'complete'"), 'Reader page did not render');
      await click('#open-my-words');
      await evaluate(`(() => {
        const values = { 'my-word-spelling': 'rugae', 'my-word-ipa': 'ˈɹuːdʒi', 'my-word-cue': '鲁吉', 'my-word-note': '组内读法' };
        for (const [id, value] of Object.entries(values)) document.getElementById(id).value = value;
        document.getElementById('my-word-form').requestSubmit();
      })()`);
      await until(() => evaluate("document.querySelectorAll('#my-words-list li').length === 1"), 'My-word save did not appear in the list');
      assert.match(await read('#my-words-list'), /rugae/);
      await click('#my-words-export');
      assert.match(await evaluate("document.querySelector('#my-words-json').value"), /"rugae"/);
      await click('#close-my-words');
      console.log('My-word save/export verified.');
      const passage = 'Hello, Alex! The public library opens at nine. Visitors can borrow books and attend free workshops.';
      await evaluate(`document.querySelector('#reading-input').value = ${JSON.stringify(passage)};
        document.querySelector('#reading-input').dispatchEvent(new Event('input'));`);
      await click('#reading-form button[type="submit"]');
      await until(() => evaluate("document.querySelectorAll('.reading-sentence').length === 3"), 'Pasted text did not produce three segments');
      assert.equal(await read('.reading-english'), 'Hello,');
      const hints = await evaluate(`Object.fromEntries(Array.from(document.querySelectorAll('.reading-word'), word =>
        [word.querySelector('.reading-english').textContent, word.querySelector('.reading-mnemonic')?.textContent]))`);
      assert.equal(hints['Hello,'], '哈 · 喽');
      assert.equal(hints.public, '帕布 · 里克');
      assert.equal(hints.library, '莱 · 布雷 · 里');
      assert.equal(hints.opens, '欧 · 彭兹');
      assert.equal(hints.at, '阿特');
      assert.match(hints.Visitors, /维兹 · 伊 · 特兹/);
      assert.equal(await evaluate("document.querySelectorAll('.reading-hint,.reading-syllable').length"), 0);
      await evaluate(`window.wordPlayback = [];
        window.ReaderVoice = {
          speak(text, rate, id) { wordPlayback.push([text, rate, id]); },
          stop() {}
        };`);
      const libraryButton = 'button.reading-word[aria-label="library"]';
      await click(libraryButton);
      assert.equal(await evaluate('wordPlayback[0][0]'), 'library');
      assert.match(await read('.reading-word-guide:not([hidden])'), /li·brar·y/);
      assert.match(await read('.reading-word-guide:not([hidden])'), /轻短的 ri/);
      assert.match(await read('.reading-word-guide:not([hidden])'), /ˈlaɪbɹɚi/);
      await click('#reading-speed');
      assert.deepEqual(await evaluate('wordPlayback.map(([text, rate]) => [text, rate])'), [['library', 1], ['library', 0.8]]);
      await evaluate(`window.readerSpeechEvent(wordPlayback.at(-1)[2], 'done');`);
      assert.equal(await evaluate(`document.querySelector(${JSON.stringify(libraryButton)}).getAttribute('aria-pressed')`), 'false');
      await click('#reading-speed');
      assert.equal(await read('#reading-speed'), '1.0×');
      await evaluate(`delete window.ReaderVoice;`);
      assert.equal(await evaluate("getComputedStyle(document.querySelector('.reading-ipa')).display"), 'none');
      await click('[data-level="intermediate"]');
      assert.equal(await read('.reading-ipa'), '/həˈloʊ/');
      assert.ok(await evaluate(`getComputedStyle(document.querySelector('.reading-ipa')).fontSize === getComputedStyle(document.querySelector('.reading-mnemonic')).fontSize && getComputedStyle(document.querySelector('.reading-ipa')).display !== 'none'`));
      await click('[data-level="advanced"]');
      assert.equal(await evaluate("getComputedStyle(document.querySelector('.reading-mnemonic')).display"), 'none');
      assert.doesNotMatch(await read('.reading-word-guide:not([hidden])'), /li·brar·y/);
      const translated = await until(async () => {
        const current = await read('#reading-translation');
        if (current.includes('暂时无法')) throw new Error(current);
        return /图书馆/.test(current) && /借/.test(current) ? current : null;
      }, 'Pasted text did not produce local Chinese translation', 900);
      console.log('Offline translation:', translated);
      assert.match(translated.split('\n')[1], /图书馆.*(?:开门|开放)/, 'Library opening hours should use natural Chinese');
      await send('Page.reload');
      await until(() => evaluate("document.querySelectorAll('.reading-sentence').length === 3 && document.querySelector('#reading-input').value.includes('library')"), 'Reader draft was not restored after reload');
      assert.equal(await read('#result-heading'), '朗读练习');
      assert.match(await read('#reading-count'), /草稿自动保存在本机/);
      console.log('Reader draft restored after reload.');
      await until(() => evaluate("document.querySelector('#reading-news-note')?.textContent.includes('2026-12')"), 'Offline news pack date is missing');
      if (process.env.SPEAK_SCREENSHOT) {
        await click('[data-level="intermediate"]');
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        await fs.writeFile(process.env.SPEAK_SCREENSHOT, Buffer.from(shot.data, 'base64'));
      }
      const voices = await evaluate(`window.speechSynthesis ? speechSynthesis.getVoices()
        .filter(voice => voice.localService && voice.lang.toLowerCase() === 'en-us').map(voice => voice.name) : []`);
      if (voices.length) {
        await click('#read-all');
        await until(() => evaluate('window.speechSynthesis.speaking'), 'Browser with a US voice did not start reading');
        await click('#read-all');
        assert.equal(await read('#read-all'), '听全文');
        console.log('Browser US offline voice started:', voices[0]);
      } else if (process.platform === 'win32') {
        await click('#read-all');
        await until(() => evaluate('!!previewAudio && previewAudio.currentTime > 0'), 'Windows local US speech did not start');
        await click('#read-all');
        assert.equal(await read('#read-all'), '听全文');
        assert.equal(await evaluate('typeof previewAudio'), 'undefined');
        console.log('Windows local US voice played real synthesized audio and stopped on request.');
      } else {
        await click('#read-all');
        await until(async () => (await read('#speech-status')).includes('离线语音'), 'Missing-voice guidance did not appear');
        console.log('Browser has no exposed US offline voice; missing-voice feedback verified.');
      }
      await click('#reading-news');
      await until(() => evaluate("!document.querySelector('#reading-source').hidden"), 'Random news did not load');
      assert.match(await read('#reading-source a'), /NASA|NOAA|ESA/);
      assert.equal(await evaluate("document.querySelector('#reading-input').value"), passage);
      await send('Page.reload');
      await until(() => evaluate("document.querySelectorAll('.reading-sentence').length === 3 && document.querySelector('#reading-input').value.includes('library') && document.querySelector('#reading-result').dataset.level === 'advanced'"), 'Personal draft or level was overwritten by news');
      assert.equal(await read('#result-heading'), '朗读练习');
      console.log('Personal draft survived random news.');
      await click('#reading-news');
      await until(() => evaluate("!document.querySelector('#reading-source').hidden"), 'Random news did not load after draft restore');
      const title = await read('#result-heading');
      await click('#reading-news');
      await until(async () => (await read('#result-heading')) !== title, 'Random news repeated immediately');
      if (process.env.SPEAK_ONLINE === '1') {
        if (process.env.SPEAK_ONLINE_BLOCK === '1') {
          await send('Network.enable');
          await send('Network.setBlockedURLs', { urls: ['*api.spaceflightnewsapi.net*'] });
        }
        await click('#reading-online-news');
        const outcome = await until(async () => {
          const status = await read('#reading-news-status');
          if (/在线新闻/.test(status)) return { online: status };
          const feedback = await read('#reading-feedback');
          if (/联网失败/.test(feedback)) return { failed: true };
          return null;
        }, 'Online news ended without success or offline fallback', 400);
        if (outcome.online) {
          console.log('Online news:', outcome.online);
        } else {
          assert.equal(await evaluate("document.querySelector('#reading-use-offline').hidden"), false, 'Offline fallback entry is missing');
          await click('#reading-use-offline');
          await until(() => evaluate("!document.querySelector('#reading-source').hidden"), 'Offline fallback did not load');
          console.log('Online news unavailable; explicit offline fallback verified.');
        }
        await send('Page.reload');
        await until(() => evaluate("document.querySelectorAll('.reading-sentence').length === 3 && document.querySelector('#reading-input').value.includes('library') && document.querySelector('#reading-result').dataset.level === 'advanced'"), 'Personal draft was overwritten by online news');
        console.log('Personal draft survived online news.');
      }
      assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Reader overflows on mobile');
      await evaluate(`translationWorker.terminate();
        translationWorker = undefined;
        window.terminatedWorkers = 0;
        window.Worker = class {
          postMessage(data) {
            if (!data.sentences) return;
            queueMicrotask(() => this.onmessage({data: {id: data.id, error: 'test worker initialization failure'}}));
          }
          terminate() { terminatedWorkers += 1; }
        };`);
      await click('#reading-form button[type="submit"]');
      await until(async () => (await read('#reading-translation')).includes('请重试'), 'Retryable translation error did not appear');
      assert.equal(await evaluate('window.terminatedWorkers'), 1, 'Retry should start a new worker after model initialization fails');
      await evaluate(`window.Worker = class {
        postMessage(data) {
          if (!data.sentences) return;
          queueMicrotask(() => this.onmessage({data: {id: data.id, error: 'WebAssembly SIMD is not supported in the current environment.'}}));
        }
        terminate() { terminatedWorkers += 1; }
      };`);
      await click('#retry-translation');
      await until(async () => (await read('#reading-translation')).includes('更新'), 'Unsupported WebView did not show update guidance');
      assert.equal(await evaluate('document.querySelector("#retry-translation").hidden'), true);
      assert.equal(await evaluate('document.querySelectorAll(".reading-sentence").length'), 3);
      await click('#clear-draft');
      assert.equal(await evaluate("document.querySelector('#reading-result').hidden"), true);
      await send('Page.reload');
      await until(() => evaluate("!document.querySelector('#reading-source').hidden && document.querySelector('#result-heading').textContent !== '朗读练习'"), 'News memory was not restored after clearing personal draft');
      console.log('News memory restored after personal clear.');
      console.log('Reader checks passed: paste, mode visibility, local translation, draft separation, and non-repeating news.');
      return;
    }
    trace('Preview navigated');
    try {
      await until(() => evaluate("document.querySelector('#sentence-text')?.textContent"), 'Practice view did not render');
    } catch (error) {
      console.error(await evaluate('({ url: location.href, state: document.readyState, text: document.body?.innerText.slice(0, 180) })'));
      throw error;
    }
    assert.equal(await read('#sentence-text'), 'Could you say that again?');
    assert.equal(await evaluate("document.querySelectorAll('#segments button').length"), 2);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'No horizontal overflow on mobile');

    await click('#hint-toggle');
    assert.equal(await evaluate("document.querySelector('#hint-content').hidden"), false);
    assert.match(await read('#hint-content'), /say.*day.*again/);
    assert.equal(await evaluate("speakLessons.some(lesson => Object.prototype.hasOwnProperty.call(lesson, 'hint'))"), false);
    trace('Hint displayed');

    await click('#play-full');
    await until(() => evaluate("document.querySelector('audio').currentTime > 0"), 'Full sentence audio did not play');
    assert.match(await evaluate("document.querySelector('audio').currentSrc"), /s01-full\.mp3$/);
    await evaluate("document.querySelector('audio').pause()");
    await until(async () => (await read('#play-full')) === '听整句', 'Playback controls did not reset after an external pause');
    await click('#play-full');
    assert.equal(await evaluate("document.querySelector('audio').paused"), false, 'One tap resumes interrupted audio');
    trace('Full audio played');

    await click('#speed-toggle');
    await click('#segments button:last-child');
    await until(() => evaluate("document.querySelector('audio').currentTime > 0 && document.querySelector('audio').currentSrc.endsWith('s01-part-2.mp3')"), 'Selected segment audio did not play');
    assert.equal(await evaluate("document.querySelector('#segments button:last-child').getAttribute('aria-pressed')"), 'true');
    assert.equal(await evaluate("document.querySelector('audio').playbackRate"), 0.8);
    trace('Segment played');

    await click('#guide-toggle');
    await until(() => evaluate("!document.querySelector('audio').paused && document.querySelector('audio').currentSrc.endsWith('s01-part-1.mp3')"), 'Guide did not start from segment one');
    await until(async () => (await read('#guide-status')).includes('轮到你读第 1 段'), 'Guide did not leave time to repeat segment one');
    assert.equal(await evaluate("document.querySelector('audio').paused"), true);
    await until(() => evaluate("!document.querySelector('audio').paused && document.querySelector('audio').currentSrc.endsWith('s01-part-2.mp3')"), 'Guide did not proceed to segment two');
    await until(async () => (await read('#guide-status')).includes('轮到你读第 2 段'), 'Guide did not leave time to repeat segment two');
    await click('#next');
    assert.equal(await evaluate("document.querySelector('#guide-toggle').getAttribute('aria-pressed')"), 'false');
    assert.ok(await evaluate("document.querySelector('audio').paused && !document.querySelector('audio').hasAttribute('src')"), 'Changing sentences cancels a guide in progress');
    await click('#previous');

    await click('#favorite');
    await click('#complete');
    assert.equal(await read('#progress-count'), '1 / 72');
    await click('#next');
    assert.notEqual(await read('#sentence-text'), 'Could you say that again?');
    await click('[data-view="favorites"]');
    assert.equal(await evaluate("document.querySelectorAll('#sentence-list button').length"), 1);
    assert.match(await read('#sentence-list'), /Could you say that again\?/);
    await click('#sentence-list button');
    assert.equal(await read('#sentence-text'), 'Could you say that again?');
    assert.equal(await evaluate('document.activeElement.id'), 'play-full');

    await send('Page.reload');
    trace('Reloaded');
    await until(() => evaluate("document.readyState === 'complete' && document.querySelector('#progress-count')?.textContent === '1 / 72'"), 'Study progress did not survive reload');
    assert.equal(await evaluate("document.querySelector('#favorite').getAttribute('aria-pressed')"), 'true');

    await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true });
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'No horizontal overflow at 320 px');
    await click('[data-view="library"]');
    await click('[data-category="cafe"]');
    assert.equal(await evaluate("document.querySelectorAll('#sentence-list button').length"), 6);

    if (process.env.SPEAK_SCREENSHOT) {
      await click('[data-view="practice"]');
      await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await evaluate("window.scrollTo(0, 0)");
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(process.env.SPEAK_SCREENSHOT, Buffer.from(shot.data, 'base64'));
    }
    console.log('Browser checks passed: offline audio, pause recovery, paced guide, segment speed, hints, progress, favorites, filtering, and mobile layout.');
  } finally {
    socket?.close();
    browserProcess.kill();
    if (preview?.server.listening) preview.server.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
