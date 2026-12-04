# Android 离线发音与中文近音资源

公开资源可为美式英语发音、普通话读音与近音匹配分别提供数据。在这次核查的项目中，未发现经过教学审校、可直接打包且广泛覆盖英语单词和短句的中文近音对照库。

## 数据与授权

| 资源 | 提供的数据 | 在 App 中的用途 |
| --- | --- | --- |
| [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) · [许可](https://raw.githubusercontent.com/cmusphinx/cmudict/master/LICENSE) | 北美英语单词到 ARPAbet 音素，标有主重音、次重音和非重读，部分词有多种读法。BSD-2-Clause 允许保留声明后随包分发。 | 沿用为英语发音底库，为中文近音提供实际发音依据。 |
| [BigCiDian](https://github.com/speechio/BigCiDian) · [构建脚本](https://raw.githubusercontent.com/speechio/BigCiDian/master/run.sh) | 将 CMUdict 0.7b 和 DaCiDian 的词条转到共用音素集后合并，英语归并时省略了重音数字。仓库根目录未找到独立的分发许可。 | 可参考双语音素归并思路。 |
| [THU-SPMI 中英词典资源](https://huggingface.co/datasets/THU-SPMI/Chinese-English-dictionary-resources) | 仓库标注 Apache-2.0，英语和中文各有独立词典与音素表，英语词表源于语音识别语料，收录了口语填充词等。 | 可交叉核对音素。词条需要按学习场景筛选。 |
| [pinyin-data](https://github.com/mozillazg/pinyin-data) · [phrase-pinyin-data](https://github.com/mozillazg/phrase-pinyin-data) | 单字或中文词组到拼音。两仓库均声明 MIT，并分别列出多项上游数据，其中 [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) 单独声明 CC BY-SA。 | 可核对单字读音和词组多音字。随 APK 分发前，按选用的数据文件核对上游声明。 |
| [Unicode Unihan `kMandarin`](https://www.unicode.org/reports/tr38/#kMandarin) · [许可](https://www.unicode.org/license.txt) | 常见普通话单字读音，有两个标注值时，第一个对应中国大陆读音。Unicode 数据许可允许附带版权及许可声明后分发。 | 从常用、易读的汉字中选编离线候选表，可追踪每条普通话读音。 |
| [PanPhon](https://github.com/dmort27/panphon#phonological-distance-calculations) | 用发音特征向量表示国际音标并计算距离，项目以 MIT 发布。 | 可在构建期比较候选读音，随包分发筛选结果。发音距离还需结合重音、音节、插音和漏音检查。 |

遇到发音库外的词，可评估 [g2p-en](https://github.com/Kyubyong/g2p) 一类英语字音推断工具。它使用 Python、NumPy 和 NLTK，并会下载部分数据。若接入离线 Android，需要预先打包模型与数据、移植运行方式，并标明词典外推断。美式试听可继续通过 Android TTS，离线性通过设备的美式音色和语音数据验证。 [Android TTS](https://developer.android.com/reference/android/speech/tts/TextToSpeech) · [离线音色判断](https://developer.android.com/reference/android/speech/tts/Voice#isNetworkConnectionRequired())

## App 的离线数据设计

英文条目保留美式音素、音节与重音。中文近音按音节记录「对应的英语音素」和「汉字近似」；审校层按完整 IPA 优先，自动转写兜底。中文没有的音（/θ ð v/、韵尾 /k t p/）用最接近的汉字音节近似，并在点词页保留 IPA、逐拍说明和原音。纯汉字近音对音的还原有限，短句需要区分单词单读与语流中的弱读、连读。

验证应覆盖相近元音（`ship` / `sheep`）、带 /r/ 的音节（`library`、`try` / `tree`）、尾辅音和同形异音词（`read`）。分别统计英文发音覆盖率、经过审校的中文提示覆盖率和自动提示覆盖率，方便追踪资源换代实际提升了哪些词与短句。

## 1.23 随包资源与覆盖

1.23 换掉了「113 音节 + 借英语词」的组合，改成一套能直接读出中文的近音资源：

- **417 个普通话音节**：`mandarin-syllables.json` 由 Unihan `kMandarin` 生成，按 GB2312/GBK 收录、`kHanyuPinlu` 读音频率、年级和笔画选常用简体字，常见转写音节使用人工选定字。生成脚本是 `tools/build-mandarin-syllables.py`。
- **英中音节转写**：`chinese-near-sound.js` 把英语音节的声母、韵母、鼻音韵尾和其余韵尾转成中文音节；辅音连缀拆成「布+雷」「斯+特+里」这样的可读音节，r/l/m 等韵尾在下一拍是元音时移到下一拍。`checking` → 切克 · 英，`library` → 莱 · 布雷 · 里，`Visitors` → 维兹 · 伊 · 特兹。
- **人工审校层**：`pronunciation-mnemonics.js` 按「小写拼写 + 完整 IPA」覆盖 309 个基础词和 77 条缩写或词典外形式（共 386 条），优先于自动转写。
- **词典外兜底层**：CMUdict 没有的词按「内置医学整词 → 328 条外部医学词表 → 医学词素 → 拼读规则」生成临时 IPA 和中文近音，结果标注为近似；不引入神经网络模型。
- **外部医学词表**：`medical-lexicon.js` 的 328 条药物/临床/解剖词来自 [Telnyx 医学发音词典](https://github.com/team-telnyx/medical-pronunciation-dictionary)，数据许可 CC BY 4.0；IPA 已转成 ARPAbet。它是外部 LLM 生成、未经临床审校的资料。
- **生信补表**：`bio-lexicon.js` 的 120 条生物信息工具/格式/数据库/统计/基因/机构词，项目整理、AI 辅助，未逐条审校。
- **多邻域补表**：`domain-lexicon.js` 的 61 条统计/ML、化学、湿实验、临床和构词族词，项目整理、AI 辅助，未逐条审校。
- **技术/开发者词表**：`tech-lexicon.js` 的 1,210 条来自 [say-it](https://github.com/anzy-renlab-ai/pronounce)，MIT 许可；覆盖云/DevOps、AI/ML、数据库、语言、产品/项目名，部分读法有争议。
- **OpenEPD 通用试点**：`openepd-general.js` 的 3,845 条来自 [OpenEPD](https://github.com/JackDanger/open-english-pronouncing-dictionary)，按 rarity 过滤、只取 Misaki/CMU 来源；数据为 CC-BY-SA 4.0。它补通用/专名/英式拼写，不是英式发音层。
- **语境层**：`reading-core.js` 决定 `read`、`record`、`live`、`use`、`close`、`the` 这一次读哪条音素串；`read` 和 `the` 的点读会播同音词，`record`、`live`、`use`、`close` 会标出点读可能与标音不同。

对 117,493 个仅含英文字母的基础词条做结构审计（`node tools/pronunciation-audit.cjs`，报告见 [pronunciation-coverage.md](pronunciation-coverage.md)）：

| 类别 | 词条数 |
| --- | ---: |
| 无元音音素，保留原词点读 | 8 |
| 人工审校中文近音（基础词） | 309 |
| 其中缩写/词典外形式 | 77 |
| 自动生成中文近音 | 117,180 |
| 生成失败 | 0 |
| 外部医学词表（非基础词） | 328 |
| 生信补充词表（非基础词） | 120 |
| 多邻域补充词表（非基础词） | 61 |
| 技术/开发者补充词表（非基础词） | 1,210 |
| OpenEPD 通用试点（非基础词） | 3,845 |

逐拍类型 `near` 共 289,273 拍；结构违例 0，失效手写读法键 0。审计逐词验证每一拍的 `parts` 拼起来等于切分的音素。

另有 300 条外部医学词和 40 条生信词作为 hold-out。医学基线：300/300 有 IPA/谐音，音素完全一致 27/300，主重音一致 225/300，平均 PER 26.5%；生信基线：40/40，完全一致 12/40，重音 17/40，平均 PER 23.6%。参考 IPA 来自外部/项目整理数据，含方言差异，不是临床或领域标准；报告见 [oov-eval.md](oov-eval.md) 和 [bio-oov-eval.md](bio-oov-eval.md)。

### 为什么没有直接引入外部谐音库

这次查到的公开资源仍然不能直接解决「每个英语音节给一个可读中文」：

- 英文助记数据集（如 [en-vocab-mnemonics](https://huggingface.co/datasets/chiffonng/en-vocab-mnemonics)）是英文联想，不是中文谐音。
- 中文谐音词表多见于教材、公众号和商业背单词产品，未找到可直接随包分发、覆盖广且许可清楚的版本。
- 学术上可用[英语—普通话音素匹配（PAMS）](https://dl.acm.org/doi/pdf/10.1145/1198296.1198298)一类方法生成候选，但仍需人工筛选，且不能解决中文没有的音位对立。

因此 1.23 的资源是项目内生成的：CMUdict 提供美式音素，Unihan 提供普通话音节和常用字，转写规则、词典外词素/拼读规则和 386 条审校提示由项目维护；外部/项目补表只补词典外的专业词，不参与中文谐音规则。它不依赖外部谐音词库，也不需要联网，更没有引入体积很大的 G2P 模型。

### 准确率边界

结构覆盖 100% 不等于音质 100%。自动转写能保证每一拍都有可读汉字，但长词、辅音连缀、专有名词和中文没有的音（/θ ð v/、韵尾 /k t p/）只能近似。`ship / sheep`、`full / fool`、`sleep / slip` 这类对立在中文里必然写成同一个音，必须靠 IPA 和点读示范。`read`、`record`、`live`、`use`、`close` 的语境读法也仍需人工听辨，尤其是点读整词与展示 IPA 不一致的情况。

词典外词（医学词、药名、人名）的 IPA 来自词素表或拼读规则，重音和个别音素可能不准；界面会标「词典外/近似」，以点读示范和系统发音为准。审计只覆盖 117,493 个 CMUdict 基础词，词典外词由医学段落和缩写测试单独覆盖。
