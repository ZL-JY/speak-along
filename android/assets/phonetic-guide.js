'use strict';

// Turns each spoken syllable into a Chinese near-sound. The old 1.7 layer
// borrowed English words ("check 去 k", "visit 第1拍") as hints; that path is
// gone. The only hint now is the reviewed Chinese cue in
// pronunciation-mnemonics.js or the generated Chinese near-sound here. IPA and
// word playback stay available for verification.
const PhoneticGuide = (() => {
  const NearSound = typeof module !== 'undefined'
    ? require('./chinese-near-sound.js')
    : ChineseNearSound;

  const isVowel = phone => /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)[012]$/.test(phone);

  function create(pinyin) {
    const nearSound = NearSound.create(pinyin);
    return (groups, word) => {
      const near = nearSound(groups);
      return groups.map((beat, position) => {
        if (!beat.some(isVowel)) return null;
        const text = near[position] || '';
        if (!text) return null;
        return {
          kind: 'near',
          text,
          coverage: 'full',
          stressed: beat.some(phone => phone.endsWith('1')),
          parts: [{ type: 'near', phones: beat.slice(), text }],
        };
      }).filter(Boolean);
    };
  }

  return { create };
})();

if (typeof module !== 'undefined') module.exports = PhoneticGuide;
