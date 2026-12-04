const fs = require('node:fs');
const path = require('node:path');
const Reading = require('../android/assets/reading-core.js');
const PhoneticGuide = require('../android/assets/phonetic-guide.js');
const curated = require('../android/assets/pronunciation-mnemonics.js');
const MedicalLexicon = require('../android/assets/medical-lexicon.js');
const BioLexicon = require('../android/assets/bio-lexicon.js');

const assets = path.resolve(__dirname, '../android/assets');
const isBio = process.argv.includes('--bio');
const evalPath = path.resolve(__dirname, isBio ? '../data/bio-oov.json' : '../data/oov-eval.json');
const reportPath = path.resolve(__dirname, isBio ? '../docs/bio-oov-eval.md' : '../docs/oov-eval.md');
const Lexicon = isBio ? BioLexicon : MedicalLexicon;
const dictionary = Reading.makeDictionary(fs.readFileSync(path.join(assets, 'cmudict.dict'), 'utf8'));
const references = JSON.parse(fs.readFileSync(path.join(assets, 'pronunciation-readings.json'), 'utf8'));
const pinyin = JSON.parse(fs.readFileSync(path.join(assets, 'mandarin-syllables.json'), 'utf8'));
const guide = PhoneticGuide.create(pinyin);
const entries = JSON.parse(fs.readFileSync(evalPath, 'utf8'));

const isVowel = phone => /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)[012]$/.test(phone);
const base = phone => phone.replace(/[012]$/, '');

