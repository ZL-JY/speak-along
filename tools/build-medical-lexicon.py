#!/usr/bin/env python3
"""Build the medical OOV evaluation set and the supplementary lexicon.

Source:
  team-telnyx/medical-pronunciation-dictionary (data terms, CC BY 4.0)
  https://github.com/team-telnyx/medical-pronunciation-dictionary

The source IPA is converted to ARPAbet for this app. It is an external,
LLM-generated reference, not clinician-reviewed. This tool keeps 300 terms
out of the bundled lexicon so the fallback can be measured on unseen words.
"""
import json
import random
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data' / 'telnyx-terms.json'
CMU = ROOT / 'android' / 'assets' / 'cmudict.dict'
EVAL_OUT = ROOT / 'data' / 'oov-eval.json'
LEXICON_OUT = ROOT / 'android' / 'assets' / 'medical-lexicon.js'
SEED = 20261202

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
    terms = json.loads(SOURCE.read_text(encoding='utf-8'))
    cmu = set()
    for line in CMU.read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith(';;;'):
            continue
        word = re.sub(r'\(\d+\)$', '', line.split(' ')[0].lower())
        if re.fullmatch(r'[a-z]+', word):
            cmu.add(word)

    valid = {}
    for term in terms:
        if term.get('category') == 'acronym':
            continue
        word = term.get('text', '').lower().strip()
        if not re.fullmatch(r"[a-z][a-z'-]*", word) or len(word) < 3 or word in cmu:
            continue
        phones = convert(term.get('ipa', ''))
        if phones:
            valid.setdefault(word, {
                'word': word, 'ipa': term['ipa'], 'phones': phones,
                'category': term['category'],
            })

    groups = defaultdict(list)
    for entry in valid.values():
        groups[entry['category']].append(entry)
    rng = random.Random(SEED)
    for entries in groups.values():
        rng.shuffle(entries)

    targets = {'drug': 120, 'clinical': 100, 'anatomical': 80}
    evaluation = []
    for category, target in targets.items():
        evaluation.extend(groups[category][:target])
    held_out = {entry['word'] for entry in evaluation}
    supplement = [entry for entry in valid.values() if entry['word'] not in held_out]

    EVAL_OUT.write_text(json.dumps(evaluation, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    mapping = {entry['word']: entry['phones'] for entry in supplement}
    header = (
        '// Generated from team-telnyx/medical-pronunciation-dictionary (data CC BY 4.0).\n'
        '// https://github.com/team-telnyx/medical-pronunciation-dictionary\n'
        '// IPA converted to ARPAbet; external, LLM-generated, not clinician-reviewed.\n'
        '(function (root) {\n'
        '  const entries = '
    )
    body = json.dumps(mapping, ensure_ascii=False, indent=2)
    footer = (
        ';\n'
        '  root.MedicalLexicon = entries;\n'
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
