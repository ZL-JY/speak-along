#!/usr/bin/env python3
"""Build the multi-neighborhood domain lexicon.

The source terms cover several neighborhoods around bioinformatics:
informatics/omics suffixes, -ology, -ization, -ability, measurement,
statistics/ML, chemistry, wet lab and clinical vocabulary.

IPA is project-curated, AI-assisted, not verified by a linguist.
Existing CMU/medical/bio entries are skipped to avoid duplicate resources.
"""
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data' / 'domain-terms.json'
CMU = ROOT / 'android' / 'assets' / 'cmudict.dict'
OUT = ROOT / 'android' / 'assets' / 'domain-lexicon.js'
EXISTING = [
    ROOT / 'android' / 'assets' / 'medical-lexicon.js',
    ROOT / 'android' / 'assets' / 'bio-lexicon.js',
]

VOWELS = {
    'iː': 'IY', 'i': 'IY', 'ɪ': 'IH', 'e': 'EH', 'ɛ': 'EH', 'æ': 'AE',
    'ɑː': 'AA', 'ɑ': 'AA', 'ɒ': 'AA', 'ɔː': 'AO', 'ɔ': 'AO',
    'oʊ': 'OW', 'əʊ': 'OW', 'o': 'OW', 'uː': 'UW', 'u': 'UW', 'ʊ': 'UH',
    'ʌ': 'AH', 'ə': 'AH', 'ɜː': 'ER', 'ɜ': 'ER', 'ɝ': 'ER', 'ɚ': 'ER',
    'aɪ': 'AY', 'eɪ': 'EY', 'ɔɪ': 'OY', 'aʊ': 'AW',
    'ɪə': 'IH', 'eə': 'EH', 'ʊə': 'UH',
    'a': 'AE', 'ɐ': 'AH',
}
CONSONANTS = {
    'tʃ': 'CH', 'dʒ': 'JH', 'p': 'P', 'b': 'B', 't': 'T', 'd': 'D',
    'k': 'K', 'g': 'G', 'f': 'F', 'v': 'V', 'θ': 'TH', 'ð': 'DH',
    's': 'S', 'z': 'Z', 'ʃ': 'SH', 'ʒ': 'ZH', 'h': 'HH', 'm': 'M',
    'n': 'N', 'ŋ': 'NG', 'l': 'L', 'r': 'R', 'ɹ': 'R', 'j': 'Y', 'w': 'W',
}
TOKENS = sorted(list(VOWELS) + list(CONSONANTS), key=len, reverse=True)
VOWEL_SET = set(VOWELS.values())


def base(phone):
    return re.sub(r'[012]$', '', phone)


def convert(ipa):
    text = ipa.strip().strip('/[]').replace('ɡ', 'g').replace('ʤ', 'dʒ')
    text = text.replace('ʧ', 'tʃ').replace('ɹ', 'r')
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
        if char in '.· ' or char == 'ː':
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
    terms = json.loads(SOURCE.read_text(encoding='utf-8'))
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
    for term in terms:
        word = term.get('text', '').lower().strip()
        if not re.fullmatch(r'[a-z][a-z0-9]*', word) or len(word) < 3 or word in skip:
            continue
        phones = convert(term.get('ipa', ''))
        if phones:
            valid.setdefault(word, {
                'word': term['text'], 'key': word, 'ipa': term['ipa'],
                'phones': phones, 'category': term['category'],
            })

    mapping = {entry['key']: entry['phones'] for entry in valid.values()}
    header = (
        '// Project-curated multi-neighborhood vocabulary (AI-assisted, not externally verified).\n'
        '// Neighborhoods: informatics, omics, -ology, -ization, -ability, measurement,\n'
        '// statistics/ML, chemistry, wet lab, clinical.\n'
        '(function (root) {\n'
        '  const entries = '
    )
    body = json.dumps(mapping, ensure_ascii=False, indent=2)
    footer = (
        ';\n'
        '  root.DomainLexicon = entries;\n'
        "  if (typeof module !== 'undefined') module.exports = entries;\n"
        '})(typeof window !== \'undefined\' ? window : globalThis);\n'
    )
    OUT.write_text(header + body + footer, encoding='utf-8')
    print(f'valid={len(valid)}')
    print('categories', dict(Counter(entry['category'] for entry in valid.values())))
    print('wrote', OUT)


if __name__ == '__main__':
    main()
