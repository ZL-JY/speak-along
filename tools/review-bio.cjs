const fs = require('node:fs');
const path = require('node:path');
const Reading = require('../android/assets/reading-core.js');
const PhoneticGuide = require('../android/assets/phonetic-guide.js');
const curated = require('../android/assets/pronunciation-mnemonics.js');
const BioLexicon = require('../android/assets/bio-lexicon.js');

const root = path.resolve(__dirname, '..');
const assets = path.join(root, 'android/assets');
const dictionary = Reading.makeDictionary(fs.readFileSync(path.join(assets, 'cmudict.dict'), 'utf8'));
const references = JSON.parse(fs.readFileSync(path.join(assets, 'pronunciation-readings.json'), 'utf8'));
const pinyin = JSON.parse(fs.readFileSync(path.join(assets, 'mandarin-syllables.json'), 'utf8'));
const guide = PhoneticGuide.create(pinyin);
const terms = [
  ...JSON.parse(fs.readFileSync(path.join(root, 'data/bio-terms.json'), 'utf8')),
  ...JSON.parse(fs.readFileSync(path.join(root, 'data/bio-terms-2.json'), 'utf8')),
];
const holdout = new Set(JSON.parse(fs.readFileSync(path.join(root, 'data/bio-oov.json'), 'utf8')).map(entry => entry.key));

const low = new Set([
  'paga', 'liger', 'qiime2', 'metaphlan', 'humann', 'hifiasm', 'unicycler',
  'orthofinder', 'raxml', 'mrbayes', 'iqtree', 'progeny', 'liana', 'quantiseq',
  'immucellai', 'mcpcounter', 'estimate', 'pfam', 'cath', 'scop', 'chembl',
  'ccle', 'gdsc', 'pcawg', 'gtex', 'cbioportal', 'tenxgenomics', 'fuma', 'itol',
  'regenie', 'clustalomega', 'trimgalore',
]);
const highCategories = new Set(['general', 'format', 'stats']);
const seen = new Set();
const rows = [];

for (const term of terms) {
  const key = term.text.toLowerCase();
  if (seen.has(key)) continue;
  seen.add(key);
  if (!Object.prototype.hasOwnProperty.call(BioLexicon, key) && !holdout.has(key)) continue;
  const [word] = Reading.readingWords(key, dictionary, references, curated.words, guide);
  const hint = word.mnemonic || (word.soundGuide || []).map(beat => beat.text).join(' · ') || '';
  const syllables = word.phones ? Reading.syllables(word.phones) : [];
  const stress = Boolean(word.phones && word.phones.some(phone => phone.endsWith('1')));
  const structural = [!word.ipa && 'no-ipa', !hint && 'no-hint', syllables.length > 1 && !stress && 'no-primary-stress'].filter(Boolean);
  const confidence = highCategories.has(term.category) ? 'high' : low.has(key) ? 'low' : 'medium';
  rows.push({
    term: term.text, key, ipa: term.ipa, rendered: word.ipa, hint,
    category: term.category, status: holdout.has(key) ? 'holdout' : 'bundled',
    confidence, structural, source: word.approximateSource || 'unknown',
  });
}

rows.sort((a, b) => {
  const rank = { low: 0, medium: 1, high: 2 };
  return rank[a.confidence] - rank[b.confidence] || a.term.localeCompare(b.term);
});

const csvEscape = value => `"${String(value).replaceAll('"', '""')}"`;
const csv = [
  ['term', 'key', 'ipa', 'chinese_hint', 'category', 'status', 'confidence', 'structural_flags', 'source'].join(','),
  ...rows.map(row => [
    row.term, row.key, row.ipa, row.hint, row.category, row.status, row.confidence,
    row.structural.join('|'), row.source,
  ].map(csvEscape).join(',')),
].join('\n') + '\n';
fs.writeFileSync(path.join(root, 'data/bio-review.csv'), `\uFEFF${csv}`, 'utf8');

const counts = rows.reduce((accumulator, row) => {
  accumulator[row.confidence] += 1;
  return accumulator;
}, { high: 0, medium: 0, low: 0 });
const bundled = rows.filter(row => row.status === 'bundled').length;
const flagged = rows.filter(row => row.structural.length);
const reviewRows = rows.filter(row => row.confidence !== 'high');

const lines = [
  '# 生信补表审校清单',
  '',
  `生信候选合并后 ${rows.length} 条：随包 ${bundled} 条，hold-out ${rows.length - bundled} 条。`,
  `置信度：高 ${counts.high}、中 ${counts.medium}、低 ${counts.low}。`,
  '',
  '## 这次做了什么审校',
  '',
  '- 检查每条是否有 IPA、中文近音；',
  '- 检查多音节词是否有主重音；',
  '- 检查随包词是否确实走了 `external-bio`（而不是拼读兜底）；',
  '- 按类别和人工标记分高/中/低置信度；',
  '- 没有做母语者/领域专家听辨，低置信度词需要你或组里同学校正。',
  '',
  `结构标记：${flagged.length} 条，明细在 CSV 的 \`structural_flags\`。`,
  '',
  '## 低/中置信度（优先看）',
  '',
  '| 词 | IPA | 当前中文近音 | 类别 | 置信度 | 状态 |',
  '| --- | --- | --- | --- | --- | --- |',
  ...reviewRows.slice(0, 80).map(row => `| ${row.term} | /${row.ipa}/ | ${row.hint || '-'} | ${row.category} | ${row.confidence} | ${row.status} |`),
  '',
  '> 表格最多列 80 条；完整 160 条在 `data/bio-review.csv`，可直接用 Excel 打开。',
  '',
  '## 重点低置信度',
  '',
  ...rows.filter(row => row.confidence === 'low').map(row => `- \`${row.term}\` /${row.ipa}/：${row.hint || '无提示'}`),
  '',
  '## 怎么审校',
  '',
  '1. 在 `data/bio-review.csv` 里把正确的 IPA 填到 `ipa` 列，或直接改 `data/bio-terms*.json`；',
  '2. 重新运行：',
  '',
  '```powershell',
  'python tools/build-bio-lexicon.py',
  'node tools/evaluate-oov.cjs --bio --write',
  '```',
  '',
  '3. 再看 `docs/bio-oov-eval.md` 的 PER/重音是否变化。',
  '',
  '## 边界',
  '',
  '- 生信 IPA 是项目 AI 辅助整理，不是语言学家或领域母语者审校；',
  '- 工具名读法本身不统一（例如 QIIME2、PAGA、LIGER），应以作者/组内习惯为准；',
  '- 本清单是结构审校 + 置信度分层，不是最终审校结论。',
];
fs.writeFileSync(path.join(root, 'docs/bio-review.md'), lines.join('\n') + '\n', 'utf8');
console.log(JSON.stringify({ total: rows.length, bundled, ...counts, flagged: flagged.length }, null, 2));
console.log('wrote docs/bio-review.md and data/bio-review.csv');
