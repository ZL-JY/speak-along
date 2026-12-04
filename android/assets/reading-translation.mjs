const scheduledOpening = /\b(?:library|libraries|museums?|parks?)\s+(?:opens?|opened|will open)\s+(?:at|from|every|on weekdays?|on weekends?)\b/i;
const venueOpening = /((?:图书馆|博物馆|公园)[^，,。！？；;\n]{0,16}?)(?:开业|开张|开门|开始营业)/;
const chinesePunctuation = { ',': '，', ';': '；', ':': '：', '?': '？', '!': '！' };
const sentencePunctuation = { '.': '。', '?': '？', '!': '！' };

// The local OPUS model is small. For clinical text, replace a few high-value
// terms with simpler English before translation; the displayed source stays
// unchanged. This is a glossary, not a medical translator.
const medicalSimplifications = [
  [/\ban? pericardial effusion\b/gi, 'fluid around the heart'],
  [/\bpericardial effusion\b/gi, 'fluid around the heart'],
  [/\ban? (?:thromboembolism|thrombosis|embolism|embolus)\b/gi, 'a blood clot'],
  [/\ban? effusion\b/gi, 'fluid buildup'],
  [/\bmyocardial infarction\b/gi, 'heart attack'],
  [/\bechocardiograph(?:y|ies)\b/gi, 'heart ultrasound'],
  [/\bechocardiograms?\b/gi, 'heart ultrasound'],
  [/\bhyperlipidemias?\b/gi, 'high blood lipids'],
  [/\bcomorbidit(?:y|ies)\b/gi, 'other medical conditions'],
  [/\bthromboembolisms\b/gi, 'blood clots'],
  [/\bthromboembolism\b/gi, 'a blood clot'],
  [/\banticoagulation\b/gi, 'blood thinner treatment'],
  [/\batherosclerosis\b/gi, 'hardening of the arteries'],
  [/\bthrombosis\b/gi, 'a blood clot'],
  [/\bembolism\b/gi, 'a blood clot'],
  [/\bembolus\b/gi, 'a blood clot'],
  [/\bemboli\b/gi, 'blood clots'],
  [/\bischemi(?:a|c)\b/gi, 'reduced blood flow'],
  [/\barrhythmia\b/gi, 'irregular heartbeat'],
  [/\bfibrillation\b/gi, 'irregular heartbeat'],
  [/\bcardiomyopathy\b/gi, 'heart muscle disease'],
  [/\bpericarditis\b/gi, 'inflammation around the heart'],
  [/\bmyocarditis\b/gi, 'heart muscle inflammation'],
  [/\bendocarditis\b/gi, 'infection of the heart lining'],
  [/\bnephritis\b/gi, 'kidney inflammation'],
  [/\bregurgitation\b/gi, 'backflow'],
  [/\bstenosis\b/gi, 'narrowing'],
  [/\bhypertrophy\b/gi, 'enlargement'],
  [/\bedema\b/gi, 'swelling'],
  [/\bsepsis\b/gi, 'blood infection'],
  [/\bpneumonia\b/gi, 'lung infection'],
  [/\bhepatitis\b/gi, 'liver inflammation'],
  [/\bcarcinoma\b/gi, 'cancer'],
  [/\bmetastasis\b/gi, 'cancer spread'],
  [/\bbiopsy\b/gi, 'tissue sample'],
  [/\bdialysis\b/gi, 'kidney filtering treatment'],
  [/\bintubation\b/gi, 'breathing tube'],
  [/\bventilation\b/gi, 'breathing support'],
  [/\banalgesic\b/gi, 'pain medicine'],
  [/\bantibiotic\b/gi, 'infection medicine'],
  [/\bpericardial\b/gi, 'around the heart'],
  [/\beffusion\b/gi, 'fluid buildup'],
  [/\btachycardia\b/gi, 'fast heart rate'],
  [/\bdyspn(?:ea|oea)\b/gi, 'shortness of breath'],
  [/\bhypotension\b/gi, 'low blood pressure'],
  [/\bhypertension\b/gi, 'high blood pressure'],
];

export function simplifySource(sentence) {
  let text = sentence;
  for (const [pattern, replacement] of medicalSimplifications) text = text.replace(pattern, replacement);
  return text;
}

export function formatTranslation(sentence, output) {
  let text = output.trim();
  // The model is small; these are context fixes for common news-style
  // mistranslations, not a general replacement for a better model.
  if (/\bNASA\b/.test(sentence)) text = text.replace(/太空总署/g, '美国国家航空航天局');
  if (/\bspacecraft\b/i.test(sentence)) text = text.replace(/太空船/g, '航天器');
  if (/\bteam\b/i.test(sentence) && !/\b(?:film|movie|crew|shoot|documentary|television|TV)\b/i.test(sentence)) {
    text = text.replace(/摄制组/g, '团队');
  }
  if (/\bsurface\b/i.test(sentence)) text = text.replace(/地面/g, '表面');
  if (scheduledOpening.test(sentence)) text = text.replace(venueOpening, '$1开放');
  // Chinese does not use spaces between characters; the model occasionally
  // inserts them between clauses or after a numeral.
  text = text.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1');
  text = text.replace(/([\u3400-\u9fff])\s+(?=\d)|(\d)\s+(?=[\u3400-\u9fff])/g, (_, before, digit) => before || digit);
  text = text.replace(/([\u3400-\u9fff])([,;:!?])[ \t]*/g,
    (_, character, punctuation) => character + chinesePunctuation[punctuation]);
  // A missing comma before a coordinating conjunction reads as one long run.
  text = text.replace(/([\u3400-\u9fff])(所以|但是|然而|因此|不过|而且|并且)/g, '$1，$2');
  const ending = sentencePunctuation[sentence.replace(/["'”’)\]]+$/, '').slice(-1)];
  const visible = text.replace(/["'”’)\]]+$/, '');
  return text && ending && !/[。！？.!?…]$/.test(visible) ? text + ending : text;
}
