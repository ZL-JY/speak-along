const fs = require('node:fs');
const path = require('node:path');
const Reading = require('../android/assets/reading-core.js');
const PhoneticGuide = require('../android/assets/phonetic-guide.js');
const curated = require('../android/assets/pronunciation-mnemonics.js');
const TechLexicon = require('../android/assets/tech-lexicon.js');

const root = path.resolve(__dirname, '..');
const assets = path.join(root, 'android/assets');
const dictionary = Reading.makeDictionary(fs.readFileSync(path.join(assets, 'cmudict.dict'), 'utf8'));
const references = JSON.parse(fs.readFileSync(path.join(assets, 'pronunciation-readings.json'), 'utf8'));
const pinyin = JSON.parse(fs.readFileSync(path.join(assets, 'mandarin-syllables.json'), 'utf8'));
const guide = PhoneticGuide.create(pinyin);
const source = fs.readFileSync(path.join(root, 'data/tech-pronunciations.tsv'), 'utf8').split(/\r?\n/);
const rows = [];
for (const line of source) {
  if (!line.trim() || line.startsWith('#')) continue;
  const columns = line.split('\t');
  if (columns.length < 10) continue;
  const key = columns[0].trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(TechLexicon, key)) continue;
  const [word] = Reading.readingWords(key, dictionary, references, curated.words, guide);
  const hint = word.mnemonic || (word.soundGuide || []).map(beat => beat.text).join(' · ') || '';
  const syllables = word.phones ? Reading.syllables(word.phones) : [];
  const stress = Boolean(word.phones && word.phones.some(phone => phone.endsWith('1')));
  const structural = [!word.ipa && 'no-ipa', !hint && 'no-hint', syllables.length > 1 && !stress && 'no-primary-stress'].filter(Boolean);
  rows.push({
    term: columns[0].trim(), key, ipa: columns[1].trim(), hint,
    category: columns[7].trim(), confidence: columns[8].trim(),
    source: columns[6].trim(), sourceUrl: columns[5].trim(),
    notes: columns[9].trim(), structural,
  });
}
rows.sort((a, b) => {
  const rank = { contested: 0, 'creator-clarified': 1, 'community-consensus': 2 };
  return (rank[a.confidence] ?? 3) - (rank[b.confidence] ?? 3) || a.term.localeCompare(b.term);
});

const csvEscape = value => `"${String(value).replaceAll('"', '""')}"`;
const csv = [
  ['term', 'key', 'ipa', 'chinese_hint', 'category', 'confidence', 'source_label', 'source_url', 'structural_flags', 'notes'].join(','),
  ...rows.map(row => [row.term, row.key, row.ipa, row.hint, row.category, row.confidence, row.source, row.sourceUrl, row.structural.join('|'), row.notes].map(csvEscape).join(',')),
].join('\n') + '\n';
fs.writeFileSync(path.join(root, 'data/tech-review.csv'), `\uFEFF${csv}`, 'utf8');

const counts = rows.reduce((acc, row) => ({ ...acc, [row.confidence]: (acc[row.confidence] || 0) + 1 }), {});
const categories = rows.reduce((acc, row) => ({ ...acc, [row.category]: (acc[row.category] || 0) + 1 }), {});
const flagged = rows.filter(row => row.structural.length);
const contested = rows.filter(row => row.confidence === 'contested');
const lines = [
  '# 开发者/技术词表审校清单',
  '',
  `来源：[anzy-renlab-ai/pronounce](https://github.com/anzy-renlab-ai/pronounce)，MIT 许可，${rows.length} 条进入随包词表。`,
  `置信度：${Object.entries(counts).map(([key, value]) => `${key} ${value}`).join('、')}。`,
  `类别：${Object.entries(categories).map(([key, value]) => `${key} ${value}`).join('、')}。`,
  `结构标记：${flagged.length} 条。`,
  '',
  '## 优先确认：contested 读法',
  '',
  '| 词 | IPA | 中文近音 | 类别 | 来源 |',
  '| --- | --- | --- | --- | --- |',
  ...contested.map(row => `| ${row.term} | ${row.ipa} | ${row.hint || '-'} | ${row.category} | ${row.source || '-'} |`),
  '',
  '## 边界',
  '',
  '- 原词表已标注 confidence；contested 条目表示社区读法不统一，例如 kubectl、SQL、GIF；',
  '- 中文近音由本项目的转写层生成，不是原词表内容；',
  '- 完整表在 `data/tech-review.csv`，含 source_url/notes，可逐条核对；',
  '- 词表是 MIT 许可，不是临床/语言学校订标准。',
  '',
  '## 重新生成',
  '',
  '```powershell',
  'python tools/build-tech-lexicon.py',
  'node tools/review-tech.cjs',
  '```',
];
fs.writeFileSync(path.join(root, 'docs/tech-review.md'), lines.join('\n') + '\n', 'utf8');
console.log(JSON.stringify({ total: rows.length, confidence: counts, categories, flagged: flagged.length }, null, 2));
console.log('wrote docs/tech-review.md and data/tech-review.csv');
