# 中文近音助记的资源、规则与验收

这份说明对应 1.23 的 `chinese-near-sound.js`、`phonetic-guide.js`、`pronunciation-mnemonics.js`、`mandarin-syllables.json` 和 `tools/pronunciation-audit.cjs`。

## 为什么换掉 1.7 的资源

1.7 只有 113 个普通话音节，而且把大部分英语音节交给「借一个英语词」「去掉一个音」「只对照元音」。这套东西能拼出参照，却拼不出可读的中文谐音：`checking` 变成 `check 去 k · sit 音`，`Visitors` 变成 `visit 第1拍 · zip 去 p · teacher 音`，用户无法照着念。

1.23 换成三层新资源，另加词典外兜底：

1. **完整普通话音节表**：Unihan 的 417 个去声调音节，每个音节选一个常用简体汉字。
2. **英语音节到中文音节的转写引擎**：按声母、韵母、韵尾和中辅音连缀生成一读就懂的中文近似，例如 `checking` → 切克 · 英，`library` → 莱 · 布雷 · 里，`Visitors` → 维兹 · 伊 · 特兹。
3. **人工审校层**：309 个基础词加 77 条缩写或词典外形式（共 386 条）按完整 IPA 覆盖，优先于自动转写；其余词自动兜底。

## 音节表

`tools/build-mandarin-syllables.py` 从 Unihan 17.0.0 生成 `android/assets/mandarin-syllables.json`：

- 按 `kMandarin` 取去声调读音，保留 `ü` 写作 `v`。
- 每个音节依次按 GB2312/GBK 收录、`kHanyuPinlu` 读音频率、`kGradeLevel`、笔画数排序。
- 常见转写音节（如 德、切、克、瑞、莱、雷、维、兹、诺）使用人工选定字，避免排名选出罕见字或繁体字。
- 共 417 个音节；少量只有生僻字的音节在引擎里被排除，让转写回退到可读的近邻音节。

## 转写规则

`chinese-near-sound.js` 的输入是 `reading-core.js` 切好的英语音节，输出是每个音节对应的中文串。

1. **声母**：单个辅音映射到最接近的拼音声母；`/k g h/` 在 /i ɪ/ 前转成 q/j/x（key→奇、give→吉、he→希），`/r/` 在音节开头转成 l（read→里、right→莱），`/θ ð v ʃ tʃ dʒ/` 用斯/兹/维/希/奇/吉等常用近似。
2. **韵母**：按英语元音选择拼音韵母；`/ɛ/` 优先 ei/e，`/æ/` 优先 a/an，`/ʌ/` 优先 a/en，`/i/` 优先 i/in/ing，`/u/` 优先 u/ou，双元音用 ai/ei/ao/ou 等。
3. **鼻音韵尾**：/n/、/ŋ/ 能合进韵母时合成 an/en/in/ang/eng/ing/ong；`/ŋk/`、`/nt/` 这类按中文习惯用 n 加一个收尾音节（think→辛克、tank→坦克）。
4. **其他韵尾**：/k t p b d g f v s z ʃ tʃ dʒ θ ð m l r/ 各用一个固定收尾字：克 特 普 布 德 格 弗 维 斯 兹 什 奇 吉 斯 兹 姆 尔。复数 /ts/ 走「茨」，/dz/ 走「兹」。
5. **辅音连缀**：前面的辅音各自成一个轻音节，最后一个辅音和元音合成主音节。`/br/` → 布+雷，`/tr/` → 特+里，`/str/` → 斯+特+里，`/pl/` → 普+莱。
6. **音节重组**：`story`、`borrow`、`happy`、`study` 这类词里，前一拍末尾的 r/l/m 或单个阻塞音会挪到后一拍的元音前，得到「斯托里」「巴罗」「哈皮」「斯塔迪」，而不是「斯陶尔·伊」。
7. **C+j**：`music` 的 /mju/ → 缪，`cute` 的 /kju/ → 丘。

这些规则只保证「能读、接近、每个音都有交代」，不保证音质等同真人示范。

## 人工审校层

`pronunciation-mnemonics.js` 的键是 App 实际显示的完整 IPA，例如：

- `checking`：`ˈtʃɛkɪŋ` → 切克 · 英
- `library`：`ˈlaɪbɹɛɹi` → 莱 · 布雷 · 里
- `Visitors`：`ˈvɪzɪtɚz` → 维兹 · 伊 · 特兹
- `read`：`ɹid` → 里德，`ɹɛd` → 雷德
- `record`：`ˈɹɛkɚd` → 雷克 · 德，`ɹɪˈkɔɹd` → 里 · 科德
- `use`：名词 `jus` → 尤斯，动词 `juz` → 尤兹
- `close`：形容词/副词 `kloʊs` → 克洛斯，动词 `kloʊz` → 克洛兹

