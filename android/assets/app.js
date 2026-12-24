'use strict';

const lessons = window.speakLessons;
const categories = {
  all: '全部', daily: '日常交流', cafe: '咖啡点单', travel: '出行问路', work: '工作沟通',
  shopping: '购物退换', dining: '餐厅用餐', health: '看病买药', housing: '租房邻里',
  bank: '银行支付', phone: '电话客服', social: '社交约见', school: '学习课堂',
};
const byId = id => document.getElementById(id);
const audio = document.querySelector('audio');
const tabs = [...document.querySelectorAll('[data-view]')];
const progress = byId('progress');
const storageKey = 'speak-along-study-v1';

function loadStudy() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch (error) {
    return {};
  }
}

const saved = loadStudy();
const knownIds = new Set(lessons.map(lesson => lesson.id));
const validIds = value => new Set(Array.isArray(value) ? value.filter(id => knownIds.has(id)) : []);
const favorites = validIds(saved.favorites);
const completed = validIds(saved.completed);
let current = Math.max(0, lessons.findIndex(lesson => lesson.id === saved.current));
let slow = saved.slow === true;
let view = 'practice';
let category = 'all';
let clip = '';
let playAttempt = 0;
let guidePart = 0;
let guideTimer = null;
let guidePrompt = '';
const recordingPractice = window.RecordingPractice?.mount(byId('recording-practice'), {
  playReference(selected) {
    stopPlayback();
    play(selected);
  },
  stopReference: stopPlayback,
});

function report(message) {
  const feedback = byId('feedback');
  feedback.textContent = message;
  feedback.hidden = !message;
}

function saveStudy() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      favorites: [...favorites], completed: [...completed], current: lessons[current].id, slow,
    }));
  } catch (error) {
    report('这次练习的记录只能保留到关闭页面前。');
  }
}

function renderPlayback() {
  const playing = !audio.paused && !audio.ended;
  const full = byId('play-full');
  const fullPlaying = playing && clip === 'full';
  full.classList.toggle('is-playing', fullPlaying);
  full.lastElementChild.textContent = fullPlaying ? '暂停' : '听整句';
  document.querySelector('.sentence-card').classList.toggle('is-playing', playing);
  document.querySelectorAll('#segments button').forEach(button => {
    const thisClip = clip === button.dataset.clip;
    button.setAttribute('aria-pressed', String(playing && thisClip));
    button.classList.toggle('guide-part', guidePart > 0 && thisClip);
  });
  byId('speed-toggle').textContent = slow ? '0.8×' : '1.0×';
  byId('speed-toggle').setAttribute('aria-pressed', String(slow));
  const guideToggle = byId('guide-toggle');
  guideToggle.setAttribute('aria-pressed', String(guidePart > 0));
  guideToggle.textContent = guidePart ? '停止带练' : '逐段带练';
  const status = byId('guide-status');
  status.hidden = !guidePrompt;
  if (status.textContent !== guidePrompt) status.textContent = guidePrompt;
}

function stopGuide() {
  clearTimeout(guideTimer);
  guideTimer = null;
  guidePart = 0;
  guidePrompt = '';
}

function stopPlayback() {
  stopGuide();
  playAttempt += 1;
  audio.pause();
  if (audio.hasAttribute('src')) {
    audio.removeAttribute('src');
    audio.load();
  }
  clip = '';
  renderPlayback();
}

async function play(selected) {
  report('');
  if (clip === selected && !audio.paused && !audio.ended) {
    playAttempt += 1;
    audio.pause();
    renderPlayback();
    return;
  }
  const attempt = ++playAttempt;
  if (clip !== selected || audio.error) {
    audio.src = `audio/${lessons[current].id}-${selected}.mp3`;
    clip = selected;
  }
  audio.defaultPlaybackRate = slow ? 0.8 : 1;
  audio.playbackRate = audio.defaultPlaybackRate;
  if (audio.ended) audio.currentTime = 0;
  try {
    const playback = audio.play();
    renderPlayback();
    await playback;
  } catch (error) {
    if (attempt !== playAttempt) return;
    stopGuide();
    renderPlayback();
    if (error.name !== 'AbortError') report('这条音频无法播放，请再点一次。');
  }
}

function playManually(selected) {
  if (recordingPractice?.allowReference() === false) return;
  if (guidePart) stopPlayback();
  play(selected);
}

function startGuidePart(index) {
  guidePart = index;
  guidePrompt = `听第 ${index} 段示范`;
  play(`part-${index}`);
}

function renderStudy() {
  const id = lessons[current].id;
  const isFavorite = favorites.has(id);
  const isComplete = completed.has(id);
  const favorite = byId('favorite');
  const complete = byId('complete');
  favorite.setAttribute('aria-pressed', String(isFavorite));
  favorite.setAttribute('aria-label', isFavorite ? '取消收藏当前句子' : '收藏当前句子');
  favorite.firstElementChild.textContent = isFavorite ? '♥' : '♡';
  complete.setAttribute('aria-pressed', String(isComplete));
  complete.textContent = isComplete ? '✓ 已练习' : '标为已练';
  progress.max = lessons.length;
  progress.value = completed.size;
  byId('progress-count').textContent = `${completed.size} / ${lessons.length}`;
}

function setHint(expanded) {
  byId('hint-toggle').setAttribute('aria-expanded', String(expanded));
  byId('hint-details').hidden = !expanded;
  byId('hint-content').hidden = !expanded;
}

