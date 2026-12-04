#!/usr/bin/env python3
"""Build the developer/tech pronunciation supplement.

Source: anzy-renlab-ai/pronounce (say-it), MIT licensed.
https://github.com/anzy-renlab-ai/pronounce

Only single-token words with a primary IPA are kept. CMUdict and the
medical/bio/domain supplements win first; this file fills the tech OOV gap.
The source provides confidence labels and citations; the app still treats
every generated hint as approximate.
"""
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data' / 'tech-pronunciations.tsv'
CMU = ROOT / 'android' / 'assets' / 'cmudict.dict'
OUT = ROOT / 'android' / 'assets' / 'tech-lexicon.js'
EXISTING = [
    ROOT / 'android' / 'assets' / 'medical-lexicon.js',
    ROOT / 'android' / 'assets' / 'bio-lexicon.js',
    ROOT / 'android' / 'assets' / 'domain-lexicon.js',
]

VOWELS = {
    'iː': 'IY', 'i': 'IY', 'ɪ': 'IH', 'e': 'EH', 'ɛ': 'EH', 'æ': 'AE',
    'ɑː': 'AA', 'ɑ': 'AA', 'ɒ': 'AA', 'ɔː': 'AO', 'ɔ': 'AO',
    'oʊ': 'OW', 'əʊ': 'OW', 'o': 'OW', 'uː': 'UW', 'u': 'UW', 'ʊ': 'UH',
    'ʌ': 'AH', 'ə': 'AH', 'ɜː': 'ER', 'ɜ': 'ER', 'ɝ': 'ER', 'ɚ': 'ER',
    'aɪ': 'AY', 'eɪ': 'EY', 'ɔɪ': 'OY', 'aʊ': 'AW',
    'ɪə': 'IH', 'eə': 'EH', 'ʊə': 'UH',
    'a': 'AE', 'ɐ': 'AH', 'ɨ': 'IH', 'ʉ': 'UW', 'ɵ': 'OW',
    'ø': 'ER', 'y': 'IY', 'œ': 'EH',
}
CONSONANTS = {
    'tʃ': 'CH', 'dʒ': 'JH', 'p': 'P', 'b': 'B', 't': 'T', 'd': 'D',
    'k': 'K', 'g': 'G', 'f': 'F', 'v': 'V', 'θ': 'TH', 'ð': 'DH',
    's': 'S', 'z': 'Z', 'ʃ': 'SH', 'ʒ': 'ZH', 'h': 'HH', 'm': 'M',
    'n': 'N', 'ŋ': 'NG', 'l': 'L', 'ɫ': 'L', 'r': 'R', 'ɹ': 'R', 'j': 'Y', 'w': 'W',
    'ɾ': 'T', 'ɲ': 'N', 'ʎ': 'L', 'ç': 'HH', 'x': 'K', 'ɣ': 'G',
    'q': 'K', 'ɢ': 'G', 'ʙ': 'B', 'ʀ': 'R', 'ɱ': 'M', 'ɳ': 'N',
    'ɭ': 'L', 'ɻ': 'R', 'ɽ': 'R', 'ʈ': 'T', 'ɖ': 'D', 'ɟ': 'JH',
    'ɠ': 'G', 'ʄ': 'JH', 'ɬ': 'L', 'ɮ': 'L', 'ʍ': 'W', 'ɥ': 'Y',
    'ʜ': 'HH', 'ʢ': 'HH', 'ʡ': 'HH',
}
TOKENS = sorted(list(VOWELS) + list(CONSONANTS), key=len, reverse=True)
VOWEL_SET = set(VOWELS.values())


def base(phone):
    return re.sub(r'[012]$', '', phone)


def convert(ipa):
    text = ipa.strip().strip('/[]').replace('ɡ', 'g').replace('ʤ', 'dʒ')
    text = text.replace('ʧ', 'tʃ').replace('ɹ', 'r').replace('t͡ʃ', 'tʃ').replace('d͡ʒ', 'dʒ')
    text = text.replace(' ', '')
    phones = []
    pending = 0
    index = 0
    unknown = set()
    while index < len(text):
        char = text[index]
        if char in 'ˈˌ':
            pending = 1 if char == 'ˈ' else 2
            index += 1
            continue
        if char in '.·' or char == 'ː':
            index += 1
            continue
        for token in TOKENS:
            if not text.startswith(token, index):
                continue
            value = VOWELS.get(token) or CONSONANTS.get(token)
            if value in VOWEL_SET:
                phones.append(value + str(pending or 0))
                pending = 0
            else:
                phones.append(value)
            index += len(token)
            break
        else:
            unknown.add(char)
            index += 1
    if unknown:
        return None
    if not any(base(phone) in VOWEL_SET for phone in phones):
        return None
    return phones


def existing_keys(path):
    text = path.read_text(encoding='utf-8')
    match = re.search(r'const entries = (\{.*?\});', text, re.S)
    if not match:
        return set()
    return set(json.loads(match.group(1)).keys())


def main():
    cmu = set()
    for line in CMU.read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith(';;;'):
            continue
        word = re.sub(r'\(\d+\)$', '', line.split(' ')[0].lower())
        if re.fullmatch(r'[a-z]+', word):
            cmu.add(word)
    skip = set(cmu)
    for path in EXISTING:
        skip |= existing_keys(path)

    valid = {}
    confidence = Counter()
    categories = Counter()
    skipped = Counter()
    for line in SOURCE.read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        columns = line.split('\t')
        if len(columns) < 10:
            skipped['columns'] += 1
            continue
        word, ipa, category, level = columns[0].strip(), columns[1].strip(), columns[7].strip(), columns[8].strip()
        key = word.lower()
        if not re.fullmatch(r'[a-z][a-z0-9]*', key) or len(key) < 2:
            skipped['shape'] += 1
            continue
        if key in skip:
            skipped['known'] += 1
            continue
        phones = convert(ipa)
        if not phones:
            skipped['ipa'] += 1
            continue
        if key in valid:
            skipped['duplicate'] += 1
            continue
        valid[key] = phones
        confidence[level] += 1
        categories[category] += 1

    header = (
        '// Generated from anzy-renlab-ai/pronounce (say-it), MIT licensed.\n'
        '// https://github.com/anzy-renlab-ai/pronounce\n'
        '// Primary General American IPA converted to ARPAbet; source labels may be contested.\n'
        '(function (root) {\n'
        '  const entries = '
    )
    body = json.dumps(valid, ensure_ascii=False, indent=2)
    footer = (
        ';\n'
        '  root.TechLexicon = entries;\n'
        "  if (typeof module !== 'undefined') module.exports = entries;\n"
        '})(typeof window !== \'undefined\' ? window : globalThis);\n'
    )
    OUT.write_text(header + body + footer, encoding='utf-8')
    print(f'valid={len(valid)}')
    print('confidence', dict(confidence))
    print('categories', dict(categories))
    print('skipped', dict(skipped))
    print('wrote', OUT)


if __name__ == '__main__':
    main()
