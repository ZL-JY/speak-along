# 多邻域补词审校清单

本轮 61 条，全部随包；领域：informatics/omics、-ology、-ization、-ability、measurement、stats/ML、chemistry、wet lab、clinical。
置信度：高 16、中 25、低 20。结构标记：0。

## 检查项

- 每条是否有 IPA、中文近音、多音节主重音；
- 是否走了 `external-domain`，而不是拼读兜底；
- 按构词规律和工具名稳定性分高/中/低置信度；
- 没有做母语者/领域专家听辨。

## 需要优先确认

| 词 | IPA | 中文近音 | 类别 | 置信度 |
| --- | --- | --- | --- | --- |
| backpropagation | /ˌbæk.prɑ.pəˈɡeɪ.ʃən/ | 巴克 · 普拉 · 帕 · 盖 · 申 | stats-ml | low |
| cas9 | /ˈkæs.naɪn/ | 卡斯 · 奈恩 | wet-lab | low |
| catboost | /ˈkæt.buːst/ | 卡特 · 布斯特 | stats-ml | low |
| cheminformatics | /ˌkɛm.ɪn.fərˈmæt.ɪks/ | 科 · 民 · 法尔 · 马特 · 伊克斯 | informatics | low |
| chemoinformatics | /ˌkɛm.oʊ.ɪn.fərˈmæt.ɪks/ | 科 · 谋 · 因 · 法尔 · 马特 · 伊克斯 | informatics | low |
| crispr | /ˈkrɪs.pər/ | 克里斯 · 帕尔 | wet-lab | low |
| crossvalidation | /ˌkrɔsˌvæl.ɪˈdeɪ.ʃən/ | 克劳斯 · 瓦 · 里 · 戴 · 申 | stats-ml | low |
| cryoem | /ˌkraɪ.oʊ.iːˈɛm/ | 克莱 · 欧 · 伊 · 诶姆 | wet-lab | low |
| heteroscedasticity | /ˌhɛt.ə.roʊ.skə.dæsˈtɪs.ə.ti/ | 嘿特 · 呃 · 罗 · 斯科 · 达 · 斯提斯 · 呃 · 提 | stats-ml | low |
| homoscedasticity | /ˌhoʊ.moʊ.skə.dæsˈtɪs.ə.ti/ | 侯 · 谋 · 斯科 · 达 · 斯提斯 · 呃 · 提 | stats-ml | low |
| immunoinformatics | /ˌɪm.jə.noʊ.ɪn.fərˈmæt.ɪks/ | 伊姆 · 亚 · 诺 · 因 · 法尔 · 马特 · 伊克斯 | informatics | low |
| keras | /ˈkɛr.əs/ | 科 · 拉斯 | stats-ml | low |
| lightgbm | /ˈlaɪt.dʒiː.biː.ɛm/ | 莱特 · 吉 · 比 · 诶姆 | stats-ml | low |
| numpy | /ˈnʌm.paɪ/ | 纳姆 · 派 | stats-ml | low |
| pharmacoinformatics | /ˌfɑr.mə.koʊ.ɪn.fərˈmæt.ɪks/ | 法尔 · 马 · 寇 · 因 · 法尔 · 马特 · 伊克斯 | informatics | low |
| pytorch | /ˈpaɪ.tɔrtʃ/ | 派 · 陶尔奇 | stats-ml | low |
| scikit | /ˈsaɪ.kɪt/ | 赛 · 奇特 | stats-ml | low |
| sklearn | /ˌɛs.keɪˈlɜrn/ | 诶斯 · 凯 · 勒尔恩 | stats-ml | low |
| tensorflow | /ˈtɛn.sər.floʊ/ | 特恩 · 瑟尔 · 弗罗 | stats-ml | low |
| xgboost | /ˌɛks.dʒiːˈbuːst/ | 诶克斯 · 吉 · 布斯特 | stats-ml | low |
| aliquot | /ˈæl.ɪ.kwɑt/ | 阿 · 里 · 克瓦特 | wet-lab | medium |
| autocorrelation | /ˌɔː.toʊ.kɔr.əˈleɪ.ʃən/ | 奥特 · 欧 · 考 · 拉 · 雷 · 申 | stats-ml | medium |
| biometry | /baɪˈɑ.mə.tri/ | 拜 · 啊 · 马 · 特里 | measurement | medium |
| bootstrapping | /ˈbuːt.stræp.ɪŋ/ | 布特 · 斯特拉 · 平 | stats-ml | medium |
| centrifugation | /ˌsɛn.trɪ.fjəˈɡeɪ.ʃən/ | 森 · 特里 · 弗亚 · 盖 · 申 | measurement | medium |
| comorbidity | /ˌkoʊ.mɔrˈbɪd.ə.ti/ | 寇 · 毛尔 · 比德 · 呃 · 提 | clinical | medium |
| contraindication | /ˌkɑn.trə.ɪn.dɪˈkeɪ.ʃən/ | 坎 · 特拉 · 因 · 迪 · 凯 · 申 | clinical | medium |
| crossentropy | /ˌkrɔsˈɛn.trə.pi/ | 克劳斯 · 恩 · 特拉 · 皮 | stats-ml | medium |
| cytometry | /saɪˈtɑ.mə.tri/ | 赛 · 塔 · 马 · 特里 | measurement | medium |
| hyperparameter | /ˌhaɪ.pər.pəˈræm.ɪ.tər/ | 嗨 · 帕尔 · 帕 · 拉 · 米 · 塔尔 | stats-ml | medium |
| immunoprecipitation | /ˌɪm.jə.noʊ.prɪˌsɪp.ɪˈteɪ.ʃən/ | 伊姆 · 亚 · 诺 · 普里 · 希普 · 伊 · 泰 · 申 | wet-lab | medium |
| immunostaining | /ˌɪm.jə.noʊˈsteɪ.nɪŋ/ | 伊姆 · 亚 · 诺 · 斯泰 · 宁 | wet-lab | medium |
| multicollinearity | /ˌmʌl.ti.koʊ.lɪˈnɛr.ə.ti/ | 马尔 · 提 · 寇 · 里 · 内 · 拉 · 提 | stats-ml | medium |
| nephrology | /nəˈfrɑ.lə.dʒi/ | 纳 · 弗拉 · 拉 · 吉 | ology | medium |
| neurobiology | /ˌnʊr.oʊ.baɪˈɑ.lə.dʒi/ | 努 · 罗 · 拜 · 啊 · 拉 · 吉 | ology | medium |
| overfitting | /ˌoʊ.vərˈfɪt.ɪŋ/ | 欧 · 瓦尔 · 菲特 · 英 | stats-ml | medium |
| pharmacodynamics | /ˌfɑr.mə.koʊ.daɪˈnæm.ɪks/ | 法尔 · 马 · 寇 · 戴 · 纳 · 米克斯 | clinical | medium |
| pharmacokinetics | /ˌfɑr.mə.koʊ.kɪˈnɛt.ɪks/ | 法尔 · 马 · 寇 · 奇 · 内特 · 伊克斯 | clinical | medium |
| pharmacophore | /ˈfɑr.mə.kə.fɔr/ | 法尔 · 马 · 科 · 法尔 | chemistry | medium |
| softmax | /ˈsɔft.mæks/ | 扫弗特 · 马克斯 | stats-ml | medium |
| supernatant | /ˌsuː.pərˈneɪ.tənt/ | 苏 · 帕尔 · 奈 · 坦特 | wet-lab | medium |
| titration | /taɪˈtreɪ.ʃən/ | 泰 · 特雷 · 申 | wet-lab | medium |
| transduction | /trænsˈdʌk.ʃən/ | 特兰斯 · 达克 · 申 | wet-lab | medium |
| transfection | /trænsˈfɛk.ʃən/ | 特兰 · 斯菲克 · 申 | wet-lab | medium |
| underfitting | /ˌʌn.dərˈfɪt.ɪŋ/ | 恩 · 达尔 · 菲特 · 英 | stats-ml | medium |

## 边界

- 这些 IPA 是项目 AI 辅助整理，不是语言学家审校；
- 工具名以官方/组内读法为准；
- 完整表在 `data/domain-review.csv`，可直接修改后重跑 `tools/build-domain-lexicon.py`。
