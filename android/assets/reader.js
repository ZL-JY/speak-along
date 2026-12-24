'use strict';

const byId = id => document.getElementById(id);
const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const form = byId('reading-form');
const input = byId('reading-input');
const result = byId('reading-result');
const lines = byId('reading-lines');
const translation = byId('reading-translation');
const speechStatus = byId('speech-status');
const ttsSettings = byId('tts-settings');
const ttsOnline = byId('tts-online');
const ttsOnlineNote = byId('tts-online-note');
let retrySpeech;
const levels = Array.from(document.querySelectorAll('[data-level][aria-pressed]'));
let pronunciationPromise;
let translationWorker;
let generation = 0;
let material;
let lastNewsId;
let slow = false;
let playback;
let activeWord;
let utterance;
let previewAudio;
let previewRequest;
let speechToken = 0;
let currentText = '';
let currentNews;
let currentNewsId;
let currentMode;
let draftTimer;
let draftWarningShown = false;
const personalDraftKey = 'speak-along-reader-personal-v1';
const newsMemoryKey = 'speak-along-reader-news-v1';
const legacyDraftKey = 'speak-along-reader-draft-v1';
const onlineNewsUrl = 'https://api.spaceflightnewsapi.net/v4/articles/?limit=20';
let onlineNewsBusy = false;
let myWords = [];
let customReadings = {};
let myWordsEditing = '';
let lastRender;
const myWordsKey = 'speak-along-my-words-v1';
const recordingPractice = window.RecordingPractice?.mount(byId('recording-practice'), {
  playReference(selected) {
    stopSpeech();
    if (selected === 'all') readFrom(0, true);
    else readFrom(selected, false);
  },
  stopReference: stopSpeech,
});

function updateCount() {
  byId('reading-count').textContent = `${input.value.length} / 2400 字符 · 我的短文草稿自动保存在本机`;
}

function readStored(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === 'object' ? value : null;
  } catch (error) {
    return null;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    if (!draftWarningShown) {
      draftWarningShown = true;
      showStatus(byId('reading-feedback'), '这次输入无法保存在本机浏览器；离开页面后需要重新粘贴。');
    }
    return false;
  }
}

function removeStored(key) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    // Storage can be unavailable in private browsing; nothing else to clear.
  }
}

function savePersonalDraft() {
  clearTimeout(draftTimer);
  if (currentMode !== 'personal') return;
  if (!currentText) {
    removeStored(personalDraftKey);
    return;
  }
  writeStored(personalDraftKey, {
    text: currentText,
    level: result.dataset.level || 'beginner',
    savedAt: Date.now(),
  });
}

function saveNewsMemory() {
  if (currentMode !== 'news' || !currentNews || !currentText) return;
  writeStored(newsMemoryKey, {
    text: currentText,
    item: currentNews,
    level: result.dataset.level || 'beginner',
    savedAt: Date.now(),
  });
}

function saveCurrentDraft() {
  if (currentMode === 'personal') savePersonalDraft();
  else if (currentMode === 'news') saveNewsMemory();
}

function scheduleDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(savePersonalDraft, 180);
}

function clearDraft() {
  clearTimeout(draftTimer);
  removeStored(personalDraftKey);
  if (currentMode !== 'personal') {
    showStatus(byId('reading-feedback'), '我的短文草稿已清除；当前新闻仍保留。');
    return;
  }
  currentText = '';
  currentNews = undefined;
  currentNewsId = undefined;
  currentMode = undefined;
  input.value = '';
  updateCount();
  generation += 1;
  stopSpeech();
  material = undefined;
  recordingPractice?.setTargets([]);
  lines.textContent = '';
  translation.textContent = '';
  result.hidden = true;
  showStatus(byId('reading-feedback'), '我的短文草稿已清除。');
  input.focus();
}

function migrateLegacyDraft() {
  const legacy = readStored(legacyDraftKey);
  if (!legacy) return;
  if (legacy.news || legacy.newsId) {
    const item = legacy.news || (legacy.newsId ? readingNews.find(entry => entry.id === legacy.newsId) : undefined);
    if (legacy.text) {
      writeStored(newsMemoryKey, {
        text: legacy.text,
        item: item || null,
        level: legacy.level || 'beginner',
        savedAt: legacy.savedAt || Date.now(),
      });
    }
  } else if (legacy.text) {
    writeStored(personalDraftKey, {
      text: legacy.text,
      level: legacy.level || 'beginner',
      savedAt: legacy.savedAt || Date.now(),
    });
  }
  removeStored(legacyDraftKey);
}

