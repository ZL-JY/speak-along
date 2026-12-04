const fs = require('node:fs');
const path = require('node:path');
const Reading = require('../android/assets/reading-core.js');
const PhoneticGuide = require('../android/assets/phonetic-guide.js');
const curated = require('../android/assets/pronunciation-mnemonics.js');
const DomainLexicon = require('../android/assets/domain-lexicon.js');

const root = path.resolve(__dirname, '..');
const assets = path.join(root, 'android/assets');
const dictionary = Reading.makeDictionary(fs.readFileSync(path.join(assets, 'cmudict.dict'), 'utf8'));
const references = JSON.parse(fs.readFileSync(path.join(assets, 'pronunciation-readings.json'), 'utf8'));
const pinyin = JSON.parse(fs.readFileSync(path.join(assets, 'mandarin-syllables.json'), 'utf8'));
const guide = PhoneticGuide.create(pinyin);
const terms = JSON.parse(fs.readFileSync(path.join(root, 'data/domain-terms.json'), 'utf8'));

const low = new Set([
  'xgboost', 'lightgbm', 'catboost', 'scikit', 'sklearn', 'tensorflow', 'pytorch',
  'keras', 'numpy', 'pandas', 'cas9', 'crispr', 'cryoem', 'elisa',
  'chemoinformatics', 'cheminformatics', 'pharmacoinformatics', 'immunoinformatics',
  'crossvalidation', 'backpropagation', 'heteroscedasticity', 'homoscedasticity',
]);
const highCategories = new Set(['informatics', 'omics', 'ization', 'ability']);
const rows = [];
for (const term of terms) {
  const key = term.text.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(DomainLexicon, key)) continue;
  const [word] = Reading.readingWords(key, dictionary, references, curated.words, guide);
  const hint = word.mnemonic || (word.soundGuide || []).map(beat => beat.text).join(' · ') || '';
  const syllables = word.phones ? Reading.syllables(word.phones) : [];
  const stress = Boolean(word.phones && word.phones.some(phone => phone.endsWith('1')));
  const structural = [!word.ipa && 'no-ipa', !hint && 'no-hint', syllables.length > 1 && !stress && 'no-primary-stress'].filter(Boolean);
  const confidence = low.has(key) ? 'low' : highCategories.has(term.category) ? 'high' : 'medium';
  rows.push({
    term: term.text, key, ipa: term.ipa, hint, category: term.category,
    confidence, structural, source: word.approximateSource || 'unknown',
  });
}
rows.sort((a, b) => ({ low: 0, medium: 1, high: 2 }[a.confidence] - { low: 0, medium: 1, high: 2 }[b.confidence]) || a.term.localeCompare(b.term));

const csvEscape = value => `"${String(value).replaceAll('"', '""')}"`;
const csv = [
  ['term', 'key', 'ipa', 'chinese_hint', 'category', 'confidence', 'structural_flags', 'source'].join(','),
  ...rows.map(row => [row.term, row.key, row.ipa, row.hint, row.category, row.confidence, row.structural.join('|'), row.source].map(csvEscape).join(',')),
].join('\n') + '\n';
fs.writeFileSync(path.join(root, 'data/domain-review.csv'), `\uFEFF${csv}`, 'utf8');

const counts = rows.reduce((acc, row) => ({ ...acc, [row.confidence]: acc[row.confidence] + 1 }), { high: 0, medium: 0, low: 0 });
const flagged = rows.filter(row => row.structural.length);
const lines = [
  '# 多邻域补词审校清单',
  '',
  `本轮 ${rows.length} 条，全部随包；领域：informatics/omics、-ology、-ization、-ability、measurement、stats/ML、chemistry、wet lab、clinical。`,
  `置信度：高 ${counts.high}、中 ${counts.medium}、低 ${counts.low}。结构标记：${flagged.length}。`,
  '',
  '## 检查项',
  '',
  '- 每条是否有 IPA、中文近音、多音节主重音；',
  '- 是否走了 `external-domain`，而不是拼读兜底；',
  '- 按构词规律和工具名稳定性分高/中/低置信度；',
  '- 没有做母语者/领域专家听辨。',
  '',
  '## 需要优先确认',
  '',
  '| 词 | IPA | 中文近音 | 类别 | 置信度 |',
  '| --- | --- | --- | --- | --- |',
  ...rows.filter(row => row.confidence !== 'high').map(row => `| ${row.term} | /${row.ipa}/ | ${row.hint || '-'} | ${row.category} | ${row.confidence} |`),
  '',
  '## 边界',
  '',
  '- 这些 IPA 是项目 AI 辅助整理，不是语言学家审校；',
  '- 工具名以官方/组内读法为准；',
  '- 完整表在 `data/domain-review.csv`，可直接修改后重跑 `tools/build-domain-lexicon.py`。',
];
fs.writeFileSync(path.join(root, 'docs/domain-review.md'), lines.join('\n') + '\n', 'utf8');
console.log(JSON.stringify({ total: rows.length, ...counts, flagged: flagged.length }, null, 2));
console.log('wrote docs/domain-review.md and data/domain-review.csv');
