'use strict';

// Local "my words" entries. They override the dictionary, reviewed cues and
// external supplements for one spelling. This is deliberately a tiny data
// layer: validation, merge and import/export; storage/UI live in reader.js.
const MyWords = (() => {
  const VERSION = 1;
  const MAX_WORDS = 5000;

  const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';

  function normalize(entry, fallbackTime = Date.now()) {
    if (!entry || typeof entry !== 'object') return null;
    const spelling = text(entry.spelling, 40).toLowerCase();
    if (!/^[a-z][a-z0-9'-]*$/.test(spelling)) return null;
    const ipa = text(entry.ipa, 80).replace(/^[/\[]|[/\]]$/g, '');
    if (!ipa) return null;
    const updatedAt = Number.isFinite(entry.updatedAt) && entry.updatedAt > 0 ? entry.updatedAt : fallbackTime;
    return {
      spelling,
      ipa,
      cue: text(entry.cue, 80),
      note: text(entry.note, 300),
      speech: text(entry.speech, 80),
      updatedAt,
    };
  }

  function normalizeList(entries) {
    if (!Array.isArray(entries)) return [];
    const bySpelling = new Map();
    for (const entry of entries) {
      const normalized = normalize(entry);
      if (!normalized) continue;
      const previous = bySpelling.get(normalized.spelling);
      if (!previous || normalized.updatedAt >= previous.updatedAt) bySpelling.set(normalized.spelling, normalized);
    }
    return Array.from(bySpelling.values())
      .sort((left, right) => left.spelling.localeCompare(right.spelling))
      .slice(0, MAX_WORDS);
  }

  function parseImport(source) {
    let data;
    try {
      data = typeof source === 'string' ? JSON.parse(source) : source;
    } catch (error) {
      throw new Error('这不是有效的 JSON 文件。');
    }
    const raw = Array.isArray(data) ? data : data?.words;
    if (!Array.isArray(raw)) throw new Error('文件里没有 words 数组。');
    const words = normalizeList(raw);
    if (!words.length) throw new Error('没有找到可导入的词条；请检查 spelling 和 ipa。');
    return { words, skipped: raw.length - words.length };
  }

  function merge(local, incoming) {
    const bySpelling = new Map(normalizeList(local).map(entry => [entry.spelling, entry]));
    let added = 0;
    let updated = 0;
    let kept = bySpelling.size;
    for (const entry of normalizeList(incoming)) {
      const previous = bySpelling.get(entry.spelling);
      if (!previous || entry.updatedAt > previous.updatedAt) {
        bySpelling.set(entry.spelling, entry);
        if (previous) {
          updated += 1;
          kept -= 1;
        } else {
          added += 1;
        }
      }
    }
    return {
      words: Array.from(bySpelling.values()).sort((left, right) => left.spelling.localeCompare(right.spelling)),
      added,
      updated,
      kept,
    };
  }

  function exportData(words) {
    return {
      version: VERSION,
      exportedAt: new Date().toISOString(),
      words: normalizeList(words),
    };
  }

  return { VERSION, MAX_WORDS, normalize, normalizeList, parseImport, merge, exportData };
})();

if (typeof module !== 'undefined') module.exports = MyWords;
