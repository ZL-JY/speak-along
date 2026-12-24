# Third-party notices / 第三方资源

The root [MIT License](LICENSE) applies to this project's original source code
and original documentation. It does **not** relicense third-party
dictionaries, models, runtimes, audio, or linked news content. Those components
remain under their own terms; the notices below and the files under
`android/assets/licenses/` are part of this project's attribution record.

| Component | Use | Terms / location |
| --- | --- | --- |
| CMU Pronouncing Dictionary | English pronunciation base | BSD-style terms in `android/assets/licenses/cmudict.txt` |
| Unicode Unihan Database 17.0.0 | 417 tone-stripped Mandarin readings | Unicode License in `android/assets/licenses/unicode.txt` |
| team-telnyx/medical-pronunciation-dictionary | external medical supplement (328 bundled + 300 evaluation terms; filtered/converted) | CC BY 4.0; see `android/assets/licenses/SOURCES.txt`; LLM-generated and not clinician-reviewed |
| anzy-renlab-ai/pronounce (say-it) | technology/developer supplement | MIT; `android/assets/licenses/pronounce-MIT.txt` |
| OpenEPD (frequency-filtered pilot) | general/proper-name supplement | CC-BY-SA 4.0; `android/assets/licenses/openepd-CC-BY-SA-NOTICE.txt` |
| Helsinki-NLP/OPUS-MT en-zh and Xenova ONNX conversion | local English-to-Chinese translation model | Apache License 2.0; `android/assets/licenses/transformers.js.txt` and `SOURCES.txt` |
| Transformers.js | local inference runtime | Apache License 2.0; `android/assets/licenses/transformers.js.txt` |
| ONNX Runtime Web | WebAssembly runtime bundled with Transformers.js | MIT; `android/assets/licenses/onnxruntime-LICENSE` |

## Additional notes

- **Lesson/book audio**: the 216 bundled MP3 clips were generated with a
  Microsoft Zira Windows SAPI voice. Their redistribution terms have not been
  independently cleared for a public store or commercial distribution. They are
  not relicensed by the root MIT License; confirm the applicable speech-output
  terms before redistributing them publicly.
- **News links and summaries** remain the property of their respective
  publishers. The optional online refresh uses the Spaceflight News API and
  only runs on an explicit user action. See `android/assets/reading-news.js`
  and `android/assets/licenses/SOURCES.txt`.
- **Project-curated data** (bioinformatics/domain starter lists and reviewed
  mnemonics) is covered by the project's MIT License to the extent the author
  can license it; it is approximate and not clinically or linguistically
  certified.
- This file is an attribution summary, not a substitute for reading the
  upstream license texts. If a third-party term is stricter than MIT, the
  stricter term applies to that component.
