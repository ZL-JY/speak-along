'use strict';

// Shared audit for the Chinese near-sound layer. It verifies two things the
// old "117k words have a hint" count could not:
//   1. every phone of every dictionary entry is represented by a beat part;
//   2. reviewed cues still match the pronunciation the app displays.
// It also separates reviewed cues from generated ones, because the reviewed
// layer is hand-checked and the generated layer is only a readable fallback.

const { readFileSync } = require('node:fs');
const path = require('node:path');
const Reading = require('../android/assets/reading-core.js');
const PhoneticGuide = require('../android/assets/phonetic-guide.js');
const MedicalLexicon = require('../android/assets/medical-lexicon.js');
const BioLexicon = require('../android/assets/bio-lexicon.js');
const DomainLexicon = require('../android/assets/domain-lexicon.js');
const TechLexicon = require('../android/assets/tech-lexicon.js');
const OpenEPDGeneral = require('../android/assets/openepd-general.js');
const mnemonics = require('../android/assets/pronunciation-mnemonics.js');

const assets = path.join(__dirname, '../android/assets');

function loadAssets() {
  const dictionary = Reading.makeDictionary(readFileSync(path.join(assets, 'cmudict.dict'), 'utf8'));
  const references = JSON.parse(readFileSync(path.join(assets, 'pronunciation-readings.json'), 'utf8'));
  const pinyin = JSON.parse(readFileSync(path.join(assets, 'mandarin-syllables.json'), 'utf8'));
  return { dictionary, references, pinyin };
}

function firstReading(word, dictionary, references) {
  if (Object.prototype.hasOwnProperty.call(references, word)) return references[word][0].split(' ');
  return dictionary.get(word);
}

function allReadings(word, dictionary, references) {
  if (Object.prototype.hasOwnProperty.call(references, word)) return references[word].map(reading => reading.split(' '));
  const readings = [];
  const primary = dictionary.get(word);
  if (primary) readings.push(primary);
  for (let n = 2; dictionary.has(`${word}(${n})`); n += 1) readings.push(dictionary.get(`${word}(${n})`));
  return readings;
}

function audit(dictionary, references, pinyin) {
  const guide = PhoneticGuide.create(pinyin);
  const counts = { entries: 0, noVowel: 0, reviewed: 0, generated: 0, none: 0 };
  const kinds = {};
  const violations = [];
  const curated = { entries: 0, extraForms: 0, staleKeys: [] };

  for (const [word, phones] of dictionary) {
    if (!/^[a-z]+$/.test(word)) continue;
    counts.entries += 1;
    const reading = firstReading(word, dictionary, references);
    const groups = Reading.syllables(reading);
    const beats = guide(groups, word);
    const ipa = Reading.toIpa(reading);
    const reviewed = Boolean(mnemonics.words[word]?.[ipa]);
    if (reviewed) counts.reviewed += 1;
    if (!reading.some(phone => /[012]$/.test(phone))) {
      counts.noVowel += 1;
      continue;
    }
    if (!beats.length) {
      violations.push(`${word}: no beats for ${reading.join(' ')}`);
      counts.none += 1;
      continue;
    }
    if (!reviewed) counts.generated += 1;
    const covered = beats.flatMap(beat => (beat.parts || []).flatMap(part => part.phones));
    if (covered.length !== reading.length || covered.some((phone, index) => phone !== reading[index])) {
      violations.push(`${word}: parts ${covered.join(' ')} != phones ${reading.join(' ')}`);
      continue;
    }
    let beatIndex = 0;
    for (const beat of beats) {
      kinds[beat.kind] = (kinds[beat.kind] || 0) + 1;
      const partPhones = (beat.parts || []).flatMap(part => part.phones);
      const group = groups[beatIndex];
      if (!group || partPhones.join(' ') !== group.join(' ')) {
        violations.push(`${word}: beat ${beatIndex + 1} parts ${partPhones.join(' ')} != ${group ? group.join(' ') : 'missing'}`);
      }
      beatIndex += 1;
    }
    if (beatIndex !== groups.length) violations.push(`${word}: ${groups.length} syllables but ${beats.length} beats`);
  }

  for (const [word, forms] of Object.entries(mnemonics.words)) {
    curated.entries += 1;
    if (!/^[a-z]+$/.test(word) || !dictionary.has(word)) curated.extraForms += 1;
    const readings = allReadings(word, dictionary, references);
    const ipas = new Set(readings.map(reading => Reading.toIpa(reading)));
    // Dictionary-external words can still have a fallback IPA; a curated cue is
    // valid when it matches either the dictionary reading or the fallback.
    const fallback = Reading.readingWords(word, dictionary, references, mnemonics)[0];
    if (fallback.ipa) ipas.add(fallback.ipa);
    for (const ipa of Object.keys(forms)) {
      if (!ipas.has(ipa)) curated.staleKeys.push(`${word} ${ipa}`);
    }
  }
  return { counts, kinds, violations, curated };
}

