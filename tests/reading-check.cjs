const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { makeDictionary, splitReading, readingWords, nextNews, syllables, ipaToPhones } = require('../android/assets/reading-core.js');
const MyWords = require('../android/assets/my-words.js');
const { audit, loadAssets } = require('../tools/pronunciation-audit.cjs');

const dictionary = makeDictionary(`hello HH AH0 L OW1
world W ER1 L D
library L AY1 B R EH0 R IY2
opens OW1 P AH0 N Z
public P AH1 B L IH0 K
night N AY1 T
knight N AY1 T
strengths S T R EH1 NG K TH S
school S K UW1 L
at AE1 T
nine N AY1 N
i AY1
will W IH1 L
read R EH1 D
read(2) R IY1 D
it IH1 T
yesterday Y EH1 S T ER0 D EY2
twenty T W EH1 N T IY0
five F AY1 V
mr M IH1 S T ER0
jones JH OW1 N Z
arrived ER0 AY1 V D`);

test('prepares American IPA and punctuation, and falls back for unknown words', () => {
  const [hello, world] = readingWords('“Hello, world!”', dictionary);
  assert.equal(hello.display, '“Hello,');
  assert.equal(hello.ipa, 'həˈloʊ');
  assert.equal(hello.mnemonic, '');
  assert.equal(Object.prototype.hasOwnProperty.call(hello, 'hint'), false);
  assert.equal(world.display, 'world!”');
  assert.equal(world.ipa, 'wɝld');
  const unknown = readingWords('MoonBaseX', dictionary)[0];
  assert.ok(unknown.ipa, 'unknown alphabetic words should get fallback IPA');
  assert.equal(unknown.approximate, true);
  assert.equal(unknown.mnemonic, '');
});

test('splits syllables at legal onsets and closes checked vowels', () => {
  const split = phones => syllables(phones.split(' ')).map(group => group.join(' '));
  assert.deepEqual(split('CH EH1 K IH0 NG'), ['CH EH1 K', 'IH0 NG']);
  assert.deepEqual(split('L AY1 B R EH0 R IY2'), ['L AY1', 'B R EH0', 'R IY2']);
  assert.deepEqual(split('K AH1 N T R IY0'), ['K AH1 N', 'T R IY0']);
  assert.deepEqual(split('P AH1 B L IH0 K'), ['P AH1 B', 'L IH0 K']);
  assert.deepEqual(split('V IH1 Z IH0 T ER0 Z'), ['V IH1 Z', 'IH0', 'T ER0 Z']);
  assert.deepEqual(split('EH1 K S T R AH0'), ['EH1 K', 'S T R AH0']);
  assert.deepEqual(split('M IH1 S T ER0'), ['M IH1 S', 'T ER0']);
  assert.deepEqual(split('S T R EH1 NG K TH S'), ['S T R EH1 NG K TH S']);
});

test('uses a curated cue only for the exact spelling and selected pronunciation', () => {
  const read = { 'ɹid': { cue: '  同 reed  ', note: '保持清楚的衣音，再收 d。' } };
  const mnemonics = { read, knight: { 'naɪt': { cue: '同 night' } } };
  const present = readingWords('I will READ it.', dictionary, {}, mnemonics)[2];
  assert.equal(present.mnemonic, '同 reed');
  assert.match(present.mnemonicNote, /收 d/);
  assert.equal(readingWords('I read it yesterday.', dictionary, {}, mnemonics)[1].mnemonic, '');
  assert.deepEqual(readingWords('night knight', dictionary, {}, mnemonics).map(word => word.mnemonic), ['', '同 night']);
});

const assets = path.join(__dirname, '../android/assets');
const corpus = makeDictionary(readFileSync(path.join(assets, 'cmudict.dict'), 'utf8'));
const reviewed = JSON.parse(readFileSync(path.join(assets, 'pronunciation-readings.json'), 'utf8'));
const curated = require('../android/assets/pronunciation-mnemonics.js');
const { create } = require('../android/assets/phonetic-guide.js');
const guide = create(require('../android/assets/mandarin-syllables.json'));