function restoreDraft() {
  migrateLegacyDraft();
  const personal = readStored(personalDraftKey);
  const newsRecord = readStored(newsMemoryKey);
  const record = personal?.text ? personal : newsRecord?.text ? newsRecord : null;
  if (!record) return;
  currentMode = personal?.text ? 'personal' : 'news';
  currentText = record.text;
  input.value = record.text;
  updateCount();
  if (currentMode === 'news') {
    currentNews = newsRecord.item || undefined;
    currentNewsId = currentNews?.id;
    if (currentNewsId) lastNewsId = currentNewsId;
  }
  showMaterial(record.text, currentNews).then(restored => {
    if (!restored) return;
    if (record.level) setLevel(record.level);
    if (currentMode === 'news' && currentNews?.id?.startsWith('online-')) {
      setNewsStatus(`已恢复在线新闻 · ${currentNews.date} · ${currentNews.source}`);
    }
    showStatus(byId('reading-feedback'), currentMode === 'personal'
      ? '已恢复我的短文；草稿只保存在本机浏览器。'
      : '已恢复上次新闻；我的短文草稿仍单独保存。');
  });
}

function loadMyWords() {
  try {
    const data = JSON.parse(localStorage.getItem(myWordsKey));
    const raw = Array.isArray(data) ? data : data?.words;
    myWords = MyWords.normalizeList(raw).filter(entry => Reading.ipaToPhones(entry.ipa));
  } catch (error) {
    myWords = [];
  }
  buildCustomReadings();
  renderMyWords();
}

function saveMyWords() {
  try {
    localStorage.setItem(myWordsKey, JSON.stringify({ version: MyWords.VERSION, words: myWords }));
    return true;
  } catch (error) {
    setMyWordStatus('我的词条无法保存在本机浏览器。');
    return false;
  }
}

function buildCustomReadings() {
  customReadings = {};
  for (const entry of myWords) {
    const phones = Reading.ipaToPhones(entry.ipa);
    if (phones) customReadings[entry.spelling] = { ...entry, phones };
  }
}

function setMyWordStatus(message) {
  showStatus(byId('my-word-status'), message);
}

function setMyWordsIoStatus(message) {
  showStatus(byId('my-words-io-status'), message);
}