function renderPractice() {
  const lesson = lessons[current];
  recordingPractice?.setTargets([
    { id: 'full', label: '整句', text: lesson.parts.join(' ') },
    ...lesson.parts.map((text, index) => ({
      id: 'part-' + (index + 1), label: '第 ' + (index + 1) + ' 段', text,
    })),
  ]);
  byId('current-category').textContent = categories[lesson.category];
  byId('sentence-number').textContent = `第 ${current + 1} 句 · 美式英语`;
  byId('sentence-text').textContent = lesson.parts.join(' ');
  byId('translation').textContent = lesson.translation;
  const entry = pronunciationMnemonics.lessons[lesson.id];
  const mnemonic = typeof entry === 'string' ? entry.trim() : '';
  byId('lesson-mnemonics').hidden = !mnemonic;
  byId('hint-content').textContent = mnemonic;
  setHint(false);

  const list = byId('segments');
  list.textContent = '';
  lesson.parts.forEach((part, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.clip = `part-${index + 1}`;
    const label = document.createElement('span');
    label.lang = 'en-US';
    label.textContent = part;
    const icon = document.createElement('i');
    icon.className = 'play-symbol';
    icon.setAttribute('aria-hidden', 'true');
    button.append(label, icon);
    button.addEventListener('click', () => playManually(button.dataset.clip));
    list.append(button);
  });

  byId('previous').disabled = current === 0;
  byId('next').disabled = current === lessons.length - 1;
  renderStudy();
  renderPlayback();
}

function selectLesson(index) {
  stopPlayback();
  report('');
  current = index;
  saveStudy();
  renderPractice();
  showView('practice');
}

function renderCollection() {
  const isLibrary = view === 'library';
  const filtered = lessons.filter(lesson => isLibrary
    ? category === 'all' || lesson.category === category
    : favorites.has(lesson.id));
  byId('collection-heading').textContent = isLibrary ? '句库' : '收藏';
  byId('list-count').textContent = `${filtered.length} 句`;
  byId('categories').hidden = !isLibrary;
  byId('empty-list').hidden = filtered.length !== 0;

  const list = byId('sentence-list');
  list.textContent = '';
  filtered.forEach(lesson => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const copy = document.createElement('span');
    const english = document.createElement('strong');
    english.lang = 'en-US';
    english.textContent = lesson.parts.join(' ');
    const chinese = document.createElement('span');
    chinese.textContent = lesson.translation;
    copy.append(english, chinese);
    const detail = document.createElement('span');
    detail.className = 'list-detail';
    detail.textContent = completed.has(lesson.id) ? '✓ 已练' : '›';
    button.append(copy, detail);
    button.addEventListener('click', () => {
      selectLesson(lessons.indexOf(lesson));
      byId('play-full').focus({ preventScroll: true });
    });
    row.append(button);
    list.append(row);
  });
}

function showView(nextView) {
  if (nextView !== view) {
    stopPlayback();
    recordingPractice?.suspend();
  }
  view = nextView;
  byId('practice').hidden = view !== 'practice';
  byId('collection').hidden = view === 'practice';
  tabs.forEach(button => {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (view !== 'practice') renderCollection();
  window.scrollTo(0, 0);
}

Object.entries(categories).forEach(([id, label]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.category = id;
  button.textContent = label;
  button.setAttribute('aria-pressed', String(id === category));
  button.addEventListener('click', () => {
    byId('categories').querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    category = id;
    renderCollection();
  });
  byId('categories').append(button);
});

byId('play-full').addEventListener('click', () => playManually('full'));
byId('guide-toggle').addEventListener('click', () => {
  if (recordingPractice?.allowReference() === false) return;
  const wasGuiding = guidePart > 0;
  stopPlayback();
  if (!wasGuiding) startGuidePart(1);
});
byId('speed-toggle').addEventListener('click', () => {
  slow = !slow;
  audio.defaultPlaybackRate = slow ? 0.8 : 1;
  audio.playbackRate = audio.defaultPlaybackRate;
  saveStudy();
  renderPlayback();
});
byId('hint-toggle').addEventListener('click', event => setHint(event.currentTarget.getAttribute('aria-expanded') === 'false'));
byId('favorite').addEventListener('click', () => {
  const id = lessons[current].id;
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  saveStudy();
  renderStudy();
});
byId('complete').addEventListener('click', () => {
  const id = lessons[current].id;
  if (completed.has(id)) completed.delete(id);
  else completed.add(id);
  saveStudy();
  renderStudy();
});
byId('previous').addEventListener('click', () => selectLesson(current - 1));
byId('next').addEventListener('click', () => selectLesson(current + 1));
tabs.forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
audio.addEventListener('play', renderPlayback);
audio.addEventListener('pause', () => {
  if (audio.paused && !audio.ended && guidePart && guideTimer === null) stopGuide();
  renderPlayback();
});
audio.addEventListener('ended', () => {
  if (guidePart) {
    const next = guidePart + 1;
    guidePrompt = `轮到你读第 ${guidePart} 段`;
    const repeatTime = Math.max(1400, audio.duration * 1000 / audio.playbackRate);
    guideTimer = setTimeout(() => {
      guideTimer = null;
      if (next <= lessons[current].parts.length) startGuidePart(next);
      else {
        stopGuide();
        renderPlayback();
      }
    }, repeatTime);
  }
  renderPlayback();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopPlayback();
});
window.addEventListener('speak-app-paused', stopPlayback);

renderPractice();