test('uses the Chinese near-sound layer beyond the manually curated words', () => {
  const [low, visitors, unknown, miss] = readingWords('low Visitors MoonBaseX misses', corpus, reviewed, {}, guide);
  assert.equal(low.soundGuide[0].text, '罗');
  assert.equal(visitors.soundGuide.length, 3);
  assert.deepEqual(visitors.soundGuide.map(beat => beat.text), ['维兹', '伊', '特兹']);
  assert.equal(unknown.approximate, true);
  assert.ok(unknown.soundGuide.length > 0);
  assert.ok(miss.soundGuide.length > 0);
  assert.equal(readingWords('library', corpus, reviewed, curated.words, guide)[0].mnemonic, '莱 · 布雷 · 里');
});

test('fills dictionary-external medical terms with approximate IPA and hints', () => {
  const words = readingWords('Echocardiography revealed hyperlipidemia and comorbidities; anticoagulation for thromboembolism; echocardiogram and pericardial effusion.', corpus, reviewed, curated.words, guide);
  const clinical = words.filter(word => /[A-Za-z]/.test(word.display));
  assert.ok(clinical.every(word => word.ipa), clinical.filter(word => !word.ipa).map(word => word.display).join(' '));
  assert.ok(clinical.every(word => word.mnemonic || (word.soundGuide || []).length), clinical.filter(word => !word.mnemonic && !(word.soundGuide || []).length).map(word => word.display).join(' '));
  const echo = words.find(word => word.display === 'Echocardiography');
  assert.equal(echo.approximate, true);
  assert.match(echo.mnemonic, /诶科/);
  assert.match(words.find(word => word.display === 'effusion.').mnemonic, /弗尤/);
});

test('uses the external medical lexicon for out-of-dictionary drugs', () => {
  const [drug] = readingWords('atorvastatin', corpus, reviewed, curated.words, guide);
  assert.ok(drug.ipa);
  assert.equal(drug.approximate, true);
  assert.equal(drug.approximateSource, 'external');
  assert.ok(drug.mnemonic || drug.soundGuide.length);
});

test('uses the OpenEPD pilot for frequency-filtered general words', () => {
  const [word] = readingWords('organised', corpus, reviewed, curated.words, guide);
  assert.ok(word.ipa);
  assert.equal(word.approximateSource, 'external-general');
  assert.ok(word.mnemonic || word.soundGuide.length);
  const [variant] = readingWords('offence', corpus, reviewed, curated.words, guide);
  assert.equal(variant.approximateSource, 'external-general');
  assert.ok(variant.ipa);
});

test('uses the developer/tech lexicon for product and acronym names', () => {
  const [tool] = readingWords('kubectl', corpus, reviewed, curated.words, guide);
  assert.ok(tool.ipa);
  assert.equal(tool.approximateSource, 'external-tech');
  assert.ok(tool.mnemonic || tool.soundGuide.length);
  const [acronym] = readingWords('JSON', corpus, reviewed, curated.words, guide);
  assert.equal(acronym.approximateSource, 'external-tech');
  assert.ok(acronym.ipa);
  const [short] = readingWords('k8s', corpus, reviewed, curated.words, guide);
  assert.equal(short.display, 'k8s');
  assert.ok(short.ipa);
});

test('uses the multi-neighborhood domain lexicon', () => {
  const [field] = readingWords('chemoinformatics', corpus, reviewed, curated.words, guide);
  assert.ok(field.ipa);
  assert.equal(field.approximateSource, 'external-domain');
  assert.ok(field.mnemonic || field.soundGuide.length);
  const [tool] = readingWords('cas9', corpus, reviewed, curated.words, guide);
  assert.equal(tool.display, 'cas9');
  assert.ok(tool.ipa);
  assert.ok(tool.mnemonic || tool.soundGuide.length);
});

test('uses the bioinformatics lexicon and reads alphanumeric tool names', () => {
  const [field] = readingWords('bioinformatics', corpus, reviewed, curated.words, guide);
  assert.ok(field.ipa);
  assert.equal(field.approximateSource, 'external-bio');
  assert.ok(field.mnemonic || field.soundGuide.length);
  const [tool] = readingWords('HISAT2', corpus, reviewed, curated.words, guide);
  assert.equal(tool.display, 'HISAT2');
  assert.ok(tool.ipa);
  assert.ok(tool.mnemonic || tool.soundGuide.length);
});