命中审校层时，界面显示审校提示；否则显示自动转写。改切分或 IPA 格式后旧键会失配，`tools/pronunciation-audit.cjs` 会列出失效键。

## 显示

- 初阶：英文 + 中文近音 + 译文。
- 中阶：在中文近音上方加同字号美式 IPA。
- 高阶：英文 + 美式 IPA + 译文，隐藏中文近音。
- 点词：逐拍显示 `/IPA/` 和中文近音；自动转写的词会注明「自动生成」，并提示点原词听真实读音对照。

`·` 分拍，粗体标主重音。汉字不变调，忽略声调。

数字和缩写：千分位（`1,200`）、百分比（`2.5%`）、序数（`1st` / `20th`）和货币（`$1,200`）会先还原成英文数字词，再生成 IPA 和点读文本；数字本身不显示汉字近音，避免把 two/thousand 硬转成无意义汉字。`I'm`、`don't`、`they've` 等缩写有专门的审校提示。

## 词典外词

CMUdict 没有的词（医学词、药名、专有名词）不再留空，按以下顺序尝试：

1. 完整词典；
2. 内置医学整词：`echocardiography`、`hyperlipidemia`、`anticoagulation` 等；
3. 外部医学词表：328 条药物/临床/解剖词，来自 Telnyx 的 CC BY 4.0 数据，IPA 已转成 ARPAbet；LLM 生成、未经临床审校；
4. 生信补表：120 条工具/格式/数据库/统计/基因/机构词，项目整理、AI 辅助，未逐条审校；
5. 多邻域补表：61 条统计/ML、化学、湿实验、临床、构词族词，项目整理、AI 辅助，未逐条审校；
6. 技术/开发者词表：1,210 条云/DevOps、AI/ML、数据库、语言、产品/项目名，来自 say-it（MIT），部分读法有争议；
7. OpenEPD 通用试点：3,845 条频率过滤后的通用/专名/英式拼写词（CC-BY-SA 4.0），只补前面所有层都没有的词；
8. 医学词素表：常见前缀、后缀，例如 `echo + cardio + graphy`、`hyper + lipid + emia`、`thrombo + embolism`；
9. 拼读规则：按字母组合映射音素，默认把重音放在倒数第三拍；只用于最后兜底。

医学段落实例：

| 输入 | IPA | 中文近音 |
| --- | --- | --- |
| `echocardiography` | `/ˌɛkoʊˌkɑɹdiˈɑɡɹəfi/` | 诶科 · 卡尔迪 · 阿格勒菲 |
| `hyperlipidemia` | `/ˌhaɪpɚlɪpɪˈdimiə/` | 海珀 · 利皮 · 迪米亚 |
| `comorbidities` | `/ˌkoʊmɔɹˈbɪdətiz/` | 科莫 · 比迪 · 提兹 |
| `thromboembolism` | `/ˌθɹɑmboʊˈɛmbəˌlɪzəm/` | 斯罗姆 · 博 · 埃姆博利兹姆 |
| `anticoagulation` | `/ˌæntikoʊˌæɡjəˈleɪʃən/` | 安提科 · 阿格尤 · 莱申 |
| `pericardial effusion` | `/ˌpɛɹiˈkɑɹdiəl ɪˈfjuʒən/` | 佩里 · 卡尔迪尔 / 伊 · 弗尤 · 申 |

外部词表另留了 300 条 hold-out，当前 1.23 基线：

| 指标 | 结果 |
| --- | ---: |
| 有 IPA / 谐音 | 300 / 300 |
| 音素序列完全一致（忽略重音） | 27 / 300 |
| 主重音一致 | 225 / 300 |
| 平均 PER | 26.5% |

参考 IPA 来自外部 LLM 数据，含方言差异，不是临床金标准；这个数字只用于比较后续发音类比/G2P 是否真的改善。

生信方向另有 120 条补表（`bio-lexicon.js`）和 40 条 hold-out。当前生信基线：40/40 有 IPA/谐音，音素完全一致 12/40，主重音一致 17/40，平均 PER 23.6%；工具名和含数字/大小写的词仍是弱项。参考 IPA 是项目 AI 辅助整理，未逐条审校。报告见 [bio-oov-eval.md](bio-oov-eval.md)。

多邻域补表另有 61 条（`domain-lexicon.js`），覆盖 informatics/omics 构词族、`-ology`、`-ization`、`-ability`、measurement、stats/ML、chemistry、wet lab、clinical；审校清单见 [domain-review.md](domain-review.md)。

