const fs = require('node:fs');
const path = require('node:path');
const Reading = require('../android/assets/reading-core.js');
const PhoneticGuide = require('../android/assets/phonetic-guide.js');
const curated = require('../android/assets/pronunciation-mnemonics.js');

const root = path.resolve(__dirname, '..');
const assets = path.join(root, 'android/assets');
const pilot = JSON.parse(fs.readFileSync(path.join(root, 'data/openepd-pilot.json'), 'utf8'));
const dictionary = Reading.makeDictionary(fs.readFileSync(path.join(assets, 'cmudict.dict'), 'utf8'));
const references = JSON.parse(fs.readFileSync(path.join(assets, 'pronunciation-readings.json'), 'utf8'));
const pinyin = JSON.parse(fs.readFileSync(path.join(assets, 'mandarin-syllables.json'), 'utf8'));
const guide = PhoneticGuide.create(pinyin);
const rows = [];
for (const entry of pilot.entries) {
  const [word] = Reading.readingWords(entry.word, dictionary, references, curated.words, guide);
  const hint = word.mnemonic || (word.soundGuide || []).map(beat => beat.text).join(' · ') || '';
  const syllables = word.phones ? Reading.syllables(word.phones) : [];
  const stress = Boolean(word.phones && word.phones.some(phone => phone.endsWith('1')));
  const structural = [!word.ipa && 'no-ipa', !hint && 'no-hint', syllables.length > 1 && !stress && 'no-primary-stress'].filter(Boolean);
  rows.push({ ...entry, hint, structural, sourceUsed: word.approximateSource || 'unknown' });
}
const sourceCounts = rows.reduce((acc, row) => ({ ...acc, [row.source]: (acc[row.source] || 0) + 1 }), {});
const flagged = rows.filter(row => row.structural.length);
const csvEscape = value => `"${String(value).replaceAll('"', '""')}"`;
const csv = [
  ['word', 'ipa', 'chinese_hint', 'rarity', 'source', 'source_used', 'structural_flags'].join(','),
  ...rows.map(row => [row.word, row.ipa, row.hint, row.rarity, row.source, row.sourceUsed, row.structural.join('|')].map(csvEscape).join(',')),
].join('\n') + '\n';
fs.writeFileSync(path.join(root, 'data/openepd-pilot.csv'), `\uFEFF${csv}`, 'utf8');
const jsSize = fs.statSync(path.join(assets, 'openepd-general.js')).size;
const lines = [
  '# OpenEPD 频率过滤试点',
  '',
  `从 OpenEPD 281,502 条中，按 rarity ≤ 60,000、长度 ≥ 3、排除已有词典/补表和明显缩写/冒犯词后，选中 **${rows.length} 条**。`,
  `来源：${Object.entries(sourceCounts).map(([key, value]) => `${key} ${value}`).join('、')}。rarity 范围 ${pilot.entries[0].rarity}–${pilot.entries[pilot.entries.length - 1].rarity}。`,
  '',
  '## 文件体积',
  '',
  `- \`openepd-general.js\`：${(jsSize / 1024).toFixed(1)} KB；`,
  '- 进入 APK 后压缩体积见 1.19 构建结果；',
  '- 原始 `openepd.json` 29 MB，不随包。',
  '',
  '## 抽样',
  '',
  '| 词 | IPA | 中文近音 | rarity | 来源 |',
  '| --- | --- | --- | ---: | --- |',
  ...rows.slice(0, 30).map(row => `| ${row.word} | /${row.ipa}/ | ${row.hint} | ${row.rarity} | ${row.source} |`),
  '',
  '## 结构检查',
  '',
  `- 有 IPA/中文近音：${rows.length - flagged.filter(row => row.structural.includes('no-ipa') || row.structural.includes('no-hint')).length} / ${rows.length}；`,
  `- 多音节无主重音：${flagged.filter(row => row.structural.includes('no-primary-stress')).length}；`,
  `- 其他结构标记：${flagged.length} 条，明细在 CSV。`,
  '',
  '## 这轮检验的结论',
  '',
  '- 频率过滤后只有 3,845 条进入 APK，未出现 28 万条全量带来的体积问题；',
  '- 内容以英式拼写、专名/地名、体育/新闻词为主，例如 organised、offence、midfielder、Brexit、Swansea；',
  '- 它不是医学/生信领域词表，不能替代现有 1,719 条领域补表；',
  '- 词表带 CC-BY-SA 4.0（OpenEPD 编译层），已隔离为单独文件和 NOTICE；',
  '- 抽样里仍有缩写/专名边界情况，仍按“词典外/近似”处理。',
  '',
  '## 边界',
  '',
  '- 只选 Misaki/CMU 来源的 IPA，排除 WikiPron-only，避免把最不可靠的抓取层带进来；',
  '- 没有人工逐条审校 3,845 条；CSV 可用于抽查；',
  '- 英式拼写仍用美音 IPA/TTS，不是英式发音层；',
  '- 如果觉得专名/英式拼写价值不高，可以删掉 `openepd-general.js` 并回退 1.18。',
];
fs.writeFileSync(path.join(root, 'docs/openepd-pilot.md'), lines.join('\n') + '\n', 'utf8');
console.log(JSON.stringify({ total: rows.length, sourceCounts, flagged: flagged.length, jsSize }, null, 2));
console.log('wrote docs/openepd-pilot.md and data/openepd-pilot.csv');