test('fills other unknown words with a labelled spelling fallback', () => {
  const [name] = readingWords('Zyprexa', corpus, reviewed, curated.words, guide);
  assert.ok(name.ipa);
  assert.equal(name.approximate, true);
  assert.ok(name.soundGuide.length > 0);
});

test('spells short medical abbreviations and reads spoken acronyms as words', () => {
  const words = readingWords('CT MRI ECG ICU COPD CBC BP AIDS SARS COVID CABG MRSA mRNA', corpus, reviewed, curated.words, guide);
  assert.ok(words.every(word => word.ipa && (word.mnemonic || word.soundGuide.length)));
  assert.equal(words[0].speech, 'c t');
  assert.equal(words.find(word => word.display === 'AIDS').speech, 'AIDS');
  assert.equal(words.find(word => word.display === 'COVID').mnemonic, '科维德');
  assert.equal(words.find(word => word.display === 'CABG').mnemonic, '卡比吉');
  assert.equal(words.at(-1).speech, 'm r n a');
});

test('retains dictionary pronunciations, variants, and contextual forms', () => {
  const [library, libraries, every, camera, interesting, favorite, february, family, different] =
    readingWords('library libraries every camera interesting favorite February family different', corpus, reviewed);
  assert.equal(library.ipa, 'ˈlaɪbɹɛɹi');
  assert.deepEqual(library.variants.map(variant => variant.ipa), ['ˈlaɪbɹɚi', 'ˈlaɪbɹi']);
  assert.equal(libraries.ipa, 'ˈlaɪbɹɛɹiz');
  assert.equal(every.ipa, 'ˈɛvɹi');
  assert.equal(camera.ipa, 'ˈkæmɹə');
  assert.equal(interesting.ipa, 'ˈɪntɹɪstɪŋ');
  assert.equal(favorite.ipa, 'ˈfeɪvɚət');
  assert.match(february.ipa, /bɹu/);
  assert.ok(family.variants.some(variant => variant.ipa === 'ˈfæmli'));
  assert.ok(different.variants.some(variant => variant.ipa === 'ˈdɪfɹənt'));
  assert.equal(readingWords('the apple', corpus, reviewed)[0].ipa, 'ði');
  assert.equal(readingWords('the university', corpus, reviewed)[0].ipa, 'ðə');
  assert.equal(readingWords('the hour', corpus, reviewed)[0].ipa, 'ði');
  assert.equal(readingWords('the one', corpus, reviewed)[0].ipa, 'ðə');
  assert.equal(readingWords('I live here.', corpus, reviewed)[1].ipa, 'lɪv');
  assert.equal(readingWords('I live at home.', corpus, reviewed)[1].ipa, 'lɪv');
  assert.equal(readingWords('They live on a farm.', corpus, reviewed)[1].ipa, 'lɪv');
  assert.equal(readingWords('a live show', corpus, reviewed)[1].ipa, 'laɪv');
  assert.equal(readingWords('a record', corpus, reviewed)[1].ipa, 'ˈɹɛkɚd');
  assert.equal(readingWords('to record', corpus, reviewed)[1].ipa, 'ɹɪˈkɔɹd');
});

test('preserves different pronunciations across related word endings', () => {
  const words = readingWords('story stories country countries curry hurry carry carries cry cried crying try dry retry', corpus, reviewed);
  assert.deepEqual(words.map(word => word.ipa), [
    'ˈstɔɹi', 'ˈstɔɹiz', 'ˈkʌntɹi', 'ˈkʌntɹiz', 'ˈkɝi', 'ˈhɝi', 'ˈkɛɹi', 'ˈkɛɹiz',
    'kɹaɪ', 'kɹaɪd', 'ˈkɹaɪɪŋ', 'tɹaɪ', 'dɹaɪ', 'ˌɹiˈtɹaɪ',
  ]);
});

