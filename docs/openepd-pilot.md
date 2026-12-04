# OpenEPD 频率过滤试点

从 OpenEPD 281,502 条中，按 rarity ≤ 60,000、长度 ≥ 3、排除已有词典/补表和明显缩写/冒犯词后，选中 **3845 条**。
来源：misaki_gold 3124、misaki_silver 721。rarity 范围 8625–60000。

## 文件体积

- `openepd-general.js`：359.7 KB；
- APK：89,240,299 → **89,293,707 字节**，只增加 **53,408 字节（约 52 KB）**；
- 原始 `openepd.json` 29 MB，不随包。

## 抽样

| 词 | IPA | 中文近音 | rarity | 来源 |
| --- | --- | --- | ---: | --- |
| organised | /ˈɔɹɡənˌaɪzd/ | 奥尔 · 格 · 奈兹德 | 8625 | misaki_gold |
| offence | /əfˈɛns/ | 呃 · 芬斯 | 10144 | misaki_gold |
| midfielder | /mˌɪdfˈildəɹ/ | 米德 · 菲尔 · 达尔 | 11569 | misaki_gold |
| thrones | /θɹˈoʊnz/ | 斯罗恩兹 | 12516 | misaki_silver |
| brexit | /bɹˈɛɡzət/ | 布雷格 · 泽特 | 12554 | misaki_gold |
| avengers | /əvˈɛndʒəɹz/ | 呃 · 文 · 哲尔兹 | 12697 | misaki_silver |
| bayern | /bˈaɪəɹn/ | 拜 · 呃尔恩 | 13221 | misaki_gold |
| maths | /mˈæθs/ | 马斯斯 | 13294 | misaki_gold |
| jewellery | /dʒˈuəlɹi/ | 朱 · 呃尔 · 里 | 13483 | misaki_gold |
| flavour | /flˈeɪvəɹ/ | 弗雷 · 瓦尔 | 13620 | misaki_gold |
| councillor | /kˈaʊnsələɹ/ | 考恩 · 瑟 · 拉尔 | 14332 | misaki_gold |
| footballer | /fˈʊtbˌɔləɹ/ | 弗特 · 包 · 拉尔 | 14358 | misaki_gold |
| honours | /ˈɑnəɹz/ | 安 · 呃尔兹 | 15096 | misaki_silver |
| offences | /əfˈɛnsɪz/ | 呃 · 芬 · 希兹 | 15146 | misaki_silver |
| midfield | /mˌɪdfˈild/ | 米德 · 菲尔德 | 15719 | misaki_gold |
| swansea | /swˈɑnzi/ | 斯万 · 兹 | 15771 | misaki_gold |
| authorised | /ˈɔθəɹˌaɪzd/ | 奥斯 · 呃 · 莱兹德 | 15808 | misaki_gold |
| benghazi | /bɛnɡˈɑzi/ | 本 · 加兹 · 伊 | 16007 | misaki_gold |
| cis | /sˈɪs/ | 希斯 | 16222 | misaki_gold |
| ukip | /jˈukˌɪp/ | 尤 · 奇普 | 16576 | misaki_gold |
| aleppo | /əlˈɛpoʊ/ | 呃 · 雷普 · 欧 | 16795 | misaki_gold |
| colourful | /kˈʌləɹfəl/ | 卡 · 拉尔 · 法尔 | 17039 | misaki_gold |
| favoured | /fˈeɪvəɹd/ | 菲 · 瓦尔德 | 17071 | misaki_gold |
| tweeting | /twˈiɾɪŋ/ | 特维 · 汀 | 17421 | misaki_silver |
| favourable | /fˈeɪvəɹəbəl/ | 菲 · 瓦 · 拉 · 巴尔 | 17509 | misaki_gold |
| uefa | /juˈeɪfə/ | 尤 · 诶 · 法 | 17631 | misaki_gold |
| fam | /fˈæm/ | 法姆 | 17727 | misaki_gold |
| bruh | /bɹˈʌ/ | 布拉 | 17897 | misaki_gold |
| conor | /kˈɑnəɹ/ | 坎 · 呃尔 | 17913 | misaki_silver |
| fandom | /fˈændəm/ | 范 · 达姆 | 17945 | misaki_gold |

## 结构检查

- 有 IPA/中文近音：3845 / 3845；
- 多音节无主重音：0；
- 其他结构标记：0 条，明细在 CSV。

## 这轮检验的结论

- 频率过滤后只有 3,845 条进入 APK，APK 只增加约 **52 KB**，未出现 28 万条全量带来的体积问题；
- 内容以英式拼写、专名/地名、体育/新闻词为主，例如 organised、offence、midfielder、Brexit、Swansea；
- 它不是医学/生信领域词表，不能替代现有 1,719 条领域补表；
- 词表带 CC-BY-SA 4.0（OpenEPD 编译层），已隔离为单独文件和 NOTICE；
- 抽样里仍有缩写/专名/网络词边界情况，仍按“词典外/近似”处理。
- **体积检验通过，1.24 先保留试点**；如果更看重安装包极简，可以删掉该文件，回退这部分。

## 边界

- 只选 Misaki/CMU 来源的 IPA，排除 WikiPron-only，避免把最不可靠的抓取层带进来；
- 没有人工逐条审校 3,845 条；CSV 可用于抽查；
- 英式拼写仍用美音 IPA/TTS，不是英式发音层；
- 如果觉得专名/英式拼写价值不高，可以删掉 `openepd-general.js` 并回退 1.18。
