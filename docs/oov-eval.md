# 词典外词基线评测

评测集来自 [Telnyx medical-pronunciation-dictionary](https://github.com/team-telnyx/medical-pronunciation-dictionary) 的 966 条医学词，
按药物/临床/解剖分层抽取 300 条，**未加入**随包 `medical-lexicon.js`。
参考 IPA 由该数据集提供并转换成 ARPAbet；它是外部 LLM 生成、未经临床审校的资料，不是临床金标准。
本报告用于比较同一评测集上的策略变化，不应解读为临床或领域标准准确率。

## 总体

| 指标 | 结果 |
| --- | ---: |
| 词条 | 300 |
| 有 IPA | 300 / 300 |
| 有中文近音 | 300 / 300 |
| 音素序列完全一致（忽略重音） | 27 / 300 |
| 主重音位置一致 | 225 / 300 |
| 平均音素错误率（PER） | 26.5% |
| 中位音素错误率 | 25.0% |

## 分类

| 类别 | 词条 | 完全一致 | 重音一致 | 平均 PER |
| --- | ---: | ---: | ---: | ---: |
| drug | 120 | 5 | 88 | 26.7% |
| clinical | 100 | 9 | 75 | 27.4% |
| anatomical | 80 | 13 | 62 | 25.1% |

## 误差最大的词（供下一轮资源/模型决策）

| 词 | PER | 当前 IPA | 参考 IPA | 来源 |
| --- | ---: | --- | --- | --- |
| rugae | 83.3% | /ˈɹʌɡæ/ | /ˈrudiʒi/ | spelling |
| kupffer | 80.0% | /ˈkʌpffɚ/ | /ˈkʊfər/ | spelling |
| abiraterone | 70.0% | /æbɚˈætɚɑn/ | /əˈbɪr.ə.tə.roʊn/ | spelling |
| hyperesthesia | 63.6% | /hɪpɚɛsˈθɛsɪə/ | /ˌhaɪpərəsˈθiʒə/ | spelling |
| meninges | 62.5% | /ˈmɛnɪŋɛs/ | /məˈnɪndʒiːz/ | spelling |
| chorea | 60.0% | /ˈtʃɔɹi/ | /kəˈriə/ | spelling |
| hematochezia | 60.0% | /hɛmætɑˈtʃɛzɪə/ | /ˌhɛmətoʊˈkiʒə/ | spelling |
| plicae | 60.0% | /ˈplɪkæ/ | /ˈplaɪsi/ | spelling |

## 误差最小的词

| 词 | PER | 当前 IPA | 参考 IPA | 来源 |
| --- | ---: | --- | --- | --- |
| metformin | 0.0% | /ˈmɛtfɔɹmɪn/ | /mɛtˈfɔːrmɪn/ | spelling |
| cisplatin | 0.0% | /ˈsɪsplætɪn/ | /ˈsɪs.plæ.tɪn/ | spelling |
| phenytoin | 0.0% | /ˈfɛnɪtɔɪn/ | /ˈfɛn.ɪ.tɔɪn/ | spelling |
| ramipril | 0.0% | /ˈɹæmɪpɹɪl/ | /ræˈmɪ.prɪl/ | spelling |
| imatinib | 0.0% | /ɪˈmætɪnɪb/ | /ɪˈmæ.tɪ.nɪb/ | spelling |
| thromboembolism | 0.0% | /ˌθɹɑmboʊˈɛmbəˌlɪzəm/ | /ˌθrɑːmboʊˈɛmbəlɪzəm/ | whole |
| ptosis | 0.0% | /ˈtoʊsɪs/ | /ˈtoʊsɪs/ | morpheme |
| dystonia | 0.0% | /ˌdɪsˈtoʊniə/ | /dɪsˈtoʊniə/ | morpheme |

## 决策口径

- 这 300 条是 hold-out，不会因为加入 328 条补充词表而变准；它们用于判断剩余 fallback 的水平。
- 如果平均 PER 仍高，优先加发音类比或小型 G2P；如果主要错在重音，先补词表/重音规则。
- 外部词表的 328 条已进入 `medical-lexicon.js`，但它们本身也不是临床审校数据。