test('keeps every dictionary phone covered', () => {
  const { dictionary: fullDictionary, references, pinyin } = loadAssets();
  const result = audit(fullDictionary, references, pinyin);
  assert.equal(result.violations.length, 0, result.violations.slice(0, 5).join('\n'));
  assert.equal(result.curated.staleKeys.length, 0, result.curated.staleKeys.join('\n'));
  assert.equal(result.counts.entries, 117493);
  assert.equal(result.counts.noVowel, 8);
  assert.equal(result.counts.none, 0);
  assert.ok(result.counts.reviewed >= 100);
  assert.ok(result.counts.generated >= 116000);
  assert.ok(result.kinds.near >= 200000);
  assert.equal(result.counts.reviewed + result.counts.generated + result.counts.noVowel, result.counts.entries);
});

test('keeps the reported regressions fixed', () => {
  const [library, visitors, checking, announcements, borrow, country, story, tryWord, tree, carry, curry] =
    readingWords('library Visitors checking announcements borrow country story try tree carry curry', corpus, reviewed, curated.words, guide);
  assert.equal(library.mnemonic, '莱 · 布雷 · 里');
  assert.equal(visitors.mnemonic, '维兹 · 伊 · 特兹');
  assert.equal(checking.mnemonic, '切克 · 英');
  assert.equal(announcements.mnemonic, '呃 · 闹恩斯 · 门茨');
  assert.equal(borrow.mnemonic, '巴 · 罗');
  assert.equal(country.mnemonic, '坎特里');
  assert.equal(story.mnemonic, '斯托里');
  assert.equal(tryWord.mnemonic, '特赖');
  assert.equal(tree.mnemonic, '特里');
  assert.equal(carry.mnemonic, '凯 · 里');
  assert.equal(curry.mnemonic, '柯 · 里');
  for (const word of [visitors, checking, announcements, borrow, country, story]) {
    assert.equal(word.guideCoverage, 'reviewed', word.display);
    assert.equal(word.guideSource, 'reviewed', word.display);
  }
});

test('generates a Chinese near-sound for words outside the curated layer', () => {
  const raw = word => readingWords(word, corpus, reviewed, {}, guide)[0];
  assert.deepEqual(raw('checking').soundGuide.map(beat => beat.text), ['切克', '英']);
  assert.deepEqual(raw('library').soundGuide.map(beat => beat.text), ['莱', '布雷', '里']);
  assert.deepEqual(raw('visitors').soundGuide.map(beat => beat.text), ['维兹', '伊', '特兹']);
  assert.deepEqual(raw('happy').soundGuide.map(beat => beat.text), ['哈', '皮']);
  assert.deepEqual(raw('study').soundGuide.map(beat => beat.text), ['斯塔', '迪']);
  assert.deepEqual(raw('water').soundGuide.map(beat => beat.text), ['沃', '特尔']);
  assert.deepEqual(raw('friday').soundGuide.map(beat => beat.text), ['弗莱', '迪']);
  assert.equal(raw('happy').guideSource, 'generated');
});

