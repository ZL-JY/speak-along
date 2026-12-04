# 医学词数据

## 来源

- `telnyx-terms.json`：从 [team-telnyx/medical-pronunciation-dictionary](https://github.com/team-telnyx/medical-pronunciation-dictionary) 的 `data/terms_master.json` 下载。
- 数据许可：CC BY 4.0，https://creativecommons.org/licenses/by/4.0/
- 该数据由 LLM 生成，仓库自己也注明**未经临床审校**，部分 IPA 已知有错误。它不是临床金标准。

## 本项目的修改

- 过滤 acronym、含空格的多词术语，以及 CMUdict 已覆盖的词；
- 把 IPA 转换成 ARPAbet；
- 分层抽取 300 条作为 hold-out：`oov-eval.json`；
- 剩余 328 条生成 `android/assets/medical-lexicon.js`，只用于词典外词；
- 没有把 hold-out 混进随包词表，便于之后比较发音类比或 G2P。

## 重新生成

```powershell
python tools/build-medical-lexicon.py
node tools/evaluate-oov.cjs --write
```

`oov-eval.md` 是 1.23 的基线：300/300 有 IPA/谐音，音素完全一致 27/300，主重音一致 225/300，平均 PER 26.5%。参考 IPA 来自外部数据，PER 含方言差异，不应解读为临床准确率。

## 生信方向

- `bio-terms.json`：项目整理的生物信息工具/格式/数据库/统计/基因/机构词，IPA 为 AI 辅助整理，未逐条审校；
- `bio-oov.json`：40 条 hold-out；
- `android/assets/bio-lexicon.js`：120 条随包补表；
- 生成：`python tools/build-bio-lexicon.py`；
- 评测：`node tools/evaluate-oov.cjs --bio --write`，报告 `docs/bio-oov-eval.md`；
- 当前生信基线：40/40 有 IPA/谐音，完全一致 12/40，重音一致 17/40，平均 PER 23.6%。

## 多邻域方向

- `domain-terms.json`：项目整理的统计/ML、化学、湿实验、临床、构词族词；
- `android/assets/domain-lexicon.js`：61 条随包补表；
- 生成：`python tools/build-domain-lexicon.py`；
- 审校：`node tools/review-domain.cjs`，报告 `docs/domain-review.md`，表 `data/domain-review.csv`；
- 多邻域表没有另设 hold-out，直接用于词典外兜底；全部标近似。

## 技术/开发者词表

- `tech-pronunciations.tsv`：来自 [anzy-renlab-ai/pronounce](https://github.com/anzy-renlab-ai/pronounce)，MIT 许可；
- `android/assets/tech-lexicon.js`：1,210 条随包补表；
- 生成：`python tools/build-tech-lexicon.py`；
- 审校：`node tools/review-tech.cjs`，报告 `docs/tech-review.md`，表 `data/tech-review.csv`；
- 原表带 confidence（community-consensus / creator-clarified / contested），contested 118 条需要按项目场景确认。

## OpenEPD 通用试点

- `openepd-pilot.json`：从 OpenEPD 281,502 条中按 rarity ≤ 60,000 过滤出的 3,845 条；
- `android/assets/openepd-general.js`：随包映射；
- 生成：`python tools/build-openepd-pilot.py <openepd.json>`；
- 审校/体积报告：`node tools/review-openepd.cjs`，报告 `docs/openepd-pilot.md`，表 `data/openepd-pilot.csv`；
- 许可：OpenEPD 编译层 CC-BY-SA 4.0；只选 Misaki/CMU 来源，WikiPron-only 排除；`licenses/openepd-CC-BY-SA-NOTICE.txt`。
- 它补的是通用/专名/英式拼写，不替代医学/生信/多邻域/技术词表，也不是英式发音层。
