#!/usr/bin/env python3
"""Build a small, frequency-filtered OpenEPD pilot.

OpenEPD: https://github.com/JackDanger/open-english-pronouncing-dictionary
Compilation license: CC-BY-SA 4.0.

This pilot deliberately excludes WikiPron-only entries and keeps only words
whose selected IPA comes from Misaki or CMUdict. The word list/selection is
still derived from OpenEPD, so the output file is marked CC-BY-SA 4.0.

Usage:
  python tools/build-openepd-pilot.py "E:\\path\\to\\openepd.json"
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CMU = ROOT / 'android' / 'assets' / 'cmudict.dict'
OUT_JSON = ROOT / 'data' / 'openepd-pilot.json'
OUT_JS = ROOT / 'android' / 'assets' / 'openepd-general.js'
EXISTING = [
    ROOT / 'android' / 'assets' / 'medical-lexicon.js',
    ROOT / 'android' / 'assets' / 'bio-lexicon.js',
    ROOT / 'android' / 'assets' / 'domain-lexicon.js',
    ROOT / 'android' / 'assets' / 'tech-lexicon.js',
]
RARITY_MAX = 60000
STOP = {
    'haha', 'lmao', 'omg', 'cuz', 'bros', 'pics', 'prof', 'col', 'def', 'mins',
    'dem', 'gop', 'nsa', 'ep', 'fa', 'aa', 'af', 'nj', 'ch', 'ea', 'gf', 'vol',
    'didnt', 'doesnt', 'dont', 'couldnt', 'wouldnt', 'shouldnt', 'isnt', 'arent',
    'wasnt', 'werent', 'havent', 'hasnt', 'hadnt', 'wont', 'cant', 'youre',
    'theyre', 'weve', 'ive', 'im', 'hes', 'shes', 'thats', 'whats', 'lets',
    'covid', 'iso', 'refs', 'exp', 'aww',
    'nigga', 'niggas', 'nigger', 'niggers', 'fuck', 'fucking', 'shit', 'bitch',
}
SOURCE_ORDER = ['misaki_gold', 'misaki_silver', 'cmu', 'cmu2', 'cmu3']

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
    return set(json.loads(match.group(1)).keys()) if match else set()


def main():
    if len(sys.argv) < 2:
        raise SystemExit('usage: python tools/build-openepd-pilot.py <openepd.json>')
    source = Path(sys.argv[1])
    data = json.loads(source.read_text(encoding='utf-8'))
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

    candidates = []
    for word, entry in data.items():
        if not re.fullmatch(r'[a-z]{3,}', word) or word in skip or word in STOP:
            continue
        rarity = entry.get('rarity')
        if rarity is None or rarity > RARITY_MAX:
            continue
        ipa_map = entry.get('ipa', {})
        chosen = None
        for source_name in SOURCE_ORDER:
            if ipa_map.get(source_name):
                chosen = (source_name, ipa_map[source_name])
                break
        if not chosen:
            continue
        phones = convert(chosen[1])
        if not phones:
            continue
        candidates.append({
            'word': word, 'ipa': chosen[1], 'phones': phones,
            'rarity': rarity, 'source': chosen[0],
        })
    candidates.sort(key=lambda item: item['rarity'])
    selected = candidates[:5000]
    mapping = {item['word']: item['phones'] for item in selected}
    json_rows = [{key: item[key] for key in ('word', 'ipa', 'rarity', 'source')} for item in selected]
    OUT_JSON.write_text(json.dumps({
        'source': 'OpenEPD, https://github.com/JackDanger/open-english-pronouncing-dictionary',
        'license': 'CC-BY-SA 4.0 (compilation); selected IPA sources: Misaki Apache 2.0, CMUdict BSD-style, wordfreq MIT',
        'rarity_max': RARITY_MAX,
        'entries': json_rows,
    }, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    header = (
        '// Pilot general-English supplement derived from OpenEPD (CC-BY-SA 4.0).\n'
        '// https://github.com/JackDanger/open-english-pronouncing-dictionary\n'
        '// Selected IPA sources: Misaki (Apache 2.0), CMUdict (BSD-style); WikiPron-only entries excluded.\n'
        '// Frequency/rarity from wordfreq (MIT). This file is a CC-BY-SA 4.0 derivative.\n'
        '(function (root) {\n'
        '  const entries = '
    )
    body = json.dumps(mapping, ensure_ascii=False, indent=2)
    footer = (
        ';\n'
        '  root.OpenEPDGeneral = entries;\n'
        "  if (typeof module !== 'undefined') module.exports = entries;\n"
        '})(typeof window !== \'undefined\' ? window : globalThis);\n'
    )
    OUT_JS.write_text(header + body + footer, encoding='utf-8')
    print(f'selected={len(selected)} candidates={len(candidates)}')
    print('sources', dict(Counter(item['source'] for item in selected)))
    print('rarity', selected[0]['rarity'], '..', selected[-1]['rarity'])
    print('samples', [item['word'] for item in selected[:20]])
    print('wrote', OUT_JSON, OUT_JS)


if __name__ == '__main__':
    main()