test('checks the bundled phonemes and the pronunciation keys of every curated cue', () => {
  const vowels = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)[012]$/;
  const consonants = /^(B|CH|D|DH|F|G|HH|JH|K|L|M|N|NG|P|R|S|SH|T|TH|V|W|Y|Z|ZH)$/;
  for (const [entry, phones] of corpus) {
    assert.ok(phones.every(phone => vowels.test(phone) || consonants.test(phone)), entry);
    assert.ok(corpus.has(entry.replace(/\(\d+\)$/, '')), entry);
  }
  for (const [word, forms] of Object.entries(reviewed)) {
    assert.ok(corpus.has(word), word);
    for (const form of forms) assert.ok(form.split(' ').every(phone => vowels.test(phone) || consonants.test(phone)), word);
  }
  for (const [word, forms] of Object.entries(curated.words)) {
    const [result] = readingWords(word, corpus, reviewed, curated.words);
    const pronunciations = [result.ipa, ...result.variants.map(variant => variant.ipa)];
    for (const [ipa, entry] of Object.entries(forms)) {
      assert.ok(pronunciations.includes(ipa), word + ' ' + ipa);
      assert.ok(entry.cue.trim() && entry.note.trim(), word);
    }
    assert.equal(result.mnemonic, forms[result.ipa].cue, word);
  }
  assert.equal(readingWords('LIBRARY public visitors', corpus, reviewed, curated.words)[0].mnemonic, '莱 · 布雷 · 里');
  assert.equal(readingWords('public', corpus, reviewed, curated.words)[0].mnemonic, '帕布 · 里克');
  const { runInNewContext } = require('node:vm');
  const context = { window: {} };
  runInNewContext(readFileSync(path.join(assets, 'lessons.js'), 'utf8'), context);
  const entries = Array.from(context.window.speakLessons);
  assert.equal(entries.length, 72);
  const lessonIds = new Set(entries.map(lesson => lesson.id));
  assert.equal(new Set(entries.map(lesson => lesson.category)).size, 12);
  for (const id of Object.keys(curated.lessons)) assert.ok(lessonIds.has(id), `curated lesson ${id} is missing`);
  assert.ok(entries.every(lesson => !Object.prototype.hasOwnProperty.call(lesson, 'hint')));
});

test('uses sounds rather than spelling and preserves the way numbers are read', () => {
  const [night, knight, number] = readingWords('night knight 25', dictionary);
  assert.equal(night.ipa, knight.ipa);
  assert.equal(number.ipa, 'ˈtwɛnti faɪv');
  assert.equal(number.speech, 'twenty five');
});

test('reads thousands separators, percentages, ordinals and currency', () => {
  const words = readingWords('1,200 people paid 2.5%', corpus);
  assert.equal(words[0].display, '1,200');
  assert.equal(words[0].speech, 'one thousand two hundred');
  assert.equal(words[0].ipa, 'wʌn ˈθaʊzənd tu ˈhʌndɹəd');
  assert.equal(words[3].display, '2.5%');
  assert.equal(words[3].speech, 'two point five percent');
  assert.equal(words[3].ipa, 'tu pɔɪnt faɪv pɚˈsɛnt');

  const ordinals = readingWords('1st 2nd 3rd 4th 20th $1,200', corpus);
  assert.deepEqual(ordinals.map(word => word.display), ['1st', '2nd', '3rd', '4th', '20th', '$1,200']);
  assert.deepEqual(ordinals.map(word => word.speech), ['first', 'second', 'third', 'fourth', 'twentieth', 'one thousand two hundred dollars']);
  assert.equal(ordinals[0].ipa, 'fɝst');
  assert.equal(ordinals[5].ipa, 'wʌn ˈθaʊzənd tu ˈhʌndɹəd ˈdɑlɚz');
});

test('keeps common contractions readable in pronunciation and hints', () => {
  const words = readingWords("I'll don't they've you're", corpus, reviewed, curated.words, guide);
  assert.deepEqual(words.map(word => word.ipa), ['aɪl', 'doʊnt', 'ðeɪv', 'jʊɹ']);
  assert.deepEqual(words.map(word => word.mnemonic), ['爱尔', '东特', '泽伊弗', '尤尔']);
});

test('keeps separate read readings in one sentence', () => {
  const words = readingWords('I read every day, but I read that book last week.', corpus, reviewed);
  assert.equal(words[1].ipa, 'ɹid');
  assert.equal(words[1].speech, 'reed');
  assert.equal(words[6].ipa, 'ɹɛd');
  assert.equal(words[6].speech, 'red');
});

test('keeps the r-colouring in an ER beat', () => {
  const generated = readingWords('turtle', corpus, {}, {}, guide)[0];
  assert.deepEqual(generated.soundGuide.map(beat => beat.text), ['特尔', '塔尔']);
  const turtleWord = readingWords('turtle', corpus, reviewed, curated.words, guide)[0];
  assert.equal(turtleWord.mnemonic, '特尔 · 塔尔');
  assert.match(turtleWord.mnemonicNote, /卷舌/);
});

