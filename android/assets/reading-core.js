'use strict';

const MedicalLexicon = typeof module !== 'undefined'
  ? require('./medical-lexicon.js')
  : (typeof window !== 'undefined' ? window.MedicalLexicon : undefined);
const BioLexicon = typeof module !== 'undefined'
  ? require('./bio-lexicon.js')
  : (typeof window !== 'undefined' ? window.BioLexicon : undefined);
const DomainLexicon = typeof module !== 'undefined'
  ? require('./domain-lexicon.js')
  : (typeof window !== 'undefined' ? window.DomainLexicon : undefined);
const TechLexicon = typeof module !== 'undefined'
  ? require('./tech-lexicon.js')
  : (typeof window !== 'undefined' ? window.TechLexicon : undefined);
const OpenEPDGeneral = typeof module !== 'undefined'
  ? require('./openepd-general.js')
  : (typeof window !== 'undefined' ? window.OpenEPDGeneral : undefined);

const Reading = (() => {
  const vowels = { AA: 'ɑ', AE: 'æ', AH: 'ʌ', AO: 'ɔ', AW: 'aʊ', AY: 'aɪ', EH: 'ɛ', ER: 'ɝ', EY: 'eɪ', IH: 'ɪ', IY: 'i', OW: 'oʊ', OY: 'ɔɪ', UH: 'ʊ', UW: 'u' };
  const consonants = { B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', F: 'f', G: 'ɡ', HH: 'h', JH: 'dʒ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ', P: 'p', R: 'ɹ', S: 's', SH: 'ʃ', T: 't', TH: 'θ', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ' };
  // English onsets. A syllable may only begin with one of these groups; anything
  // else in the middle of a word has to close the previous syllable instead.
  const onsets = new Set((
    'B BL BR BY CH D DH DR DW DY F FL FR FY G GL GR GW GY HH HY JH K KL KR KW KY L M MY N NY P PL PR PY R S ' +
    'SF SH SHR SK SKL SKR SKW SL SM SN SP SPL SPR SPY ST STR SW SY T TH THR THW TR TW V VY W Y Z ZH'
  ).split(' '));
  const checkedVowels = /^(?:AE|EH|IH|UH|AH|AA|AO)[12]$/;
  const units = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const lower = word => word.toLowerCase().replace(/’/g, "'");
  const symbol = phone => phone.replace(/[012]$/, '');

  function makeDictionary(source) {
    const dictionary = new Map();
    for (const line of source.split(/\r?\n/)) {
      const entry = line.match(/^([^\s#]+)\s+([A-Z012 ]+)/);
      if (!entry) continue;
      const key = entry[1].toLowerCase();
      if (!dictionary.has(key)) dictionary.set(key, entry[2].trim().split(/ +/));
    }
    return dictionary;
  }

  function splitReading(input) {
    const protectedText = input.trim().replace(/\b(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs)\./gi, match => match.slice(0, -1) + '\uE000')
      .replace(/\b(?:[A-Z]\.){2,}/g, match => match.replace(/\./g, '\uE000'));
    const sentences = protectedText.split(/\n\s*\n/).flatMap(paragraph => {
      const text = paragraph.replace(/\s+/g, ' ').trim();
      if (!text) return [];
      if (typeof Intl.Segmenter === 'function') return Array.from(new Intl.Segmenter('en-US', { granularity: 'sentence' }).segment(text), part => part.segment);
      return text.split(/(?<=[.!?]["”’')\]]?)\s+(?=[A-Z"““'(])/);
    });
    return sentences.flatMap(sentence => {
      let remaining = sentence.trim().replace(/\uE000/g, '.');
      const parts = [];
      while (remaining.length > 280) {
        const space = remaining.lastIndexOf(' ', 280);
        const cut = space > 0 ? space : 280;
        parts.push(remaining.slice(0, cut));
        remaining = remaining.slice(cut).trimStart();
      }
      if (remaining) parts.push(remaining);
      return parts;
    });
  }

  const ordinalWords = {
    zero: 'zeroth', one: 'first', two: 'second', three: 'third', four: 'fourth',
    five: 'fifth', six: 'sixth', seven: 'seventh', eight: 'eighth', nine: 'ninth',
    ten: 'tenth', eleven: 'eleventh', twelve: 'twelfth', thirteen: 'thirteenth',
    fourteen: 'fourteenth', fifteen: 'fifteenth', sixteen: 'sixteenth',
    seventeen: 'seventeenth', eighteen: 'eighteenth', nineteen: 'nineteenth',
    twenty: 'twentieth', thirty: 'thirtieth', forty: 'fortieth', fifty: 'fiftieth',
    sixty: 'sixtieth', seventy: 'seventieth', eighty: 'eightieth', ninety: 'ninetieth',
    hundred: 'hundredth', thousand: 'thousandth', million: 'millionth',
  };
  const currencies = {
    '$': { word: 'dollars', phones: ['D', 'AA1', 'L', 'ER0', 'Z'] },
    '€': { word: 'euros', phones: ['Y', 'UH1', 'R', 'OW0', 'Z'] },
    '£': { word: 'pounds', phones: ['P', 'AW1', 'N', 'D', 'Z'] },
    '¥': { word: 'yen', phones: ['Y', 'EH1', 'N'] },
  };

  function asNumber(word) {
    const percent = /%$/.test(word);
    const ordinal = /(?:st|nd|rd|th)$/.test(word);
    const clean = word.replace(/,/g, '').replace(/%$/, '').replace(/(?:st|nd|rd|th)$/, '');
    if (!/^\d{1,7}(?:\.\d{1,6})?$/.test(clean)) return [];
    function cardinal(n) {
      if (n < 20) return [units[n]];
      if (n < 100) return n % 10 ? [tens[Math.floor(n / 10)], units[n % 10]] : [tens[n / 10]];
      const base = n < 1000 ? 100 : n < 1000000 ? 1000 : 1000000;
      const parts = [...cardinal(Math.floor(n / base)), { 100: 'hundred', 1000: 'thousand', 1000000: 'million' }[base]];
      return n % base ? parts.concat(cardinal(n % base)) : parts;
    }
    const [whole, decimal] = clean.split('.');
    const n = Number(whole);
    let words = cardinal(n).concat(decimal ? ['point', ...Array.from(decimal, digit => units[Number(digit)])] : []);
    if (ordinal) {
      const last = words[words.length - 1];
      words = words.slice(0, -1).concat(ordinalWords[last] || `${last}th`);
    }
    return words.concat(percent ? ['percent'] : []);
  }

  // Split a CMU phone string into spoken syllables. The splitter keeps every
  // phone exactly once and follows two rules that matter for teaching:
  //   1. a syllable can only start with a legal English onset (maximal onset);
  //   2. a checked (short) stressed vowel keeps one consonant in the coda, so
  //      "checking" becomes check·ing and "public" becomes pub·lic.
  // The resulting groups are used both for IPA display and for per-beat hints.
  function syllables(phones) {
    const nuclei = phones.map((value, index) => vowels[symbol(value)] ? index : -1).filter(index => index >= 0);
    if (!nuclei.length) return [phones.slice()];
    const starts = [0];
    for (let i = 1; i < nuclei.length; i += 1) {
      const previous = nuclei[i - 1];
      const next = nuclei[i];
      const cluster = phones.slice(previous + 1, next);
      let onsetLength = 0;
      for (let length = Math.min(3, cluster.length); length >= 1; length -= 1) {
        if (onsets.has(cluster.slice(cluster.length - length).join(''))) {
          onsetLength = length;
          break;
        }
      }
      let codaLength = cluster.length - onsetLength;
      if (checkedVowels.test(phones[previous]) && codaLength === 0 && cluster.length) {
        codaLength = 1;
        onsetLength = cluster.length - 1;
      }
      starts.push(next - onsetLength);
    }
    return starts.map((start, i) => phones.slice(start, starts[i + 1] === undefined ? phones.length : starts[i + 1]));
  }

  function toIpa(phones) {
    const groups = syllables(phones);
    return groups.map(group => {
      const stress = group.some(phone => phone.endsWith('1')) ? 'ˈ' : group.some(phone => phone.endsWith('2')) ? 'ˌ' : '';
      return (groups.length > 1 ? stress : '') + group.map(phone => {
        if (phone === 'AH0') return 'ə';
        if (phone === 'ER0') return 'ɚ';
        return vowels[symbol(phone)] || consonants[phone] || '';
      }).join('');
    }).join('');
  }

  function dictionaryReadings(word, dictionary) {
    const readings = [];
    const primary = dictionary.get(word);
    if (primary) readings.push(primary);
    for (let n = 2; dictionary.has(`${word}(${n})`); n += 1) {
      readings.push(dictionary.get(`${word}(${n})`));
    }
    return readings;
  }

  // Compact IPA -> CMU phones conversion for user-authored "my words".
  // It accepts broad American IPA, optional slashes and stress marks. Unknown
  // symbols return null so the editor can reject an unusable entry instead of
  // silently storing a broken reading.
  const ipaVowels = {
    'iː': 'IY', 'i': 'IY', 'ɪ': 'IH', 'e': 'EH', 'ɛ': 'EH', 'æ': 'AE',
    'ɑː': 'AA', 'ɑ': 'AA', 'ɒ': 'AA', 'ɔː': 'AO', 'ɔ': 'AO',
    'oʊ': 'OW', 'əʊ': 'OW', 'o': 'OW', 'uː': 'UW', 'u': 'UW', 'ʊ': 'UH',
    'ʌ': 'AH', 'ə': 'AH', 'ɜː': 'ER', 'ɜ': 'ER', 'ɝ': 'ER', 'ɚ': 'ER',
    'aɪ': 'AY', 'eɪ': 'EY', 'ɔɪ': 'OY', 'aʊ': 'AW', 'a': 'AE', 'ɐ': 'AH',
    'ɪə': 'IH', 'eə': 'EH', 'ʊə': 'UH',
  };
  const ipaConsonants = {
    'tʃ': 'CH', 'dʒ': 'JH', 'p': 'P', 'b': 'B', 't': 'T', 'd': 'D',
    'k': 'K', 'g': 'G', 'ɡ': 'G', 'f': 'F', 'v': 'V', 'θ': 'TH', 'ð': 'DH',
    's': 'S', 'z': 'Z', 'ʃ': 'SH', 'ʒ': 'ZH', 'h': 'HH', 'm': 'M',
    'n': 'N', 'ŋ': 'NG', 'l': 'L', 'ɫ': 'L', 'r': 'R', 'ɹ': 'R', 'j': 'Y', 'w': 'W',
    'ɾ': 'T',
  };
  const ipaTokens = [...Object.keys(ipaVowels), ...Object.keys(ipaConsonants)]
    .sort((left, right) => right.length - left.length);

  function ipaToPhones(input) {
    if (typeof input !== 'string') return null;
    const text = input.trim().replace(/^[/\[]|[/\]]$/g, '')
      .replace(/ɡ/g, 'g').replace(/ʤ/g, 'dʒ').replace(/ʧ/g, 'tʃ').replace(/ɹ/g, 'r');
    if (!text || /\s/.test(text)) return null;
    const phones = [];
    let stress = 0;
    let index = 0;
    while (index < text.length) {
      const char = text[index];
      if (char === 'ˈ') { stress = 1; index += 1; continue; }
      if (char === 'ˌ') { stress = 2; index += 1; continue; }
      if (char === '/' || char === '[' || char === ']' || char === '.' || char === '·' || char === ' ') {
        index += 1;
        continue;
      }
      const token = ipaTokens.find(value => text.startsWith(value, index));
      if (!token) return null;
      if (ipaVowels[token]) {
        phones.push(ipaVowels[token] + String(stress));
        stress = 0;
      } else {
        phones.push(ipaConsonants[token]);
      }
      index += token.length;
    }
    if (!phones.length || !phones.some(phone => vowels[symbol(phone)])) return null;
    return phones;
  }

  const pastTime = /\b(?:yesterday|ago|last\s+(?:night|week|month|year|summer|winter|spring|fall|time|decade|century)|at\s+that\s+time|previously|formerly|earlier|in\s+\d{4}|this\s+morning)\b/i;
  const presentTime = /\b(?:every\s+(?:day|week|month|year|morning)|usually|often|always|sometimes|normally|now|today|tonight|these\s+days|each\s+day)\b/i;
  const perfectAux = /^(?:have|has|had|having)$/;
  const passiveAux = /^(?:be|is|are|was|were|been|being|am)$/;
  const doAux = /^(?:do|does|did|don't|doesn't|didn't)$/;
  const modalAux = /^(?:will|would|can|could|should|must|may|might|shall)$/;

  // Contextual readings for heteronyms used by the app. `speech` is set only
  // when an unambiguous homophone exists, so word playback and the displayed
  // IPA stay on the same reading; otherwise the caller flags the ambiguity.
  function contextualPronunciation(word, words, index, text, dictionary) {
    const previous = words[index - 1] || '';
    const next = words[index + 1] || '';
    const window = words.slice(Math.max(0, index - 4), index);
    if (word === 'read') {
      const perfect = window.some(item => perfectAux.test(item) || passiveAux.test(item));
      const baseForm = window.some(item => doAux.test(item) || modalAux.test(item)) || /^(?:to|please|let's|let|don't|didn't|doesn't|did|does)$/.test(previous);
      // Time cues belong to the clause containing this read, not to the whole
      // paragraph: "I read every day, but I read that book last week."
      const clauseBreak = /^(?:but|and|so|because|although|though|while|whereas|yet|or)$/;
      let clauseStart = 0;
      for (let i = index - 1; i >= 0; i -= 1) {
        if (clauseBreak.test(words[i])) { clauseStart = i + 1; break; }
      }
      let clauseEnd = words.length;
      for (let i = index + 1; i < words.length; i += 1) {
        if (clauseBreak.test(words[i])) { clauseEnd = i; break; }
      }
      const clause = words.slice(clauseStart, clauseEnd).join(' ');
      const readPosition = words.slice(clauseStart, index).join(' ').length;
      const nearest = pattern => {
        const matcher = new RegExp(pattern.source, 'gi');
        let distance = Infinity;
        let match;
        while ((match = matcher.exec(clause))) {
          distance = Math.min(distance, Math.abs(match.index + match[0].length / 2 - readPosition));
        }
        return distance;
      };
      const presentCue = presentTime.test(clause);
      const pastCue = pastTime.test(clause);
      const pastReading = presentCue && pastCue ? nearest(pastTime) < nearest(presentTime) : pastCue;
      const past = perfect && !baseForm ? true
        : baseForm ? false
          : pastReading;
      const note = 'read 的现在式和过去式同形：现在读 /ɹid/（同 reed），过去或完成时读 /ɹɛd/（同 red）。点读会按这里的读法播报。';
      return { phones: past ? ['R', 'EH1', 'D'] : ['R', 'IY1', 'D'], speech: past ? 'red' : 'reed', note };
    }
    if (word === 'record') {
      const determiner = /^(?:a|an|the|this|that|these|those|my|your|his|her|its|our|their|every|each|another|one|no|any|some|new|latest|previous|original|first|last|world|sales|school|health|medical|criminal|public)$/.test(previous);
      const verbCue = /^(?:i|you|we|they|he|she|who|to|will|would|can|could|should|must|may|might|please|let's|let|did|didn't|don't|doesn't|then|also|and|or|not|never|always|usually|often|just|record)$/.test(previous)
        || (index === 0 && /^(?:it|this|that|these|those|them|the|a|an|your|his|her|their|our|my|some|any|music|sounds?)$/.test(next));
      const nounCue = determiner || /^(?:of|for|from|with|about|on|in|showing|breaking|setting|holding|keeping)$/.test(next);
      const verb = verbCue && !nounCue;
      const note = 'record 作名词时重音在前（/ˈɹɛkɚd/），作动词时重音在后（/ɹɪˈkɔɹd/）。词形本身不区分，点读整词可能与这里的标音不同，语境读法可点整段示范。';
      return { phones: verb ? ['R', 'IH0', 'K', 'AO1', 'R', 'D'] : ['R', 'EH1', 'K', 'ER0', 'D'], note, ambiguousSpeech: true };
    }
    if (word === 'live') {
      const determiner = /^(?:a|an|the|this|that|these|those|my|your|his|her|its|our|their|every|each|no|some|any)$/.test(previous);
      const broadcastBefore = /^(?:is|are|was|were|went|go|goes|gone|going)$/.test(previous);
      const broadcastNext = /^(?:show|music|stream|streams|performance|concert|broadcast|coverage|audience|event|band|wire|feed|chat|animal|animals|tv|television|session|demo|preview|blog|webinar|update|updates)$/.test(next);
      const broadcast = determiner || broadcastBefore || broadcastNext;
      const note = '表示「居住」读 /lɪv/，表示「现场的、直播的」读 /laɪv/。词形本身不区分，点读整词可能与这里的标音不同，语境读法可点整段示范。';
      return { phones: broadcast ? ['L', 'AY1', 'V'] : ['L', 'IH1', 'V'], note, ambiguousSpeech: true };
    }
    if (word === 'use') {
      const noun = /^(?:the|a|an|this|that|these|those|my|your|his|her|its|our|their|no|some|any|of|for|in|make|made|makes|making|good|great|better|best|full|proper|correct|wrong|common|daily|frequent|actual|practical|current|widespread|extensive|effective|efficient|innovative|creative|fair|careful|sensible|wise|easy|hard|safe)$/.test(previous)
        || next === 'of';
      const note = 'use 作名词读 /jus/（末尾清音），作动词读 /juz/（末尾带声）。词形本身不区分，点读整词可能与这里的标音不同，语境读法可点整段示范。';
      return { phones: noun ? ['Y', 'UW1', 'S'] : ['Y', 'UW1', 'Z'], note, ambiguousSpeech: !noun };
    }
    if (word === 'close') {
      const verbNext = /^(?:the|a|an|this|that|these|those|my|your|his|her|its|our|their|it|them|him|us|me|you|down|up|off|in|out)$/.test(next);
      const verbBefore = /^(?:i|you|we|they|he|she|who|to|will|would|can|could|should|must|may|might|please|let's|let|did|didn't|don't|doesn't|not|never|always|usually|often|just|then|also|and|or)$/.test(previous);
      const verb = verbNext || verbBefore;
      const note = 'close 作动词读 /kloʊz/（末尾带声），作形容词或副词读 /kloʊs/（末尾清音）。词形本身不区分，点读整词可能与这里的标音不同，语境读法可点整段示范。';
      return { phones: verb ? ['K', 'L', 'OW1', 'Z'] : ['K', 'L', 'OW1', 'S'], note, ambiguousSpeech: verb };
    }
    if (word === 'the') {
      const following = dictionary.get(next);
      const vowelStart = following ? Boolean(vowels[symbol(following[0])]) : /^[aeiou]/i.test(next);
      return { phones: vowelStart && next !== 'one' ? ['DH', 'IY0'] : ['DH', 'AH0'], speech: vowelStart && next !== 'one' ? 'thee' : 'the' };
    }
    return {};
  }

  // The CMU dictionary is the authority for known words. For medical and other
  // out-of-dictionary words, a compact morpheme table plus a spelling fallback
  // keeps the reader from showing a blank IPA/hint. This is deliberately not a
  // neural G2P model: it adds only a few KB and is labelled as approximate.
  const fallbackNote = '词典外，按构词、词素或拼读规则推测；点读示范和系统发音才是实际读音。';
  const externalNote = '词典外，来自外部医学词表（CC BY 4.0，非临床审校）；点读示范和系统发音才是实际读音。';
  const bioNote = '词典外，来自项目整理的生物信息词表（AI 辅助，未逐条审校）；点读示范和系统发音才是实际读音。';
  const domainNote = '词典外，来自项目整理的多领域词表（AI 辅助，未逐条审校）；点读示范和系统发音才是实际读音。';
  const techNote = '词典外，来自开发者术语词表（MIT 许可，部分读法有争议）；点读示范和系统发音才是实际读音。';
  const generalNote = '词典外，来自 OpenEPD 频率过滤词表（CC BY-SA 4.0，通用/专名补充）；点读示范和系统发音才是实际读音。';
  const fallbackWords = {
    echocardiography: ['EH2', 'K', 'OW0', 'K', 'AA2', 'R', 'D', 'IY0', 'AA1', 'G', 'R', 'AH0', 'F', 'IY0'],
    echocardiogram: ['EH2', 'K', 'OW0', 'K', 'AA1', 'R', 'D', 'IY0', 'AH0', 'G', 'R', 'AE2', 'M'],
    hyperlipidemia: ['HH', 'AY2', 'P', 'ER0', 'L', 'IH0', 'P', 'IH0', 'D', 'IY1', 'M', 'IY0', 'AH0'],
    comorbidities: ['K', 'OW2', 'M', 'AO0', 'R', 'B', 'IH1', 'D', 'AH0', 'T', 'IY0', 'Z'],
    thromboembolism: ['TH', 'R', 'AA2', 'M', 'B', 'OW0', 'EH1', 'M', 'B', 'AH0', 'L', 'IH2', 'Z', 'AH0', 'M'],
    anticoagulation: ['AE2', 'N', 'T', 'IY0', 'K', 'OW0', 'AE2', 'G', 'Y', 'AH0', 'L', 'EY1', 'SH', 'AH0', 'N'],
    pericardial: ['P', 'EH2', 'R', 'IY0', 'K', 'AA1', 'R', 'D', 'IY0', 'AH0', 'L'],
    pericarditis: ['P', 'EH2', 'R', 'IY0', 'K', 'AA0', 'R', 'D', 'AY1', 'T', 'IH0', 'S'],
    myocarditis: ['M', 'AY2', 'OW0', 'K', 'AA0', 'R', 'D', 'AY1', 'T', 'IH0', 'S'],
    endocarditis: ['EH2', 'N', 'D', 'OW0', 'K', 'AA0', 'R', 'D', 'AY1', 'T', 'IH0', 'S'],
    embolus: ['EH1', 'M', 'B', 'AH0', 'L', 'AH0', 'S'],
    emboli: ['EH1', 'M', 'B', 'AH0', 'L', 'AY2'],
    regurgitation: ['R', 'IY0', 'G', 'ER2', 'D', 'ZH', 'AH0', 'T', 'EY1', 'SH', 'AH0', 'N'],
    nephritis: ['N', 'AH0', 'F', 'R', 'AY1', 'T', 'IH0', 'S'],
    effusion: ['IH0', 'F', 'Y', 'UW1', 'ZH', 'AH0', 'N'],
    covid: ['K', 'OW1', 'V', 'IH0', 'D'],
    cabg: ['K', 'AE1', 'B', 'IH0', 'JH'],
    mrsa: ['M', 'ER1', 'S', 'AH0'],
  };
  const fallbackPrefixes = [
    ['cholecysto', ['K', 'OW2', 'L', 'AH0', 'S', 'IH1', 'S', 'T', 'OW0']],
    ['pancreato', ['P', 'AE2', 'N', 'K', 'R', 'IY0', 'AE1', 'T', 'OW0']],
    ['encephalo', ['EH0', 'N', 'S', 'EH1', 'F', 'AH0', 'L', 'OW0']],
    ['electro', ['IH0', 'L', 'EH1', 'K', 'T', 'R', 'OW0']],
    ['gastro', ['G', 'AE1', 'S', 'T', 'R', 'OW0']],
    ['hepato', ['HH', 'EH1', 'P', 'AH0', 'T', 'OW0']],
    ['nephro', ['N', 'EH1', 'F', 'R', 'OW0']],
    ['neuro', ['N', 'UH1', 'R', 'OW0']],
    ['osteo', ['AA1', 'S', 'T', 'IY0', 'OW0']],
    ['onco', ['AA1', 'N', 'K', 'OW0']],
    ['patho', ['P', 'AE1', 'TH', 'OW0']],
    ['pneumo', ['N', 'UH1', 'M', 'OW0']],
    ['thrombo', ['TH', 'R', 'AA1', 'M', 'B', 'OW0']],
    ['spleno', ['S', 'P', 'L', 'IY1', 'N', 'OW0']],
    ['cardio', ['K', 'AA1', 'R', 'D', 'IY0', 'OW0']],
    ['tachy', ['T', 'AE1', 'K', 'IY0']],
    ['brady', ['B', 'R', 'EY1', 'D', 'IY0']],
    ['myo', ['M', 'AY1', 'OW0']],
    ['peri', ['P', 'EH1', 'R', 'IY0']],
    ['hyper', ['HH', 'AY1', 'P', 'ER0']],
    ['hypo', ['HH', 'AY1', 'P', 'OW0']],
    ['anti', ['AE1', 'N', 'T', 'IY0']],
    ['auto', ['AO1', 'T', 'OW0']],
    ['bio', ['B', 'AY1', 'OW0']],
    ['echo', ['EH1', 'K', 'OW0']],
    ['endo', ['EH1', 'N', 'D', 'OW0']],
    ['epi', ['EH1', 'P', 'IY0']],
    ['extra', ['EH1', 'K', 'S', 'T', 'R', 'AH0']],
    ['intra', ['IH1', 'N', 'T', 'R', 'AH0']],
    ['inter', ['IH1', 'N', 'T', 'ER0']],
    ['supra', ['S', 'UW1', 'P', 'R', 'AH0']],
    ['trans', ['T', 'R', 'AE1', 'N', 'Z']],
    ['ultra', ['AH1', 'L', 'T', 'R', 'AH0']],
    ['semi', ['S', 'EH1', 'M', 'IY0']],
    ['mono', ['M', 'AA1', 'N', 'OW0']],
    ['poly', ['P', 'AA1', 'L', 'IY0']],
    ['macro', ['M', 'AE1', 'K', 'R', 'OW0']],
    ['micro', ['M', 'AY1', 'K', 'R', 'OW0']],
    ['multi', ['M', 'AH1', 'L', 'T', 'IY0']],
    ['uni', ['Y', 'UW1', 'N', 'IY0']],
    ['dys', ['D', 'IH1', 'S']],
    ['pre', ['P', 'R', 'IY1']],
    ['post', ['P', 'OW1', 'S', 'T']],
    ['sub', ['S', 'AH1', 'B']],
    ['co', ['K', 'OW0']],
    ['de', ['D', 'IY0']],
    ['re', ['R', 'IY0']],
    ['un', ['AH0', 'N']],
    ['in', ['IH0', 'N']],
    ['im', ['IH0', 'M']],
    ['bi', ['B', 'AY1']],
    ['tri', ['T', 'R', 'AY1']],
  ].sort((a, b) => b[0].length - a[0].length);
  const fallbackSuffixes = [
    ['sclerosis', ['S', 'K', 'L', 'AH0', 'R', 'OW1', 'S', 'IH0', 'S']],
    ['centesis', ['S', 'EH0', 'N', 'T', 'IY1', 'S', 'IH0', 'S']],
    ['ography', ['AA1', 'G', 'R', 'AH0', 'F', 'IY0']],
    ['ologist', ['AA1', 'L', 'AH0', 'D', 'ZH', 'IH0', 'S', 'T']],
    ['ization', ['AH0', 'Z', 'EY1', 'SH', 'AH0', 'N']],
    ['ectomy', ['EH1', 'K', 'T', 'AH0', 'M', 'IY0']],
    ['ostomy', ['AA1', 'S', 'T', 'AH0', 'M', 'IY0']],
    ['otomy', ['AA1', 'T', 'AH0', 'M', 'IY0']],
    ['plasty', ['P', 'L', 'AE1', 'S', 'T', 'IY0']],
    ['graphy', ['G', 'R', 'AH0', 'F', 'IY0']],
    ['ogram', ['AH0', 'G', 'R', 'AE1', 'M']],
    ['scopy', ['S', 'K', 'OW1', 'P', 'IY0']],
    ['ology', ['AA1', 'L', 'AH0', 'D', 'ZH', 'IY0']],
    ['iasis', ['AY1', 'AH0', 'S', 'IH0', 'S']],
    ['paresis', ['P', 'AH0', 'R', 'IY1', 'S', 'IH0', 'S']],
    ['ptosis', ['T', 'OW1', 'S', 'IH0', 'S']],
    ['stenosis', ['S', 'T', 'AH0', 'N', 'OW1', 'S', 'IH0', 'S']],
    ['tripsy', ['T', 'R', 'IH1', 'P', 'S', 'IY0']],
    ['megaly', ['M', 'EH1', 'G', 'AH0', 'L', 'IY0']],
    ['phagia', ['F', 'EY1', 'D', 'ZH', 'IY0', 'AH0']],
    ['phasia', ['F', 'EY1', 'ZH', 'AH0']],
    ['plegia', ['P', 'L', 'IY1', 'D', 'ZH', 'IY0', 'AH0']],
    ['trophy', ['T', 'R', 'OW1', 'F', 'IY0']],
    ['tropic', ['T', 'R', 'OW1', 'P', 'IH0', 'K']],
    ['genic', ['D', 'ZH', 'EH1', 'N', 'IH0', 'K']],
    ['cytic', ['S', 'IH1', 'T', 'IH0', 'K']],
    ['pathy', ['P', 'AE1', 'TH', 'IY0']],
    ['emia', ['IY1', 'M', 'IY0', 'AH0']],
    ['emic', ['IY1', 'M', 'IH0', 'K']],
    ['uria', ['Y', 'UH1', 'R', 'IY0', 'AH0']],
    ['itis', ['AY1', 'T', 'IH0', 'S']],
    ['osis', ['OW1', 'S', 'IH0', 'S']],
    ['esis', ['EH1', 'S', 'IH0', 'S']],
    ['cele', ['S', 'IY1', 'L']],
    ['rrhea', ['R', 'IY1', 'AH0']],
    ['pnea', ['P', 'N', 'IY1', 'AH0']],
    ['pexy', ['P', 'EH1', 'K', 'S', 'IY0']],
    ['desis', ['D', 'IY1', 'S', 'IH0', 'S']],
    ['lysis', ['L', 'AY1', 'S', 'IH0', 'S']],
    ['cyte', ['S', 'AY1', 'T']],
    ['oma', ['OW1', 'M', 'AH0']],
    ['omas', ['OW1', 'M', 'AH0', 'Z']],
    ['omata', ['OW1', 'M', 'AH0', 'T', 'AH0']],
    ['tion', ['SH', 'AH0', 'N']],
    ['sion', ['ZH', 'AH0', 'N']],
    ['able', ['AH0', 'B', 'AH0', 'L']],
    ['ible', ['AH0', 'B', 'AH0', 'L']],
    ['ment', ['M', 'AH0', 'N', 'T']],
    ['ness', ['N', 'AH0', 'S']],
    ['less', ['L', 'AH0', 'S']],
    ['ful', ['F', 'AH0', 'L']],
    ['ism', ['IH0', 'Z', 'AH0', 'M']],
    ['ist', ['IH0', 'S', 'T']],
    ['ity', ['IH1', 'T', 'IY0']],
    ['ary', ['EH2', 'R', 'IY0']],
    ['ive', ['IH0', 'V']],
    ['ize', ['AY1', 'Z']],
    ['oid', ['OY1', 'D']],
    ['ous', ['AH0', 'S']],
    ['ic', ['IH1', 'K']],
    ['al', ['AH0', 'L']],
    ['ly', ['L', 'IY0']],
  ].sort((a, b) => b[0].length - a[0].length);
  const fallbackPrefixMap = new Map(fallbackPrefixes);
  const fallbackSuffixMap = new Map(fallbackSuffixes);
  const spokenAcronyms = new Set([
    'aids', 'sars', 'covid', 'cabg', 'mrsa', 'nasa', 'noaa', 'nato', 'fema',
    'sam', 'bam', 'bed', 'star', 'cram', 'kegg', 'umap', 'gwas', 'myc', 'pten',
    'kras', 'braf', 'rnaseq', 'scrnaseq', 'atacseq', 'chipseq', 'msigdb',
  ]);
  const g2pPatterns = [
    ['tion', ['SH', 'AH0', 'N']], ['sion', ['ZH', 'AH0', 'N']],
    ['cious', ['SH', 'AH0', 'S']], ['tious', ['SH', 'AH0', 'S']],
    ['ture', ['CH', 'ER0']], ['sure', ['ZH', 'ER0']],
    ['eigh', ['EY1']], ['igh', ['AY1']], ['ough', ['AO1']], ['augh', ['AO1']],
    ['air', ['EH1', 'R']], ['ear', ['IH1', 'R']], ['eer', ['IH1', 'R']], ['ure', ['Y', 'UH1', 'R']],
    ['sch', ['S', 'K']], ['tch', ['CH']], ['ph', ['F']], ['sh', ['SH']],
    ['th', ['TH']], ['ch', ['CH']], ['wh', ['W']], ['ck', ['K']],
    ['qu', ['K', 'W']], ['ng', ['NG']],
    ['oo', ['UW1']], ['ee', ['IY1']], ['ea', ['IY1']], ['ai', ['EY1']],
    ['ay', ['EY1']], ['oa', ['OW1']], ['ow', ['OW1']], ['ou', ['AW1']],
    ['oi', ['OY1']], ['oy', ['OY1']], ['au', ['AO1']], ['aw', ['AO1']],
    ['ie', ['IY1']], ['ei', ['EY1']], ['ue', ['UW1']], ['ew', ['UW1']],
    ['ar', ['AA1', 'R']], ['or', ['AO1', 'R']], ['er', ['ER0']],
    ['ir', ['ER0']], ['ur', ['ER0']],
  ].sort((a, b) => b[0].length - a[0].length);

  function normalizeFallbackStress(phones) {
    const indices = phones.map((phone, index) => vowels[symbol(phone)] ? index : -1).filter(index => index >= 0);
    if (!indices.length) return phones;
    const target = indices.length >= 3 ? indices[indices.length - 3] : indices[0];
    return phones.map((phone, index) => vowels[symbol(phone)]
      ? phone.replace(/[012]$/, index === target ? '1' : '0') : phone);
  }

  function mergeFallbackPhones(parts) {
    let phones = parts.flat();
    const primary = phones.map((phone, index) => phone.endsWith('1') ? index : -1).filter(index => index >= 0);
    if (!primary.length) return normalizeFallbackStress(phones);
    const keep = primary[primary.length - 1];
    return phones.map((phone, index) => phone.endsWith('1') && index !== keep
      ? `${phone.slice(0, -1)}2` : phone);
  }

  function pluralMorpheme(part, depth, dictionary) {
    let base;
    if (part.endsWith('ies') && part.length > 4) base = `${part.slice(0, -3)}y`;
    else if (part.endsWith('es') && part.length > 3) base = part.slice(0, -2);
    else if (part.endsWith('s') && !part.endsWith('ss') && part.length > 3) base = part.slice(0, -1);
    else return null;
    const rest = analyzeMorpheme(base, depth + 1, dictionary);
    if (!rest) return null;
    const flat = rest.flat();
    const last = symbol(flat[flat.length - 1]);
    const sibilant = /^(S|Z|SH|ZH|CH|JH)$/.test(last);
    const voiceless = /^(P|T|K|F|TH)$/.test(last);
    if (part.endsWith('ies')) return [...rest, ['Z']];
    return [...rest, sibilant ? ['IH0', 'Z'] : voiceless ? ['S'] : ['Z']];
  }

  function analyzeMorpheme(part, depth, dictionary) {
    if (depth > 4 || part.length < 2) return null;
    if (dictionary.has(part)) return [dictionary.get(part)];
    if (fallbackWords[part]) return [fallbackWords[part]];
    const plural = pluralMorpheme(part, depth, dictionary);
    if (plural) return plural;
    for (const [prefix, phones] of fallbackPrefixes) {
      if (!part.startsWith(prefix) || part.length - prefix.length < 3) continue;
      const rest = analyzeMorpheme(part.slice(prefix.length), depth + 1, dictionary);
      if (rest) return [phones, ...rest];
    }
    for (const [suffix, phones] of fallbackSuffixes) {
      if (!part.endsWith(suffix) || part.length - suffix.length < 2) continue;
      const rest = analyzeMorpheme(part.slice(0, -suffix.length), depth + 1, dictionary);
      if (rest) return [...rest, phones];
    }
    if (fallbackPrefixMap.has(part)) return [fallbackPrefixMap.get(part)];
    if (fallbackSuffixMap.has(part)) return [fallbackSuffixMap.get(part)];
    return null;
  }

  function letterPhones(character, next, final) {
    if (character === 'a') return final ? ['AH0'] : ['AE0'];
    if (character === 'e') return final ? [] : ['EH0'];
    if (character === 'i') return final ? ['IY0'] : ['IH0'];
    if (character === 'o') return final ? ['OW0'] : ['AA0'];
    if (character === 'u') return final ? ['UW0'] : ['AH0'];
    if (character === 'y') return final ? ['IY0'] : ['IH0'];
    if (character === 'c') return /[eiy]/.test(next) ? ['S'] : ['K'];
    if (character === 'g') return /[eiy]/.test(next) ? ['JH'] : ['G'];
    if (character === 'x') return ['K', 'S'];
    return {
      b: ['B'], d: ['D'], f: ['F'], h: ['HH'], j: ['JH'], k: ['K'], l: ['L'],
      m: ['M'], n: ['N'], p: ['P'], q: ['K'], r: ['R'], s: ['S'], t: ['T'],
      v: ['V'], w: ['W'], z: ['Z'],
    }[character] || [];
  }

  function spellReading(word) {
    const phones = [];
    let index = 0;
    while (index < word.length) {
      let matched = false;
      for (const [pattern, values] of g2pPatterns) {
        if (!word.startsWith(pattern, index)) continue;
        phones.push(...values);
        index += pattern.length;
        matched = true;
        break;
      }
      if (matched) continue;
      const character = word[index];
      if (character >= '0' && character <= '9') {
        phones.push(...({
          0: ['Z', 'IH1', 'R', 'OW0'], 1: ['W', 'AH1', 'N'], 2: ['T', 'UW1'],
          3: ['TH', 'R', 'IY1'], 4: ['F', 'AO1', 'R'], 5: ['F', 'AY1', 'V'],
          6: ['S', 'IH1', 'K', 'S'], 7: ['S', 'EH1', 'V', 'AH0', 'N'],
          8: ['EY1', 'T'], 9: ['N', 'AY1', 'N'],
        }[character] || []));
        index += 1;
        continue;
      }
      if (character === 'e' && index === word.length - 1 && word.length > 3) {
        index += 1;
        continue;
      }
      phones.push(...letterPhones(character, word[index + 1] || '', index === word.length - 1));
      index += 1;
    }
    if (!phones.length) return null;
    if (!phones.some(phone => vowels[symbol(phone)])) phones.push('AH0');
    return normalizeFallbackStress(phones);
  }

  function fallbackReading(word, dictionary) {
    if (!/^[a-z][a-z0-9]*$/.test(word)) return null;
    if (fallbackWords[word]) return { phones: fallbackWords[word].slice(), note: fallbackNote, source: 'whole' };
    if (MedicalLexicon && Object.prototype.hasOwnProperty.call(MedicalLexicon, word)) {
      return { phones: MedicalLexicon[word].slice(), note: externalNote, source: 'external' };
    }
    if (BioLexicon && Object.prototype.hasOwnProperty.call(BioLexicon, word)) {
      return { phones: BioLexicon[word].slice(), note: bioNote, source: 'external-bio' };
    }
    if (DomainLexicon && Object.prototype.hasOwnProperty.call(DomainLexicon, word)) {
      return { phones: DomainLexicon[word].slice(), note: domainNote, source: 'external-domain' };
    }
    if (TechLexicon && Object.prototype.hasOwnProperty.call(TechLexicon, word)) {
      return { phones: TechLexicon[word].slice(), note: techNote, source: 'external-tech' };
    }
    if (OpenEPDGeneral && Object.prototype.hasOwnProperty.call(OpenEPDGeneral, word)) {
      return { phones: OpenEPDGeneral[word].slice(), note: generalNote, source: 'external-general' };
    }
    const parts = analyzeMorpheme(word, 0, dictionary);
    if (parts) return { phones: mergeFallbackPhones(parts), note: fallbackNote, source: 'morpheme' };
    const spelled = spellReading(word);
    return spelled ? { phones: spelled, note: fallbackNote, source: 'spelling' } : null;
  }

  function readingWords(text, dictionary, references = {}, mnemonics = {}, guideForWord, customWords = {}) {
    const pieces = Array.from(text.matchAll(/[^\sA-Za-z0-9]*((?:[A-Z]\.){2,}|[A-Za-z]+[0-9][A-Za-z0-9]*|[A-Za-z]+(?:['’][A-Za-z]+)*|\d{1,3}(?:,\d{3})+(?:\.\d+)?(?:st|nd|rd|th)?%?|\d+(?:\.\d+)?(?:st|nd|rd|th)?%?)[^\sA-Za-z0-9]*|\S+/g));
    const words = pieces.map(piece => lower(piece[1] || ''));
    return pieces.map((piece, index) => {
      const display = piece[0];
      const word = words[index];
      const custom = customWords && Object.prototype.hasOwnProperty.call(customWords, word) ? customWords[word] : undefined;
      if (custom && Array.isArray(custom.phones) && custom.phones.length) {
        const ipa = custom.ipa || toIpa(custom.phones);
        const soundGuide = !custom.cue && guideForWord ? guideForWord(syllables(custom.phones), word) : undefined;
        if (soundGuide) {
          for (const beat of soundGuide) beat.ipa = toIpa(beat.parts.flatMap(part => part.phones));
        }
        return {
          display,
          speech: custom.speech || piece[1] || '',
          ipa,
          phones: custom.phones.slice(),
          mnemonic: custom.cue || '',
          mnemonicNote: custom.note || '',
          soundGuide,
          guideCoverage: custom.cue ? 'reviewed' : soundGuide && soundGuide.length ? 'full' : 'none',
          guideSource: custom.cue ? 'reviewed' : soundGuide && soundGuide.length ? 'generated' : 'none',
          variants: [],
          note: custom.note || '我的词条：本地覆盖读音。',
          approximate: false,
          approximateSource: 'custom',
          custom: true,
        };
      }
      // In technical text a short all-caps token is usually an abbreviation
      // (CT, MRI, ICU), not the lowercase dictionary word ("ct" = court).
      // A hand-written cue means the lowercase word is intentional (READ).
      const hasCurated = Object.prototype.hasOwnProperty.call(mnemonics, word)
        || Object.prototype.hasOwnProperty.call(references, word);
      const hasLexicon = (MedicalLexicon && Object.prototype.hasOwnProperty.call(MedicalLexicon, word))
        || (BioLexicon && Object.prototype.hasOwnProperty.call(BioLexicon, word))
        || (DomainLexicon && Object.prototype.hasOwnProperty.call(DomainLexicon, word))
        || (TechLexicon && Object.prototype.hasOwnProperty.call(TechLexicon, word))
        || (OpenEPDGeneral && Object.prototype.hasOwnProperty.call(OpenEPDGeneral, word));
      const mixedCaseAcronym = /[a-z]/.test(piece[1]) && /[A-Z]{2,}/.test(piece[1]) && !/[0-9]/.test(piece[1]);
      const acronym = !spokenAcronyms.has(word) && !hasCurated && !hasLexicon
        && (/^[A-Z]{2,4}$/.test(piece[1]) || mixedCaseAcronym);
      const reviewed = Object.prototype.hasOwnProperty.call(references, word)
        ? references[word].map(reading => reading.split(' ')) : [];
      const candidates = acronym ? [] : (reviewed.length ? reviewed : dictionaryReadings(word, dictionary));
      const context = acronym ? {} : contextualPronunciation(word, words, index, text, dictionary);
      const speech = context.speech || piece[1] || '';
      let guessed;
      let phones = context.phones || candidates[0];
      if (!phones && !acronym) {
        guessed = fallbackReading(word, dictionary);
        phones = guessed?.phones;
      }
      if (phones) {
        const ipa = toIpa(phones);
        const forms = Object.prototype.hasOwnProperty.call(mnemonics, word) ? mnemonics[word] : undefined;
        const entry = forms?.[ipa];
        const mnemonic = typeof entry?.cue === 'string' ? entry.cue.trim() : '';
        const mnemonicNote = mnemonic && typeof entry?.note === 'string' ? entry.note.trim() : '';
        const seen = new Set([ipa]);
        const variants = [];
        for (const reading of candidates) {
          const variant = toIpa(reading);
          if (seen.has(variant)) continue;
          seen.add(variant);
          variants.push({ ipa: variant });
          if (variants.length === 3) break;
        }
        const soundGuide = !mnemonic && guideForWord ? guideForWord(syllables(phones), word) : undefined;
        if (soundGuide) {
          for (const beat of soundGuide) {
            beat.ipa = toIpa(beat.parts.flatMap(part => part.phones));
          }
        }
        const covered = mnemonic ? 'reviewed' : soundGuide && soundGuide.length ? 'full' : 'none';
        const guideSource = mnemonic ? 'reviewed' : soundGuide && soundGuide.length ? 'generated' : 'none';
        const ambiguousSpeech = Boolean(context.ambiguousSpeech && candidates[0] && toIpa(candidates[0]) !== ipa);
        return { display, speech, ipa, phones: phones.slice(), mnemonic, mnemonicNote, soundGuide, guideCoverage: covered, guideSource, variants, note: context.note, ambiguousSpeech, approximate: Boolean(guessed), approximateSource: guessed?.source };
      }
      const spelled = acronym
        ? piece[1].toLowerCase().split('')
        : /^([a-z]\.){2,}$/.test(word) ? word.split('.').filter(Boolean) : asNumber(word);
      if (spelled.length && spelled.every(part => dictionary.has(part))) {
        const pronunciations = spelled.map(part => dictionary.get(part));
        const currency = /^\d/.test(word) && Object.keys(currencies).find(symbol => piece[0].includes(symbol));
        const currencyInfo = currency ? currencies[currency] : null;
        // A number is read as several English words; a Chinese near-sound for
        // each of them would be misleading, so only abbreviations get a guide.
        const soundGuide = !/^\d/.test(word) && guideForWord
          ? pronunciations.flatMap((phones, i) => guideForWord(syllables(phones), spelled[i])) : undefined;
        if (soundGuide) {
          for (const beat of soundGuide) {
            beat.ipa = toIpa(beat.parts.flatMap(part => part.phones));
          }
        }
        const covered = soundGuide && soundGuide.length ? 'full' : 'none';
        const speech = [spelled.join(' '), currencyInfo?.word].filter(Boolean).join(' ');
        const ipa = pronunciations.map(toIpa)
          .concat(currencyInfo ? [toIpa(currencyInfo.phones)] : []).join(' ');
        return { display, speech, ipa, phones: pronunciations.flat(), mnemonic: '', soundGuide, guideCoverage: covered, guideSource: soundGuide && soundGuide.length ? 'generated' : 'none' };
      }
      return { display, speech, ipa: '', mnemonic: '' };
    });
  }

  function nextNews(items, currentId, random = Math.random) {
    const choices = items.length > 1 ? items.filter(item => item.id !== currentId) : items;
    return choices[Math.floor(random() * choices.length)];
  }

  return { makeDictionary, splitReading, readingWords, nextNews, syllables, toIpa, ipaToPhones };
})();

if (typeof module !== 'undefined') module.exports = Reading;