技术/开发者词表有 1,210 条（`tech-lexicon.js`），来源 [say-it](https://github.com/anzy-renlab-ai/pronounce)，MIT 许可；覆盖 kubectl、nginx、Kubernetes、JSON、SQL、GIF、OAuth、PostgreSQL 等。原表带 confidence，`contested` 读法在 [tech-review.md](tech-review.md) 列出。

OpenEPD 通用试点有 3,845 条（`openepd-general.js`），按词频/rarity 过滤，内容包括英式拼写、专名/地名和新闻词，例如 organised、offence、midfielder、Brexit、Swansea。它不替代领域词表，且仍是美音 IPA/TTS，不是英式发音层；来源/许可见 [openepd-pilot.md](openepd-pilot.md)。

两次简单发音类比都没有通过门槛：复合词拆分把医学重音从 225 降到 186；最近词整词复制把医学 PER 从 26.5% 升到 29.5%、生信从 23.6% 升到 27.2%。已回退，记录见 [analogy-experiment.md](analogy-experiment.md)。下一步必须做字母-音素对齐的类比或小型 G2P，且在 hold-out 上 PER/重音都不能低于基线。

词典外结果会标 `approximate`，点词说明写「词典外，按构词、词素或拼读规则推测」；实际音以点读示范和系统发音为准。这里没有引入神经网络模型：模型会让安装包增加几十 MB，而且药名、人名仍只能近似；词素、拼读表和外部词表都只有几十 KB。

短的全大写词按缩写处理：`CT`、`MRI`、`ECG`、`ICU`、`COPD` 逐字母读；`AIDS`、`SARS`、`COVID`、`CABG`、`MRSA` 按单词读；`mRNA`、`eGFR` 这类混合大小写按字母读。

## 语境选读与点读

`reading-core.js` 先按上下文决定用哪条音素串，再交给转写层：

- `read`：完成时、被动和过去语境读 /ɹɛd/；`will/can/did/to` 后读 /ɹid/；时间线索按 **read 所在分句** 判断，`I read every day, but I read that book last week.` 分别为 /ɹid/、/ɹɛd/；点读分别播 red/reed。
- `turtle`：第一拍 /tɝ/ 显示「特尔」，`note` 说明「尔」只提示卷舌、不单独成音节；通用 ER 拍也会补「尔」，避免把 r 化元音读成纯「特」。
- `record`：名词重音在前，动词重音在后；词形无法让 TTS 区分，动词读法标 `ambiguousSpeech`。
- `live`：居住读 /lɪv/，现场/直播读 /laɪv/；同样标歧义。
- `the`：元音音素前读 /ði/，点读播 thee；`the one` 读 /ðə/。

## 覆盖与验收

```powershell
node ./tools/pronunciation-audit.cjs            # 打印报告
node ./tools/pronunciation-audit.cjs --write    # 更新 docs/pronunciation-coverage.md
node --test ./tests/reading-check.cjs
node ./tests/browser-check.cjs --reader
```

1.23 的审计结果：

| 类别 | 词条数 |
| --- | ---: |
| 基础词条 | 117,493 |
| 无元音音素 | 8 |
| 人工审校中文近音（基础词） | 309 |
| 其中缩写/词典外形式 | 77 |
| 自动生成中文近音 | 117,180 |
| 生成失败 | 0 |

逐拍类型 `near` 共 289,273 拍；结构违例 0，失效手写键 0。手写条目共 386 条，其中 77 条是缩写、带标点或词典外形式，不计入 117,493 个基础词条。审计会逐词验证每一拍的 `parts` 拼起来等于切分的音素。

人工听辨仍应覆盖：

- 近音对：`ship / sheep`、`full / fool`、`sleep / slip`。
- 卷舌与连缀：`library`、`try / tree`、`country`、`carry / curry`。
- 收尾与弱读：`checking`、`Visitors`、`announcements`、`borrow`。
- 同形异读：`Have you read the book?`、`We record music every Friday.`、`a live show / I live here`、`We use it every day. / the use of data`、`Please close the door. / a close friend`。
- 整段：内置新闻和粘贴的多句英文，在初阶/中阶/高阶和飞行模式下各检查一次。

## 边界

- 中文没有 /θ ð v z ʒ/ 和韵尾 /k t p b d g/，只能用「斯、兹、维、克、特、普」等近似；这些字会多带一个元音。
- 中文不能区分 /iː/ 与 /ɪ/、/uː/ 与 /ʊ/、/æ/ 与 /e/ 等对立；`ship / sheep`、`full / fool`、`sleep / slip` 在汉字上必然相同，必须靠 IPA 和示范。
- 自动转写对专有名词、超长词和辅音堆叠可能生硬；这些词点开后可以看到真实 IPA 和逐拍中文近音。

## 新增或修改审校条目

1. 运行 `node ./tools/pronunciation-audit.cjs --json` 或看中阶界面，拿到 App 实际显示的完整 IPA。
2. 键必须逐字符一致，包括重音符号。
3. `cue` 用 `·` 分拍，按中文音节写；`note` 写口型、重音、连读或点读说明。
4. 跑 `node --test ./tests/reading-check.cjs`；测试会指出失效的 IPA 键。
5. 跑审计，确认结构违例和失效键都为 0。
