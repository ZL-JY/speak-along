# 生信词典外词基线评测

评测集来自项目整理的 `data/bio-terms.json`，按类别分层抽取 40 条，**未加入**随包 `bio-lexicon.js`。
参考 IPA 是项目 AI 辅助整理的生信词表，未经语言学家或领域母语者逐条审校；它用于相对比较，不是标准答案。
本报告用于比较同一评测集上的策略变化，不应解读为临床或领域标准准确率。

## 总体

| 指标 | 结果 |
| --- | ---: |
| 词条 | 40 |
| 有 IPA | 40 / 40 |
| 有中文近音 | 40 / 40 |
| 音素序列完全一致（忽略重音） | 12 / 40 |
| 主重音位置一致 | 17 / 40 |
| 平均音素错误率（PER） | 23.6% |
| 中位音素错误率 | 25.0% |

## 分类

| 类别 | 词条 | 完全一致 | 重音一致 | 平均 PER |
| --- | ---: | ---: | ---: | ---: |
| general | 6 | 2 | 1 | 15.5% |
| format | 6 | 4 | 1 | 11.0% |
| tool | 16 | 3 | 10 | 30.6% |
| database | 4 | 2 | 3 | 11.3% |
| stats | 2 | 1 | 0 | 12.5% |
| gene | 4 | 0 | 1 | 30.9% |
| institution | 2 | 0 | 1 | 50.0% |

## 误差最大的词（供下一轮资源/模型决策）

| 词 | PER | 当前 IPA | 参考 IPA | 来源 |
| --- | ---: | --- | --- | --- |
| LIGER | 80.0% | /ˈlɪdʒɚ/ | /ˈlaɪ.ɡər/ | spelling |
| FUMA | 75.0% | /ɛf ju ɛm ə/ | /ˈfuː.mə/ | dictionary |
| iTOL | 75.0% | /aɪ ti oʊ ɛl/ | /ˈaɪ.tɔl/ | dictionary |
| TenXGenomics | 71.4% | /ti i ɛn ɛks dʒi i ɛn oʊ ɛm aɪ si ɛs/ | /tɛn ˈɛks dʒəˈnoʊ.mɪks/ | dictionary |
| RAxML | 62.5% | /ɑɹ ə ɛks ɛm ɛl/ | /ˈræk.səm.əl/ | dictionary |
| TP53 | 50.0% | /ˈtpfaɪvθɹi/ | /ˌtiː.piː.fɪf.tiˈθriː/ | spelling |
| RNAseq | 37.5% | /ˈɹnæsɛk/ | /ˌɑr.ɛnˈeɪ.sɛk/ | spelling |
| regenie | 33.3% | /ɹiˈdʒini/ | /ˈrɛdʒ.ə.ni/ | morpheme |

## 误差最小的词

| 词 | PER | 当前 IPA | 参考 IPA | 来源 |
| --- | ---: | --- | --- | --- |
| microbiome | 0.0% | /ˌmaɪkɹoʊˈbaɪˌoʊm/ | /ˌmaɪ.kroʊˈbaɪ.oʊm/ | morpheme |
| lipidomics | 0.0% | /lɪˈpɪdɑmɪks/ | /ˌlɪp.ɪˈdɑ.mɪks/ | spelling |
| GFF | 0.0% | /dʒi ɛf ɛf/ | /ˌdʒiː.ɛfˈɛf/ | dictionary |
| BCF | 0.0% | /bi si ɛf/ | /ˌbiː.siːˈɛf/ | dictionary |
| VCF | 0.0% | /vi si ɛf/ | /ˌviː.siːˈɛf/ | dictionary |
| GTF | 0.0% | /dʒi ti ɛf/ | /ˌdʒiː.tiːˈɛf/ | dictionary |
| BUSCO | 0.0% | /ˈbʌskoʊ/ | /ˈbʌs.koʊ/ | spelling |
| Bakta | 0.0% | /ˈbæktə/ | /ˈbæk.tə/ | spelling |

## 决策口径

- 这 40 条是生信 hold-out，不会因为加入 45 条生信补充词表而变准；它们用于判断剩余 fallback 的水平。
- 如果平均 PER 仍高，优先加发音类比或小型 G2P；如果主要错在重音，先补词表/重音规则。
- 45 条生信补表是项目 AI 辅助整理，尚未经过领域母语者逐条审校。
