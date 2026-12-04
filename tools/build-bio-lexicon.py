#!/usr/bin/env python3
"""Build the bioinformatics OOV evaluation set and supplement lexicon.

The pronunciations in data/bio-terms.json are project-curated, AI-assisted,
and have not been verified by a linguist. They are a first bioinformatics
tranche, not a clinical/industrial standard.
"""
import json
import random
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data' / 'bio-terms.json'
SOURCE_2 = ROOT / 'data' / 'bio-terms-2.json'
CMU = ROOT / 'android' / 'assets' / 'cmudict.dict'
EVAL_OUT = ROOT / 'data' / 'bio-oov.json'
LEXICON_OUT = ROOT / 'android' / 'assets' / 'bio-lexicon.js'
SEED = 20261213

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


def main():
    terms = json.loads(SOURCE.read_text(encoding='utf-8')) + json.loads(SOURCE_2.read_text(encoding='utf-8'))
    cmu = set()
    for line in CMU.read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith(';;;'):
            continue
        word = re.sub(r'\(\d+\)$', '', line.split(' ')[0].lower())
        if re.fullmatch(r'[a-z]+', word):
            cmu.add(word)

    valid = {}
    for term in terms:
        word = term.get('text', '').lower().strip()
        if not re.fullmatch(r'[a-z][a-z0-9]*', word) or len(word) < 3 or word in cmu:
            continue
        phones = convert(term.get('ipa', ''))
        if phones:
            valid.setdefault(word, {
                'word': term['text'], 'key': word, 'ipa': term['ipa'],
                'phones': phones, 'category': term['category'],
            })

    groups = defaultdict(list)
    for entry in valid.values():
        groups[entry['category']].append(entry)
    rng = random.Random(SEED)
    for entries in groups.values():
        rng.shuffle(entries)

    targets = {'general': 6, 'format': 6, 'tool': 16, 'database': 4, 'stats': 2, 'gene': 4, 'institution': 2}
    evaluation = []
    for category, target in targets.items():
        evaluation.extend(groups[category][:target])
    held_out = {entry['key'] for entry in evaluation}
    supplement = [entry for entry in valid.values() if entry['key'] not in held_out]

    EVAL_OUT.write_text(json.dumps(evaluation, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    mapping = {entry['key']: entry['phones'] for entry in supplement}
    header = (
        '// Project-curated bioinformatics pronunciations, AI-assisted, not externally verified.\n'
        '(function (root) {\n'
        '  const entries = '
    )
    body = json.dumps(mapping, ensure_ascii=False, indent=2)
    footer = (
        ';\n'
        '  root.BioLexicon = entries;\n'
        "  if (typeof module !== 'undefined') module.exports = entries;\n"
        '})(typeof window !== \'undefined\' ? window : globalThis);\n'
    )
    LEXICON_OUT.write_text(header + body + footer, encoding='utf-8')
    print(f'valid={len(valid)} eval={len(evaluation)} supplement={len(supplement)}')
    print('categories', dict(Counter(entry['category'] for entry in valid.values())))
    print('eval', dict(Counter(entry['category'] for entry in evaluation)))
    print('wrote', EVAL_OUT, 'and', LEXICON_OUT)


if __name__ == '__main__':
    main()