function report(result) {
  const { counts, kinds, violations, curated } = result;
  const lines = [
    '# 中文近音提示覆盖审计',
    '',
    '本报告由 `node tools/pronunciation-audit.cjs` 生成。它统计结构覆盖和资源量，不代表人工听辨准确率。',
    '',
    '| 类别 | 词条数 | 含义 |',
    '| --- | ---: | --- |',
    `| 词典基础词条 | ${counts.entries} | 仅英文字母、不带 (2) 等读法标记 |`,
    `| 无元音音素 | ${counts.noVowel} | 无法切拍，保留原词点读 |`,
    `| 人工审校中文近音 | ${counts.reviewed} | pronunciation-mnemonics.js 中有对应读法 |`,
    `| 自动生成中文近音 | ${counts.generated} | 417 音节表 + 英中音节转写 |`,
    `| 生成失败 | ${counts.none} | 应当为 0 |`,
    `| 外部医学词表（非基础词） | ${Object.keys(MedicalLexicon).length} | Telnyx CC BY 4.0，未临床审校 |`,
    `| 生信补充词表（非基础词） | ${Object.keys(BioLexicon).length} | 项目整理，AI 辅助，未逐条审校 |`,
    `| 多邻域补充词表（非基础词） | ${Object.keys(DomainLexicon).length} | 项目整理，AI 辅助，未逐条审校 |`,
    `| 技术/开发者补充词表（非基础词） | ${Object.keys(TechLexicon).length} | say-it，MIT，部分读法有争议 |`,
    `| OpenEPD 通用试点（非基础词） | ${Object.keys(OpenEPDGeneral).length} | CC-BY-SA 4.0，频率过滤，未逐条审校 |`,
    '',
    `逐拍类型：${Object.entries(kinds).map(([kind, count]) => `${kind} ${count}`).join('、')}`,
    '',
    `结构违例：${violations.length}`,
    `手写条目：${curated.entries}（其中 ${curated.extraForms} 条为缩写、带标点或词典外形式，不计入基础词条），失效读法键：${curated.staleKeys.length}`,
    '',
    '自动近音可以保证每个音都有对应汉字，但长词、辅音连缀和中文没有的音（如 /θ/、/ð/、/v/、韵尾 /k t p/）只能近似；`ship / sheep`、`full / fool`、`sleep / slip` 这类对立无法靠汉字区分，必须用 IPA 和示范。',
    '',
  ];
  if (violations.length) lines.push('## 结构违例', '', ...violations.slice(0, 50).map(item => `- ${item}`), '');
  if (curated.staleKeys.length) lines.push('## 失效的手写读法键', '', ...curated.staleKeys.map(item => `- ${item}`), '');
  return lines.join('\n');
}

if (require.main === module) {
  const { dictionary, references, pinyin } = loadAssets();
  const result = audit(dictionary, references, pinyin);
  if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
  else {
    const text = report(result);
    if (process.argv.includes('--write')) {
      const destination = path.join(__dirname, '../docs/pronunciation-coverage.md');
      require('node:fs').writeFileSync(destination, text + '\n', 'utf8');
      console.log(`Wrote ${destination}`);
    } else console.log(text);
  }
}

module.exports = { loadAssets, audit, report };