function renderMyWords() {
  const list = byId('my-words-list');
  if (!list) return;
  list.textContent = '';
  byId('my-words-count').textContent = String(myWords.length);
  for (const entry of myWords) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<strong>${escapeHtml(entry.spelling)}</strong> <small>/${escapeHtml(entry.ipa)}/</small>${entry.cue ? ` <small>${escapeHtml(entry.cue)}</small>` : ''}`;
    button.addEventListener('click', () => openMyWords(entry));
    row.append(button);
    list.append(row);
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function openMyWords(prefill) {
  const panel = byId('my-words-panel');
  panel.hidden = false;
  const entry = prefill || {};
  myWordsEditing = entry.spelling ? String(entry.spelling).toLowerCase() : '';
  byId('my-word-spelling').value = entry.spelling || '';
  byId('my-word-ipa').value = entry.ipa || '';
  byId('my-word-cue').value = entry.cue || '';
  byId('my-word-speech').value = entry.speech || '';
  byId('my-word-note').value = entry.note || '';
  byId('my-word-delete').hidden = !myWordsEditing;
  setMyWordStatus('');
  renderMyWords();
  panel.scrollIntoView({ block: 'start' });
  if (!myWordsEditing) byId('my-word-spelling').focus({ preventScroll: true });
}

function openMyWordFromReading(word) {
  const spelling = (word.display.match(/[A-Za-z][A-Za-z0-9'-]*/) || [word.display])[0].toLowerCase();
  const ipa = word.ipa || (word.phones ? Reading.toIpa(word.phones) : '');
  const cue = word.mnemonic || (word.soundGuide || []).map(beat => beat.text).join(' · ');
  const note = word.mnemonicNote || word.note || '';
  const speech = word.speech && word.speech.toLowerCase() !== spelling ? word.speech : '';
  openMyWords({ spelling, ipa, cue, note, speech });
}

function refreshReading() {
  if (!material || !lastRender) return;
  renderLines(lastRender.dictionary, lastRender.references, lastRender.guideForWord);
}

function saveMyWord(event) {
  event.preventDefault();
  const spelling = byId('my-word-spelling').value.trim().toLowerCase();
  const ipa = byId('my-word-ipa').value.trim().replace(/^[/\[]|[/\]]$/g, '');
  const cue = byId('my-word-cue').value.trim();
  const speech = byId('my-word-speech').value.trim();
  const note = byId('my-word-note').value.trim();
  if (!/^[a-z][a-z0-9'-]*$/.test(spelling)) {
    setMyWordStatus('单词只能包含英文字母、数字、撇号或连字符。');
    return;
  }
  const phones = Reading.ipaToPhones(ipa);
  if (!phones) {
    setMyWordStatus('IPA 无法解析；请用美式 IPA，例如 ˈɹuːdʒi 或 ˈtɝtəl。');
    return;
  }
  const entry = MyWords.normalize({ spelling, ipa, cue, note, speech, updatedAt: Date.now() });
  if (!entry) {
    setMyWordStatus('词条格式不完整。');
    return;
  }
  myWords = myWords.filter(word => word.spelling !== spelling && word.spelling !== myWordsEditing);
  myWords.push(entry);
  myWords.sort((left, right) => left.spelling.localeCompare(right.spelling));
  myWordsEditing = spelling;
  if (!saveMyWords()) return;
  buildCustomReadings();
  renderMyWords();
  byId('my-word-delete').hidden = false;
  setMyWordStatus(`已保存 ${entry.spelling}；当前短文会立即使用这个词条。`);
  refreshReading();
}

function deleteMyWord() {
  const spelling = (byId('my-word-spelling').value.trim() || myWordsEditing).toLowerCase();
  if (!spelling) {
    setMyWordStatus('请先选择一个词条。');
    return;
  }
  const before = myWords.length;
  myWords = myWords.filter(entry => entry.spelling !== spelling);
  if (myWords.length === before) {
    setMyWordStatus('没有找到这个词条。');
    return;
  }
  myWordsEditing = '';
  saveMyWords();
  buildCustomReadings();
  renderMyWords();
  byId('my-word-delete').hidden = true;
  setMyWordStatus(`已删除 ${spelling}。`);
  refreshReading();
}

function exportMyWords() {
  byId('my-words-json').value = JSON.stringify(MyWords.exportData(myWords), null, 2);
  setMyWordsIoStatus('已生成 JSON；可点「复制」发给别人或保存到笔记。');
  byId('my-words-json').focus();
}

async function copyMyWords() {
  const textarea = byId('my-words-json');
  if (!textarea.value) exportMyWords();
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(textarea.value);
    else {
      textarea.select();
      document.execCommand('copy');
    }
    setMyWordsIoStatus('JSON 已复制到剪贴板。');
  } catch (error) {
    textarea.select();
    setMyWordsIoStatus('浏览器不允许自动复制；已全选，请手动复制。');
  }
}

function importMyWords() {
  try {
    const result = MyWords.parseImport(byId('my-words-json').value);
    const valid = result.words.filter(entry => Reading.ipaToPhones(entry.ipa));
    if (!valid.length) {
      setMyWordsIoStatus('没有可用的词条；请检查 IPA。');
      return;
    }
    const merged = MyWords.merge(myWords, valid);
    myWords = merged.words;
    saveMyWords();
    buildCustomReadings();
    renderMyWords();
    setMyWordsIoStatus(`导入完成：新增 ${merged.added}，更新 ${merged.updated}，保留本地 ${merged.kept}，跳过 ${result.skipped + result.words.length - valid.length}。`);
    refreshReading();
  } catch (error) {
    setMyWordsIoStatus(error.message || '导入失败。');
  }
}

function showStatus(element, message) {
  element.hidden = !message;
  element.textContent = message;
}

function updateHelp() {
  const available = !levels[1].hidden;
  const help = byId('reading-help');
  if (!available) {
    help.textContent = '点词听示范。连读和弱读可听整句对照。';
    return;
  }
  help.textContent = result.dataset.level === 'advanced'
    ? '点词听原音。「·」分拍；音标为美式 IPA，具体音以点读示范为准。'
    : '点词听原音。「·」分拍，粗体标重读；汉字近音只辅助记忆，具体音以点读示范和 IPA 为准。';
}

function setLevel(level) {
  if (playback?.word) stopSpeech();
  result.dataset.level = level;
  levels.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.level === level)));
  if (activeWord) drawWordGuide(activeWord);
  updateHelp();
  if (material) saveCurrentDraft();
}

function getPronunciations() {
  if (!pronunciationPromise) {
    const dictionary = fetch('cmudict.dict').then(response => {
      if (!response.ok) throw new Error('Dictionary unavailable');
      return response.text();
    }).then(Reading.makeDictionary);
    const references = fetch('pronunciation-readings.json')
      .then(response => response.ok ? response.json() : {}).catch(() => ({}));
    const mandarin = fetch('mandarin-syllables.json')
      .then(response => response.ok ? response.json() : {}).catch(() => ({}));
    pronunciationPromise = Promise.all([dictionary, references, mandarin])
      .then(([words, variants, pinyin]) => [words, variants, PhoneticGuide.create(pinyin)])
      .catch(error => {
        pronunciationPromise = undefined;
        throw error;
      });
  }
  return pronunciationPromise;
}

function setMnemonicAvailability(available) {
  const [beginner, intermediate, advanced] = levels;
  beginner.textContent = available ? '初阶' : '原文';
  intermediate.hidden = !available;
  advanced.textContent = available ? '高阶' : '音标';
  if (!available && result.dataset.level === 'intermediate') setLevel('advanced');
  else updateHelp();
}

function renderLines(dictionary, references, guideForWord) {
  lastRender = { dictionary, references, guideForWord };
  activeWord = undefined;
  lines.textContent = '';
  let hasMnemonics = false;
  material.sentences.forEach((sentence, index) => {
    const row = document.createElement('div');
    row.className = 'reading-sentence';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sentence-listen';
    button.setAttribute('aria-label', `朗读第 ${index + 1} 段`);
    button.setAttribute('aria-pressed', 'false');
    button.lang = 'zh-CN';
    const icon = document.createElement('i');
    icon.className = 'play-symbol';
    icon.setAttribute('aria-hidden', 'true');
    button.append(icon);
    button.addEventListener('click', () => readFrom(index, false));

    const words = document.createElement('div');
    words.className = 'reading-words';
    const guide = document.createElement('div');
    const explanation = document.createElement('div');
    guide.className = 'reading-word-guide';
    guide.lang = 'zh-CN';
    guide.hidden = true;
    explanation.setAttribute('role', 'status');
    guide.append(explanation);
    Reading.readingWords(sentence, dictionary, references, pronunciationMnemonics.words, guideForWord, customReadings).forEach(word => {
      const token = document.createElement(word.speech ? 'button' : 'span');
      token.className = 'reading-word';
      if (word.speech) {
        token.type = 'button';
        token.setAttribute('aria-label', word.display);
        token.setAttribute('aria-pressed', 'false');
        const selection = { ...word, button: token, guide, index };
        token.addEventListener('click', () => readFrom(index, false, selection));
      }
      const english = document.createElement('span');
      english.className = 'reading-english';
      english.textContent = word.display;
      const ipa = document.createElement('span');
      ipa.className = 'reading-ipa';
      ipa.textContent = word.ipa ? `/${word.ipa}/` : '';
      ipa.setAttribute('aria-hidden', 'true');
      token.append(english, ipa);
      if (word.mnemonic || word.soundGuide?.length) {
        hasMnemonics = true;
        const mnemonic = document.createElement('span');
        mnemonic.className = 'reading-mnemonic';
        mnemonic.lang = 'zh-CN';
        if (word.mnemonic) mnemonic.textContent = word.mnemonic;
        else word.soundGuide.forEach((part, position) => {
          const beat = document.createElement(part.stressed ? 'strong' : 'span');
          beat.textContent = part.text;
          if (position) mnemonic.append(' · ');
          mnemonic.append(beat);
        });
        token.append(mnemonic);
      }
      words.append(token);
    });
    row.append(button, words, guide);
    lines.append(row);
  });
  setMnemonicAvailability(hasMnemonics);
}

function translationFailed(error) {
  if (translationWorker) {
    translationWorker.terminate();
    translationWorker = undefined;
  }
  const unsupported = /\bWebAssembly\b[^\n]*(?:not supported|unsupported|unavailable)/i.test(error);
  if (unsupported) {
    const runtime = window.ReaderVoice ? 'Android System WebView' : '浏览器';
    translation.textContent = `当前环境不支持本机翻译。请更新 ${runtime} 后重试，朗读仍可使用。`;
  } else {
    translation.textContent = '暂时无法完成本机翻译。请重试，也可以先朗读练习。';
  }
  byId('retry-translation').hidden = unsupported;
}

function translate() {
  byId('retry-translation').hidden = true;
  translation.textContent = '正在准备本机翻译…';
  try {
    if (!translationWorker) {
      translationWorker = new Worker('reader-translate.mjs', { type: 'module' });
      translationWorker.onmessage = ({ data }) => {
        if (data.id !== generation) return;
        if (data.error) {
          console.error('Local translation:', data.error);
          translationFailed(data.error);
        }
        else translation.textContent = data.text;
      };
      translationWorker.onerror = event => {
        console.error('Local translation worker:', event.message);
        if (material && !material.news) translationFailed(event.message);
        else {
          translationWorker.terminate();
          translationWorker = undefined;
        }
      };
    }
    translationWorker.postMessage({ id: generation, sentences: material.sentences });
  } catch (error) {
    console.error('Local translation startup:', error);
    translationFailed(error.message);
  }
}

function setNewsStatus(status) {
  byId('reading-news-status').textContent = status;
}

async function fetchOnlineArticles() {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(onlineNewsUrl, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 600));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error('Online news unavailable');
}

async function showOnlineNews() {
  if (onlineNewsBusy) return;
  onlineNewsBusy = true;
  const button = byId('reading-online-news');
  const offlineButton = byId('reading-use-offline');
  button.disabled = true;
  offlineButton.hidden = true;
  showStatus(byId('reading-feedback'), '正在获取最新新闻…');
  try {
    const data = await fetchOnlineArticles();
    const articles = (data.results || []).filter(article => article.title && article.url && /^https:\/\//.test(article.url));
    if (!articles.length) throw new Error('No articles');
    const article = articles[Math.floor(Math.random() * articles.length)];
    const summary = (article.summary || '').trim();
    const text = (summary.length >= 40 ? summary : `${article.title}. ${summary}`).slice(0, 2400).trim();
    const item = {
      id: `online-${article.id}`,
      title: article.title,
      source: article.news_site || 'News',
      date: (article.published_at || '').slice(0, 10),
      url: article.url,
      text,
    };
    if (currentMode === 'personal') savePersonalDraft();
    currentText = text;
    currentNews = item;
    currentNewsId = item.id;
    currentMode = 'news';
    saveNewsMemory();
    setNewsStatus(`在线新闻 · ${item.date} · ${item.source}`);
    offlineButton.hidden = true;
    showStatus(byId('reading-feedback'), '已获取最新新闻；只请求新闻，不上传短文。');
    await showMaterial(text, item);
  } catch (error) {
    setNewsStatus(`离线新闻包 · 更新于 ${readingNewsUpdated}`);
    offlineButton.hidden = false;
    showStatus(byId('reading-feedback'), '联网失败，仍使用离线新闻包；可点「改用离线新闻」继续练习。');
  } finally {
    onlineNewsBusy = false;
    button.disabled = false;
  }
}

async function showMaterial(text, news) {
  stopSpeech();
  recordingPractice?.suspend();
  const request = ++generation;
  if (translationWorker) translationWorker.postMessage({ id: request });
  showStatus(byId('reading-feedback'), '正在生成发音提示…');
  try {
    const [dictionary, references, guideForWord] = await getPronunciations();
    if (request !== generation) return;
    material = { news, sentences: Reading.splitReading(text) };
    if (material.sentences.length === 0) throw new Error('Reading is empty');
    const heading = byId('result-heading');
    heading.textContent = news ? news.title : '朗读练习';
    heading.lang = news ? 'en-US' : 'zh-CN';
    const source = byId('reading-source');
    source.hidden = !news;
    if (news) {
      source.firstElementChild.href = /^https:\/\//.test(news.url) ? news.url : '#';
      source.firstElementChild.textContent = `根据 ${news.source} · ${news.date} 报道改写`;
      if (window.ReaderVoice) source.firstElementChild.removeAttribute('target');
    }
    renderLines(dictionary, references, guideForWord);
    recordingPractice?.setTargets([
      ...material.sentences.map((text, index) => ({
        id: index, label: '第 ' + (index + 1) + ' 段', text,
      })),
      { id: 'all', label: '全文', text: material.sentences.join(' ') },
    ]);
    showStatus(byId('reading-feedback'), '');
    showStatus(speechStatus, '');
    ttsSettings.hidden = true;
    byId('retry-translation').hidden = true;
    result.hidden = false;
    if (news?.zh) translation.textContent = news.zh;
    else translate();
    heading.focus({ preventScroll: true });
    if (getComputedStyle(document.querySelector('.reader-main')).display === 'grid') {
      result.scrollIntoView({ block: 'start' });
    } else {
      byId('reading-levels').scrollIntoView({ block: 'start' });
    }
    return true;
  } catch (error) {
    if (request !== generation) return false;
    const message = location.protocol === 'file:'
      ? '请从项目的本地预览启动短文跟读，浏览器需要本地地址加载词典。'
      : '暂时无法读取发音词典，请重试。';
    showStatus(byId('reading-feedback'), message);
    return false;
  }
}

function drawPlayback() {
  const all = byId('read-all');
  const allActive = Boolean(playback && playback.all);
  all.classList.toggle('is-playing', allActive);
  all.lastElementChild.textContent = allActive ? '停止朗读' : '听全文';
  Array.from(lines.children).forEach((row, index) => {
    const active = Boolean(playback && !playback.word && playback.index === index);
    row.dataset.active = String(active);
    const button = row.firstElementChild;
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', `${active ? '停止朗读' : '朗读'}第 ${index + 1} 段`);
  });
  playback?.word?.button.setAttribute('aria-pressed', 'true');
}

function stopSpeech() {
  if (playback) {
    playback.word?.button.setAttribute('aria-pressed', 'false');
    playback = undefined;
    if (window.ReaderVoice) window.ReaderVoice.stop();
    else if (window.speechSynthesis) speechSynthesis.cancel();
  }
  retrySpeech = undefined;
  if (ttsOnline) ttsOnline.hidden = true;
  if (ttsOnlineNote) ttsOnlineNote.hidden = true;
  releasePreviewAudio();
  drawPlayback();
}

function releasePreviewAudio() {
  if (previewRequest) {
    previewRequest.abort();
    previewRequest = undefined;
  }
  if (!previewAudio) return;
  previewAudio.pause();
  URL.revokeObjectURL(previewAudio.src);
  previewAudio = undefined;
}

function speechEvent(token, event) {
  if (!playback || String(token) !== playback.token) return;
  if (event === 'done' && playback.all && playback.index < material.sentences.length - 1) {
    playback.index += 1;
    speakCurrent();
    return;
  }
  const retry = event === 'missing'
    ? { index: playback.index, all: playback.all, word: playback.word }
    : undefined;
  stopSpeech();
  if (event === 'missing') {
    retrySpeech = retry;
    showTtsMissing();
  } else if (event === 'error') {
    showStatus(speechStatus, '朗读暂时无法启动，请再试一次。');
  }
}
window.readerSpeechEvent = speechEvent;

function showTtsMissing() {
  ttsSettings.hidden = !window.ReaderVoice;
  ttsOnline.hidden = true;
  ttsOnlineNote.hidden = true;
  if (!window.ReaderVoice) {
    showStatus(speechStatus, '本机没有可用的英文语音。请检查系统文字转语音设置后重试。');
    return;
  }
  let info = {};
  try { info = JSON.parse(window.ReaderVoice.diagnose()); } catch (error) { info = {}; }
  if (info.initialized === false || info.available === false) {
    showStatus(speechStatus, '系统文字转语音引擎没有启动成功。请安装并启用 Google 语音识别和合成（或系统自带 TTS），设为默认引擎后重试。');
    return;
  }
  const network = Number(info.network) || 0;
  const legacy = info.legacy === true;
  if (network > 0 || legacy) {
    ttsOnline.hidden = false;
    ttsOnline.textContent = network > 0 ? '使用在线语音（文字会交给语音服务）' : '尝试系统默认英文语音（可能在线）';
    ttsOnlineNote.hidden = false;
    showStatus(speechStatus, '本机没有可用的离线美式英语音色。可下载 English (United States) 离线语音，或临时使用系统在线语音。');
  } else {
    showStatus(speechStatus, '当前系统语音引擎没有可用的 en-US 音色。请安装并启用 Google 语音识别和合成，并下载 English (United States) 离线语音后重试。');
  }
}

function installedBrowserVoice() {
  // iOS Safari exposes system en-US voices with localService=false on some
  // versions. Android keeps the stricter local-only filter so its reader
  // never silently switches to a network voice.
  const find = () => bestBrowserVoice();
  const voice = find();
  if (voice) return Promise.resolve(voice);
  return new Promise(resolve => {
    const timer = setTimeout(finish, 800);
    speechSynthesis.addEventListener('voiceschanged', finish, { once: true });
    function finish() {
      clearTimeout(timer);
      speechSynthesis.removeEventListener('voiceschanged', finish);
      resolve(find());
    }
  });
}

function bestBrowserVoice() {
  if (!window.speechSynthesis) return undefined;
  return speechSynthesis.getVoices()
    .filter(voice => (voice.localService || isIOSDevice)
      && voice.lang.replace('_', '-').toLowerCase() === 'en-us')
    .sort((first, second) => Number(/natural|enhanced/i.test(second.name)) - Number(/natural|enhanced/i.test(first.name)))[0];
}

function speakUtterance(text, rate, token, voice) {
  utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  if (voice) utterance.voice = voice;
  utterance.rate = rate;
  utterance.onend = () => speechEvent(token, 'done');
  utterance.onerror = () => speechEvent(token, 'error');
  speechSynthesis.speak(utterance);
}

async function speakCurrent() {
  releasePreviewAudio();
  const token = String(++speechToken);
  playback.token = token;
  const text = playback.word?.speech || material.sentences[playback.index];
  const rate = slow ? 0.8 : 1;
  drawPlayback();
  if (playback.all && playback.index > 0) lines.children[playback.index].scrollIntoView({ block: 'nearest' });
  if (window.ReaderVoice) {
    window.ReaderVoice.speak(text, rate, token);
    return;
  }
  // iOS Safari only allows speechSynthesis.speak during the original user
  // gesture. Do not await voice discovery here: on a first tap the voice list
  // may still be loading, and an await would lose the activation. Use the
  // currently known voice (or the system default) synchronously instead.
  if (isIOSDevice && window.speechSynthesis) {
    try {
      speakUtterance(text, rate, token, bestBrowserVoice());
    } catch (error) {
      speechEvent(token, 'error');
    }
    return;
  }
  const voice = window.speechSynthesis ? await installedBrowserVoice() : undefined;
  if (!playback || playback.token !== token) return;
  if (!voice) {
    if (window.__TAURI__?.core?.invoke) await speakTauri(text, rate, token);
    else if (location.hostname === '127.0.0.1') await speakPreview(text, rate, token);
    else speechEvent(token, 'missing');
    return;
  }
  speakUtterance(text, rate, token, voice);
}

async function speakTauri(text, rate, token) {
  try {
    const result = await window.__TAURI__.core.invoke('preview_voice', { text, rate });
    if (!playback || playback.token !== token) return;
    const bytes = result instanceof ArrayBuffer ? result : result instanceof Uint8Array ? result : Uint8Array.from(result);
    previewAudio = new Audio(URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' })));
    previewAudio.onended = () => speechEvent(token, 'done');
    previewAudio.onerror = () => speechEvent(token, 'error');
    await previewAudio.play();
  } catch (error) {
    speechEvent(token, 'missing');
  }
}

async function speakPreview(text, rate, token) {
  const request = new AbortController();
  previewRequest = request;
  try {
    const response = await fetch('/local-voice', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, rate }), signal: request.signal,
    });
    if (!response.ok) {
      speechEvent(token, 'missing');
      return;
    }
    const wave = await response.blob();
    if (!playback || playback.token !== token) return;
    previewAudio = new Audio(URL.createObjectURL(wave));
    previewAudio.onended = () => speechEvent(token, 'done');
    previewAudio.onerror = () => speechEvent(token, 'error');
    await previewAudio.play();
  } catch (error) {
    speechEvent(token, 'error');
  } finally {
    if (previewRequest === request) previewRequest = undefined;
  }
}

function drawWordGuide(word) {
  const details = [];
  if (result.dataset.level !== 'advanced') {
    if (word.mnemonicNote) details.push(word.mnemonicNote);
    word.soundGuide?.forEach((part, position) => {
      details.push(`第 ${position + 1} 拍${part.ipa ? ` /${part.ipa}/` : ''}　汉字近音「${part.text}」`);
      if (part.detail) details.push(`　　${part.detail}`);
    });
    if (!word.mnemonic && word.guideSource === 'generated' && word.soundGuide?.length) {
      details.push(word.approximate
        ? '这是词典外的词，按构词或拼读规则推测；点原词听系统发音对照。'
        : '这是自动生成的中文近音，长词或生僻词可能有偏差；点原词听真实读音对照。');
    }
  }
  if (word.note) details.push(word.note);
  if (word.ambiguousSpeech) details.push('这个词形不止一种读法，点读整词时系统可能按另一种读法发音；这里标注的语境读法可以点本段的朗读按钮对照。');
  if (word.variants?.length) {
    const variants = word.variants.map(variant => `/${variant.ipa}/`);
    details.push(`词典另列　${variants.join('、')}`);
  }
  const explanation = word.guide.firstElementChild;
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'reading-link';
  save.textContent = '保存为我的读法';
  save.addEventListener('click', event => {
    event.stopPropagation();
    openMyWordFromReading(word);
  });
  word.guide.replaceChildren(explanation, save);
  showStatus(explanation, details.length ? [word.display, ...details].join('\n') : '');
  word.guide.hidden = false;
}

function readFrom(index, all, word) {
  if (!material || recordingPractice?.allowReference() === false) return;
  const stop = playback && playback.word === word && playback.all === all && (all || playback.index === index);
  stopSpeech();
  showStatus(speechStatus, '');
  ttsSettings.hidden = true;
  ttsOnline.hidden = true;
  ttsOnlineNote.hidden = true;
  if (activeWord && activeWord.guide !== word?.guide) activeWord.guide.hidden = true;
  activeWord = word;
  if (word) drawWordGuide(word);
  if (stop) return;
  playback = { index, all, word };
  speakCurrent();
}

input.addEventListener('input', () => {
  currentMode = 'personal';
  currentText = input.value;
  currentNews = undefined;
  currentNewsId = undefined;
  updateCount();
  scheduleDraft();
});
input.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    form.requestSubmit();
  }
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!/[A-Za-z]/.test(text)) {
    showStatus(byId('reading-feedback'), '请先粘贴一段英文。');
    input.focus();
    return;
  }
  input.blur();
  currentMode = 'personal';
  currentText = text;
  currentNews = undefined;
  currentNewsId = undefined;
  updateCount();
  savePersonalDraft();
  showMaterial(text.slice(0, 2400));
});
levels.forEach(button => button.addEventListener('click', () => setLevel(button.dataset.level)));
function showOfflineNews() {
  const item = Reading.nextNews(readingNews, lastNewsId);
  if (currentMode === 'personal') savePersonalDraft();
  lastNewsId = item.id;
  currentMode = 'news';
  currentText = item.text;
  currentNews = item;
  currentNewsId = item.id;
  setNewsStatus(`离线新闻包 · 更新于 ${readingNewsUpdated}`);
  byId('reading-use-offline').hidden = true;
  saveNewsMemory();
  showMaterial(item.text, item);
}

byId('reading-news').addEventListener('click', showOfflineNews);
byId('reading-online-news').addEventListener('click', showOnlineNews);
byId('reading-use-offline').addEventListener('click', showOfflineNews);
byId('clear-draft').addEventListener('click', clearDraft);
byId('open-my-words').addEventListener('click', () => openMyWords());
byId('close-my-words').addEventListener('click', () => { byId('my-words-panel').hidden = true; });
byId('my-word-form').addEventListener('submit', saveMyWord);
byId('my-word-delete').addEventListener('click', deleteMyWord);
byId('my-words-export').addEventListener('click', exportMyWords);
byId('my-words-copy').addEventListener('click', copyMyWords);
byId('my-words-import').addEventListener('click', importMyWords);
byId('read-all').addEventListener('click', () => readFrom(0, true));
byId('reading-speed').addEventListener('click', event => {
  slow = !slow;
  event.currentTarget.textContent = slow ? '0.8×' : '1.0×';
  event.currentTarget.setAttribute('aria-pressed', String(slow));
  if (playback) {
    const current = playback;
    stopSpeech();
    playback = current;
    speakCurrent();
  }
});
byId('retry-translation').addEventListener('click', () => { if (material && !material.news) translate(); });
ttsSettings.addEventListener('click', () => { if (window.ReaderVoice) window.ReaderVoice.openSettings(); });
ttsOnline.addEventListener('click', () => {
  if (!window.ReaderVoice || !retrySpeech) return;
  const retry = retrySpeech;
  window.ReaderVoice.setAllowOnline(true);
  retrySpeech = undefined;
  ttsOnline.hidden = true;
  ttsOnlineNote.hidden = true;
  showStatus(speechStatus, '');
  playback = retry;
  speakCurrent();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveCurrentDraft();
    stopSpeech();
  }
});
window.addEventListener('pagehide', () => { saveCurrentDraft(); stopSpeech(); });
window.addEventListener('speak-app-paused', stopSpeech);
// Safari can populate speechSynthesis voices lazily. Ask early so an iOS
// home-screen tap can speak from the same user gesture without waiting for
// voiceschanged.
if (!window.ReaderVoice && window.speechSynthesis) {
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener('voiceschanged', () => speechSynthesis.getVoices());
}
loadMyWords();
setLevel('beginner');
updateCount();
byId('reading-news').title = `离线新闻包，更新于 ${readingNewsUpdated}`;
byId('reading-news-status').textContent = `离线新闻包 · 更新于 ${readingNewsUpdated}`;
restoreDraft();