test('converts user IPA and applies a custom reading over the dictionary', () => {
  assert.deepEqual(ipaToPhones('ˈɹuːdʒi'), ['R', 'UW1', 'JH', 'IY0']);
  assert.deepEqual(ipaToPhones('ˈtɝtəl'), ['T', 'ER1', 'T', 'AH0', 'L']);
  assert.equal(ipaToPhones('not ipa'), null);
  const custom = {
    rugae: {
      spelling: 'rugae', ipa: 'ˈɹuːdʒi', phones: ipaToPhones('ˈɹuːdʒi'),
      cue: '鲁吉', note: '组内读法', speech: 'roo-jee', updatedAt: 1,
    },
  };
  const [word] = readingWords('rugae', corpus, reviewed, curated.words, guide, custom);
  assert.equal(word.custom, true);
  assert.equal(word.ipa, 'ˈɹuːdʒi');
  assert.equal(word.speech, 'roo-jee');
  assert.equal(word.mnemonic, '鲁吉');
  assert.equal(word.note, '组内读法');
});

test('validates and merges my-word imports', () => {
  const parsed = MyWords.parseImport(JSON.stringify({
    version: 1,
    words: [
      { spelling: 'rugae', ipa: 'ˈɹuːdʒi', cue: '鲁吉', updatedAt: 20 },
      { spelling: 'bad entry', ipa: 'x' },
    ],
  }));
  assert.equal(parsed.words.length, 1);
  assert.equal(parsed.skipped, 1);
  const merged = MyWords.merge([
    { spelling: 'rugae', ipa: 'ˈɹuːɡaɪ', cue: '旧', updatedAt: 10 },
    { spelling: 'liver', ipa: 'ˈlɪvɚ', updatedAt: 10 },
  ], parsed.words);
  assert.equal(merged.added, 0);
  assert.equal(merged.updated, 1);
  assert.equal(merged.kept, 1);
  assert.equal(merged.words.find(entry => entry.spelling === 'rugae').cue, '鲁吉');
  assert.equal(MyWords.exportData(merged.words).version, 1);
});

test('chooses the pronunciation of read from tense and perfect cues', () => {
  const cases = [
    ['I will read it.', 2, 'ɹid', 'reed'],
    ['I can read it.', 2, 'ɹid', 'reed'],
    ['Did you read it?', 2, 'ɹid', 'reed'],
    ['I read every day.', 1, 'ɹid', 'reed'],
    ['I read once a week.', 1, 'ɹid', 'reed'],
    ['I read it yesterday.', 1, 'ɹɛd', 'red'],
    ['I read it last week.', 1, 'ɹɛd', 'red'],
    ['Have you read the book?', 2, 'ɹɛd', 'red'],
    ['She has read it.', 2, 'ɹɛd', 'red'],
    ['The book was read aloud.', 3, 'ɹɛd', 'red'],
  ];
  for (const [text, index, ipa, speech] of cases) {
    const word = readingWords(text, corpus, reviewed)[index];
    assert.equal(word.ipa, ipa, text);
    assert.equal(word.speech, speech, text);
  }
});

test('chooses use and close readings from noun/verb cues', () => {
  const verbUse = readingWords('We use it every day.', corpus, reviewed)[1];
  assert.equal(verbUse.ipa, 'juz');
  assert.equal(verbUse.ambiguousSpeech, true);
  const nounUse = readingWords('the use of data', corpus, reviewed)[1];
  assert.equal(nounUse.ipa, 'jus');
  assert.equal(nounUse.ambiguousSpeech, false);
  const verbClose = readingWords('Please close the door.', corpus, reviewed)[1];
  assert.equal(verbClose.ipa, 'kloʊz');
  assert.equal(verbClose.ambiguousSpeech, true);
  const scheduleClose = readingWords('We close at nine.', corpus, reviewed)[1];
  assert.equal(scheduleClose.ipa, 'kloʊz');
  const adjectiveClose = readingWords('a close friend', corpus, reviewed)[1];
  assert.equal(adjectiveClose.ipa, 'kloʊs');
  assert.equal(adjectiveClose.ambiguousSpeech, false);
  const nearClose = readingWords('It is close to the station.', corpus, reviewed)[2];
  assert.equal(nearClose.ipa, 'kloʊs');
});