function distance(a, b) {
  const rows = a.length + 1;
  const columns = b.length + 1;
  const table = Array.from({ length: rows }, () => Array(columns).fill(0));
  for (let i = 0; i < rows; i += 1) table[i][0] = i;
  for (let j = 0; j < columns; j += 1) table[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < columns; j += 1) {
      table[i][j] = Math.min(
        table[i - 1][j] + 1,
        table[i][j - 1] + 1,
        table[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return table[rows - 1][columns - 1];
}

function stressVowel(phones) {
  let index = 0;
  for (const phone of phones) {
    if (!isVowel(phone)) continue;
    if (phone.endsWith('1')) return index;
    index += 1;
  }
  return -1;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function checkLeakage() {
  const leaked = entries.filter(entry => Object.prototype.hasOwnProperty.call(Lexicon, entry.word || entry.key));
  if (leaked.length) throw new Error(`evaluation words leaked into lexicon: ${leaked.map(entry => entry.word || entry.key).join(', ')}`);
}

function main() {
  checkLeakage();
  const results = entries.map(entry => {
    const [word] = Reading.readingWords(entry.word, dictionary, references, curated.words, guide);
    const got = word.phones || [];
    const reference = entry.phones;
    const gotBase = got.map(base);
    const referenceBase = reference.map(base);
    const errors = distance(gotBase, referenceBase);
    return {
      word: entry.word,
      category: entry.category,
      got,
      reference,
      per: errors / Math.max(1, referenceBase.length),
      exact: gotBase.join(' ') === referenceBase.join(' '),
      stress: stressVowel(got) === stressVowel(reference),
      coverage: Boolean(word.ipa),
      hint: Boolean(word.mnemonic || (word.soundGuide || []).length),
      source: word.approximateSource || (word.mnemonic ? 'curated' : 'dictionary'),
      ipa: word.ipa,
    };
  });
  const summary = {
    entries: results.length,
    coverage: results.filter(item => item.coverage).length,
    exact: results.filter(item => item.exact).length,
    stress: results.filter(item => item.stress).length,
    hints: results.filter(item => item.hint).length,
    meanPer: results.reduce((sum, item) => sum + item.per, 0) / results.length,
    medianPer: median(results.map(item => item.per)),
  };
  const byCategory = {};
  for (const item of results) {
    const group = (byCategory[item.category] ||= { entries: 0, exact: 0, stress: 0, per: 0, hints: 0 });
    group.entries += 1;
    group.exact += Number(item.exact);
    group.stress += Number(item.stress);
    group.per += item.per;
    group.hints += Number(item.hint);
  }
  const worst = [...results].sort((a, b) => b.per - a.per).slice(0, 8);
  const best = [...results].sort((a, b) => a.per - b.per).slice(0, 8);

  console.log(JSON.stringify(summary, null, 2));
  console.log('by category', Object.fromEntries(Object.entries(byCategory).map(([key, value]) => [key, {
    entries: value.entries, exact: value.exact, stress: value.stress, meanPer: value.per / value.entries,
  }])));
  console.log('worst', worst.map(item => `${item.word} ${(item.per * 100).toFixed(0)}%`).join('; '));
  console.log('best', best.map(item => `${item.word} ${(item.per * 100).toFixed(0)}%`).join('; '));

  if (process.argv.includes('--write')) {
    const percent = value => `${(value * 100).toFixed(1)}%`;
    const lines = [
      isBio ? '# 生信词典外词基线评测' : '# 词典外词基线评测',
      '',
      ...(isBio ? [
        '评测集来自项目整理的 `data/bio-terms.json`，按类别分层抽取 40 条，**未加入**随包 `bio-lexicon.js`。',
        '参考 IPA 是项目 AI 辅助整理的生信词表，未经语言学家或领域母语者逐条审校；它用于相对比较，不是标准答案。',
      ] : [
        '评测集来自 [Telnyx medical-pronunciation-dictionary](https://github.com/team-telnyx/medical-pronunciation-dictionary) 的 966 条医学词，',
        '按药物/临床/解剖分层抽取 300 条，**未加入**随包 `medical-lexicon.js`。',
        '参考 IPA 由该数据集提供并转换成 ARPAbet；它是外部 LLM 生成、未经临床审校的资料，不是临床金标准。',
      ]),
      '本报告用于比较同一评测集上的策略变化，不应解读为临床或领域标准准确率。',
      '',
      '## 总体',
      '',
      '| 指标 | 结果 |',
      '| --- | ---: |',
      `| 词条 | ${summary.entries} |`,
      `| 有 IPA | ${summary.coverage} / ${summary.entries} |`,
      `| 有中文近音 | ${summary.hints} / ${summary.entries} |`,
      `| 音素序列完全一致（忽略重音） | ${summary.exact} / ${summary.entries} |`,
      `| 主重音位置一致 | ${summary.stress} / ${summary.entries} |`,
      `| 平均音素错误率（PER） | ${percent(summary.meanPer)} |`,
      `| 中位音素错误率 | ${percent(summary.medianPer)} |`,
      '',
      '## 分类',
      '',
      '| 类别 | 词条 | 完全一致 | 重音一致 | 平均 PER |',
      '| --- | ---: | ---: | ---: | ---: |',
      ...Object.entries(byCategory).map(([key, value]) => `| ${key} | ${value.entries} | ${value.exact} | ${value.stress} | ${percent(value.per / value.entries)} |`),
      '',
      '## 误差最大的词（供下一轮资源/模型决策）',
      '',
      '| 词 | PER | 当前 IPA | 参考 IPA | 来源 |',
      '| --- | ---: | --- | --- | --- |',
      ...worst.map(item => `| ${item.word} | ${percent(item.per)} | /${item.ipa}/ | /${entries.find(entry => entry.word === item.word).ipa}/ | ${item.source} |`),
      '',
      '## 误差最小的词',
      '',
      '| 词 | PER | 当前 IPA | 参考 IPA | 来源 |',
      '| --- | ---: | --- | --- | --- |',
      ...best.map(item => `| ${item.word} | ${percent(item.per)} | /${item.ipa}/ | /${entries.find(entry => entry.word === item.word).ipa}/ | ${item.source} |`),
      '',
      '## 决策口径',
      '',
      ...(isBio ? [
        '- 这 40 条是生信 hold-out，不会因为加入 45 条生信补充词表而变准；它们用于判断剩余 fallback 的水平。',
        '- 如果平均 PER 仍高，优先加发音类比或小型 G2P；如果主要错在重音，先补词表/重音规则。',
        '- 45 条生信补表是项目 AI 辅助整理，尚未经过领域母语者逐条审校。',
      ] : [
        '- 这 300 条是 hold-out，不会因为加入 328 条补充词表而变准；它们用于判断剩余 fallback 的水平。',
        '- 如果平均 PER 仍高，优先加发音类比或小型 G2P；如果主要错在重音，先补词表/重音规则。',
        '- 外部词表的 328 条已进入 `medical-lexicon.js`，但它们本身也不是临床审校数据。',
      ]),
      '',
    ];
    fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');
    console.log('wrote', reportPath);
  }
}

main();
