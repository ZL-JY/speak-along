const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { setImmediate: settle } = require('node:timers/promises');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../android/assets/recording-practice.js'), 'utf8');

class Element extends EventTarget {
  selectedIndex = 0;
  disabled = false;
  open = true;
  textContent = '';

  replaceChildren(...children) {
    this.children = children;
    this.selectedIndex = children.length ? 0 : -1;
  }

  click() {
    if (!this.disabled) this.dispatchEvent(new Event('click'));
  }
}

function setup(host = {}) {
  const panel = new Element();
  const document = new Element();
  const window = Object.assign(new EventTarget(), { isSecureContext: true, MediaRecorder: true }, host);
  const elements = new Map();
  panel.insertAdjacentHTML = (_, html) => {
    for (const match of html.matchAll(/\bid="([^"]+)"/g)) elements.set(match[1], new Element());
  };
  panel.querySelector = selector => elements.get(selector.slice(1));
  const ownAudio = new EventTarget();
  ownAudio.paused = true;
  ownAudio.pause = () => {
    if (ownAudio.paused) return;
    ownAudio.paused = true;
    ownAudio.dispatchEvent(new Event('pause'));
  };
  ownAudio.play = async () => {
    ownAudio.paused = false;
    ownAudio.dispatchEvent(new Event('play'));
  };
  ownAudio.removeAttribute = () => { delete ownAudio.src; };
  ownAudio.load = () => {};
  const stream = {
    getTracks: () => [stream.track],
    track: { stopped: false, stop() { this.stopped = true; } },
  };
  const permissions = [];
  const urls = [];
  const revoked = [];
  const playback = [];
  let tick;
  let now = 0;

  class Recorder extends EventTarget {
    state = 'inactive';
    mimeType = 'audio/webm';

    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      queueMicrotask(() => {
        const event = new Event('dataavailable');
        event.data = new Blob(['test capture']);
        this.dispatchEvent(event);
        this.dispatchEvent(new Event('stop'));
      });
    }
  }

  runInNewContext(source, {
    window, document, Blob,
    MediaRecorder: Recorder,
    navigator: { mediaDevices: {
      getUserMedia(options) {
        assert.equal(options.audio, true);
        assert.equal(options.video, undefined);
        return new Promise((resolve, reject) => permissions.push({ resolve, reject }));
      },
    } },
    Audio: function () { return ownAudio; },
    Option: function (label, index) { Object.assign(this, { label, index }); },
    performance: { now: () => now },
    setInterval(callback) { tick = callback; },
    clearInterval() { tick = undefined; },
    URL: {
      createObjectURL(blob) { urls.push(blob); return 'blob:test-' + urls.length; },
      revokeObjectURL(url) { revoked.push(url); },
    },
  });
  const practice = window.RecordingPractice.mount(panel, {
    playReference(id) { playback.push(id); },
    stopReference() { playback.push('stop'); },
  });
  practice?.setTargets([
    { id: 'full', label: '整句', text: 'Could you say that again?' },
    { id: 'part-1', label: '第 1 段', text: 'Could you' },
  ]);
  return {
    control: name => elements.get('recording-' + name),
    practice, window, document, panel, permissions, stream, urls, revoked, ownAudio, playback,
    elapse(milliseconds) { now += milliseconds; tick?.(); },
  };
}

async function allowMicrophone(state) {
  state.control('start').click();
  state.permissions.at(-1).resolve(state.stream);
  await settle();
}

test('records the selected segment and keeps A and B playback separate', async () => {
  const state = setup();
  const { control, permissions, practice, ownAudio, playback, stream, urls, revoked } = state;
  assert.equal(permissions.length, 0);
  control('target').selectedIndex = 1;
  control('target').dispatchEvent(new Event('change'));
  assert.equal(control('text').textContent, 'Could you');

  await allowMicrophone(state);
  assert.equal(control('start').textContent, '结束录音');
  assert.equal(practice.allowReference(), false);
  control('start').click();
  await settle();
  assert.ok(stream.track.stopped);
  assert.equal(urls[0].type, 'audio/webm');
  assert.match(control('status').textContent, /录音完成/);
  assert.equal(control('own').disabled, false);

  control('own').click();
  assert.equal(ownAudio.paused, false);
  assert.equal(playback.at(-1), 'stop');
  control('reference').click();
  assert.equal(ownAudio.paused, true);
  assert.equal(playback.at(-1), 'part-1');

  control('target').selectedIndex = 0;
  control('target').dispatchEvent(new Event('change'));
  assert.equal(control('own').disabled, true);
  assert.deepEqual(revoked, ['blob:test-1']);
});

test('releases a microphone grant that arrives after changing practice content', async () => {
  const state = setup();
  state.control('start').click();
  state.practice.setTargets([{ id: 0, label: '第 1 段', text: 'A new practice text.' }]);
  state.permissions[0].resolve(state.stream);
  await settle();
  assert.ok(state.stream.track.stopped);
  assert.equal(state.urls.length, 0);
  assert.equal(state.control('start').textContent, '开始录音');
});

test('handles permission denial and stops a subsequent recording at its limit', async () => {
  const state = setup();
  state.control('start').click();
  state.permissions[0].reject(Object.assign(new Error(), { name: 'NotAllowedError' }));
  await settle();
  assert.match(state.control('status').textContent, /麦克风权限未开启/);
  assert.equal(state.control('start').disabled, false);
  assert.equal(state.control('own').disabled, true);

  await allowMicrophone(state);
  state.elapse(5 * 60_000);
  await settle();
  assert.ok(state.stream.track.stopped);
  assert.equal(state.urls.length, 1);
  assert.equal(state.control('own').disabled, false);
  state.window.dispatchEvent(new Event('pagehide'));
  assert.deepEqual(state.revoked, ['blob:test-1']);
});

test('switching away during capture discards the interrupted take', async () => {
  const state = setup();
  await allowMicrophone(state);
  state.document.hidden = true;
  state.document.dispatchEvent(new Event('visibilitychange'));
  await settle();
  assert.ok(state.stream.track.stopped);
  assert.equal(state.urls.length, 0);
  assert.equal(state.control('own').disabled, true);
  assert.equal(state.control('start').textContent, '开始录音');
});

test('packaged apps expose the recorder only in the recording edition', async () => {
  const standard = [{ ReaderVoice: { recordingEnabled: () => false } }, { __TAURI__: {} }];
  for (const host of standard) {
    const state = setup(host);
    assert.equal(state.panel.hidden, true);
    assert.equal(state.control('start'), undefined);
    assert.equal(state.permissions.length, 0);
  }
  const recording = [
    { ReaderVoice: { recordingEnabled: () => true } },
    { __TAURI__: {}, speakAlongRecording: true },
  ];
  for (const host of recording) {
    const state = setup(host);
    state.control('start').click();
    assert.equal(state.permissions.length, 1);
    state.document.hidden = true;
    state.document.dispatchEvent(new Event('visibilitychange'));
    state.window.dispatchEvent(new Event('speak-app-paused'));
    state.document.hidden = false;
    state.permissions[0].resolve(state.stream);
    await settle();
    assert.equal(state.control('start').textContent, '结束录音');
    state.window.dispatchEvent(new Event('speak-app-paused'));
    assert.ok(state.stream.track.stopped);
  }
});
