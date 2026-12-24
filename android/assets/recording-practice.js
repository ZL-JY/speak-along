'use strict';

(() => {
  const MAX_MINUTES = 5;
  const MAX_SECONDS = MAX_MINUTES * 60;

  function stopTracks(stream) {
    stream?.getTracks().forEach(track => track.stop());
  }

  function microphoneError(error) {
    switch (error?.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return '麦克风权限未开启，请在浏览器和系统设置中允许后重试。';
      case 'NotFoundError':
        return '没有找到麦克风，请连接麦克风后重试。';
      case 'NotReadableError':
        return '无法打开麦克风，请检查设备或关闭正在使用麦克风的应用。';
      default:
        return '本次录音未能完成，请重试。';
    }
  }

  function mount(panel, { playReference, stopReference }) {
    if (!panel) return;
    const android = window.ReaderVoice;
    const desktop = window.__TAURI__;
    if ((android && android.recordingEnabled?.() !== true)
        || (desktop && window.speakAlongRecording !== true)) {
      panel.hidden = true;
      return;
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      const message = document.createElement('p');
      message.className = 'recording-note';
      message.textContent = '录音对比需要支持麦克风录音的浏览器。请从 HTTPS 网页或本机预览打开。';
      panel.append(message);
      return;
    }

    panel.insertAdjacentHTML('beforeend', '<div class="recording-body">'
      + '<label for="recording-target">跟读范围</label><select id="recording-target"></select>'
      + '<p id="recording-text" lang="en-US"></p>'
      + '<div class="recording-actions">'
      + '<button type="button" id="recording-start">开始录音</button>'
      + '<button type="button" id="recording-reference">A 听示范</button>'
      + '<button type="button" id="recording-own" disabled>B 听录音</button>'
      + '<button type="button" id="recording-delete" hidden>删除录音</button>'
      + '<span id="recording-time" aria-hidden="true" hidden></span>'
      + '</div><p id="recording-status" role="status" hidden></p>'
      + '<p class="recording-note">录音仅在当前页面保留，切换练习内容时清除。单次最多 ' + MAX_MINUTES + ' 分钟。</p>'
      + '</div>');

    const select = panel.querySelector('#recording-target');
    const text = panel.querySelector('#recording-text');
    const record = panel.querySelector('#recording-start');
    const reference = panel.querySelector('#recording-reference');
    const replay = panel.querySelector('#recording-own');
    const remove = panel.querySelector('#recording-delete');
    const time = panel.querySelector('#recording-time');
    const status = panel.querySelector('#recording-status');
    const ownAudio = new Audio();
    let targets = [];
    let session;
    let recordingUrl;

    function setStatus(message) {
      status.textContent = message;
      status.hidden = !message;
    }

    function render() {
      const phase = session?.phase;
      const available = targets.length > 0;
      record.textContent = {
        requesting: '取消录音',
        recording: '结束录音',
        stopping: '正在处理',
      }[phase] || (recordingUrl ? '重新录音' : '开始录音');
      record.disabled = !available || phase === 'stopping';
      select.disabled = !available || Boolean(session);
      reference.disabled = !available || Boolean(session);
      replay.disabled = Boolean(session) || !recordingUrl;
      replay.textContent = ownAudio.paused ? 'B 听录音' : 'B 暂停回放';
      remove.hidden = !recordingUrl || Boolean(session);
      time.hidden = phase !== 'recording';
    }

    function releaseSession(take) {
      session = undefined;
      clearInterval(take.clock);
      stopTracks(take.stream);
    }

    function cancelSession(message) {
      if (!session) return;
      const take = session;
      // Invalidate callbacks before stopping. A late permission grant is
      // handled by startRecording and never starts a discarded session.
      releaseSession(take);
      if (take.recorder && take.recorder.state !== 'inactive') {
        try { take.recorder.stop(); } catch { /* The tracks are already released. */ }
      }
      setStatus(message);
      render();
    }

    function clearRecording() {
      ownAudio.pause();
      if (recordingUrl) {
        ownAudio.removeAttribute('src');
        ownAudio.load();
        URL.revokeObjectURL(recordingUrl);
        recordingUrl = undefined;
      }
    }

    function finishRecording() {
      const take = session;
      if (take?.phase !== 'recording') return;
      take.phase = 'stopping';
      clearInterval(take.clock);
      try {
        take.recorder.stop();
        stopTracks(take.stream);
        setStatus('正在处理录音…');
        render();
      } catch (error) {
        cancelSession(microphoneError(error));
      }
    }

    async function startRecording() {
      const take = { phase: 'requesting', chunks: [] };
      session = take;
      stopReference();
      ownAudio.pause();
      setStatus('正在请求麦克风权限…');
      render();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (session !== take) {
          stopTracks(stream);
          return;
        }
        take.stream = stream;
        if (!panel.open || document.hidden) {
          cancelSession('录音已取消。');
          return;
        }
        const recorder = new MediaRecorder(stream);
        take.recorder = recorder;
        recorder.addEventListener('dataavailable', ({ data }) => {
          if (session === take && data.size) take.chunks.push(data);
        });
        recorder.addEventListener('error', ({ error }) => {
          if (session === take) cancelSession(microphoneError(error));
        });
        recorder.addEventListener('stop', () => {
          if (session !== take) return;
          releaseSession(take);
          if (take.chunks.length) {
            const audio = new Blob(take.chunks, { type: recorder.mimeType || take.chunks[0].type });
            clearRecording();
            recordingUrl = URL.createObjectURL(audio);
            ownAudio.src = recordingUrl;
            setStatus('录音完成。可交替听示范和自己的录音。');
          } else {
            setStatus('没有录到声音，请重试。');
          }
          render();
        });
        recorder.start();
        take.phase = 'recording';
        const started = performance.now();
        time.textContent = '已录 0 秒';
        take.clock = setInterval(() => {
          const elapsed = Math.floor((performance.now() - started) / 1000);
          time.textContent = '已录 ' + Math.min(elapsed, MAX_SECONDS) + ' 秒';
          if (elapsed >= MAX_SECONDS) finishRecording();
        }, 250);
        setStatus('正在录音，读完后点「结束录音」。');
        render();
      } catch (error) {
        if (session === take) cancelSession(microphoneError(error));
      }
    }

    function allowReference() {
      if (session) return false;
      ownAudio.pause();
      return true;
    }

    function suspend() {
      cancelSession('录音已取消。');
      ownAudio.pause();
    }

    function setTargets(options) {
      suspend();
      clearRecording();
      targets = options;
      select.replaceChildren(...options.map((target, index) => new Option(target.label, index)));
      text.textContent = options[0]?.text || '';
      setStatus('');
      render();
    }

    select.addEventListener('change', () => {
      stopReference();
      clearRecording();
      text.textContent = targets[select.selectedIndex].text;
      setStatus('');
      render();
    });
    record.addEventListener('click', () => {
      if (session?.phase === 'requesting') cancelSession('录音已取消。');
      else if (session) finishRecording();
      else if (targets.length) startRecording();
    });
    reference.addEventListener('click', () => {
      if (allowReference()) playReference(targets[select.selectedIndex].id);
    });
    replay.addEventListener('click', async () => {
      if (session || !recordingUrl) return;
      if (!ownAudio.paused) {
        ownAudio.pause();
        return;
      }
      stopReference();
      const source = recordingUrl;
      try {
        ownAudio.currentTime = 0;
        await ownAudio.play();
      } catch (error) {
        if (recordingUrl === source && error.name !== 'AbortError') {
          setStatus('这段录音无法回放，请重新录音。');
        }
      }
    });
    remove.addEventListener('click', () => {
      clearRecording();
      setStatus('录音已删除。');
      render();
    });
    for (const event of ['play', 'pause', 'ended']) ownAudio.addEventListener(event, render);
    panel.addEventListener('toggle', () => { if (!panel.open) suspend(); });
    function suspendCapture() {
      // A permission dialog can hide the page without starting capture.
      if (session?.phase !== 'requesting') suspend();
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) suspendCapture(); });
    window.addEventListener('speak-app-paused', suspendCapture);
    window.addEventListener('pagehide', () => {
      suspend();
      clearRecording();
      setStatus('');
      render();
    });

    render();
    return { setTargets, suspend, allowReference };
  }

  window.RecordingPractice = { mount };
})();