test('marks ambiguous word playback instead of silently disagreeing with the IPA', () => {
  const verb = readingWords('We record music every Friday.', corpus, reviewed)[1];
  assert.equal(verb.ipa, 'ɹɪˈkɔɹd');
  assert.equal(verb.ambiguousSpeech, true);
  const noun = readingWords('a record', corpus, reviewed)[1];
  assert.equal(noun.ipa, 'ˈɹɛkɚd');
  assert.equal(noun.ambiguousSpeech, false);
  const live = readingWords('a live show', corpus, reviewed)[1];
  assert.equal(live.ambiguousSpeech, true);
  const the = readingWords('the apple', corpus, reviewed)[0];
  assert.equal(the.speech, 'thee');
  assert.equal(the.ambiguousSpeech, false);
});

test('keeps abbreviations and decimals together when splitting for playback', () => {
  assert.deepEqual(splitReading('Mr. Jones arrived at 2.30.\n\nI will read it.'), [
    'Mr. Jones arrived at 2.30.', 'I will read it.',
  ]);
  const long = Array(110).fill('world').join(' ');
  const segments = splitReading(long);
  assert.ok(segments.every(segment => segment.length <= 280));
  assert.equal(segments.join(' '), long);
});

test('random recommendation does not immediately repeat the current article', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(nextNews(items, 'b', () => 0).id, 'a');
  assert.equal(nextNews(items, 'b', () => 0.99).id, 'c');
});

test('formats offline translations using the subject and meaning of the English source', async () => {
  const { formatTranslation, simplifySource } = await import('../android/assets/reading-translation.mjs');
  assert.equal(formatTranslation('The public library opens at nine.', '公共图书馆9点开业。'), '公共图书馆9点开放。');
  assert.equal(formatTranslation('The museum opens at 9:30.', '博物馆9:30开业'), '博物馆9:30开放。');
  assert.equal(formatTranslation('The shop opens at nine.', '商店9点开业。'), '商店9点开业。');
  assert.equal(formatTranslation('The library opens a cafe at nine.', '图书馆的咖啡馆9点开业。'), '图书馆的咖啡馆9点开业。');
  assert.equal(formatTranslation('Hello, Alex!', '你好, 亚历克斯!'), '你好，亚历克斯！');
  assert.equal(formatTranslation('The team will spend two weeks studying the surface.', '摄制组将花两周时间研究地面。'), '团队将花两周时间研究表面。');
  assert.equal(formatTranslation('The library opens at nine every morning.', '图书馆每天早上9点开张。'), '图书馆每天早上9点开放。');
  assert.equal(formatTranslation('However, the weather was terrible, so the launch was delayed.', '但是天气很糟 所以发射推迟了。'), '但是天气很糟，所以发射推迟了。');
  assert.equal(formatTranslation('Scientists believe the data will help them understand the solar system.', '科学家们相信这些数据 有助于他们了解太阳系。'), '科学家们相信这些数据有助于他们了解太阳系。');
  assert.equal(formatTranslation('NASA said the spacecraft landed safely on the Moon.', '太空总署说太空船安全降落在月球上。'), '美国国家航空航天局说航天器安全降落在月球上。');
  assert.equal(formatTranslation('She said, "I’ll be back."', '她说：“我会回来的”'), '她说：“我会回来的”。');
  assert.equal(formatTranslation('She said, "I’ll be back."', '她说：“我会回来的。”'), '她说：“我会回来的。”');
  assert.equal(simplifySource('Echocardiography revealed hyperlipidemia and comorbidities.'), 'heart ultrasound revealed high blood lipids and other medical conditions.');
  assert.equal(simplifySource('Anticoagulation was started for thromboembolism.'), 'blood thinner treatment was started for a blood clot.');
  assert.equal(simplifySource('The echocardiogram showed a pericardial effusion.'), 'The heart ultrasound showed fluid around the heart.');
  assert.equal(simplifySource('The patient had dyspnea and tachycardia.'), 'The patient had shortness of breath and fast heart rate.');
});
