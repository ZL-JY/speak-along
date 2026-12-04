# 生信补表审校清单

生信候选合并后 160 条：随包 120 条，hold-out 40 条。
置信度：高 29、中 105、低 26。

## 这次做了什么审校

- 检查每条是否有 IPA、中文近音；
- 检查多音节词是否有主重音；
- 检查随包词是否确实走了 `external-bio`（而不是拼读兜底）；
- 按类别和人工标记分高/中/低置信度；
- 没有做母语者/领域专家听辨，低置信度词需要你或组里同学校正。

结构标记：0 条，明细在 CSV 的 `structural_flags`。

## 低/中置信度（优先看）

| 词 | IPA | 当前中文近音 | 类别 | 置信度 | 状态 |
| --- | --- | --- | --- | --- | --- |
| CATH | /kæθ/ | 卡斯 | database | low | bundled |
| cBioPortal | /ˈsiː.baɪ.oʊ.pɔr.təl/ | 西拜欧波特尔 | database | low | bundled |
| CCLE | /ˌsiː.siː.ɛlˈiː/ | 西·西·艾利 | database | low | bundled |
| ChEMBL | /ˈkɛm.bəl/ | 凯姆博 | database | low | bundled |
| FUMA | /ˈfuː.mə/ | 法 · 马 | tool | low | holdout |
| GDSC | /ˌdʒiː.diː.ɛsˈsiː/ | 吉迪艾斯西 | database | low | bundled |
| GTEx | /ˈdʒiː.tɛks/ | 吉泰克斯 | database | low | bundled |
| Hifiasm | /ˈhaɪ.fi.æz.əm/ | 海菲阿泽姆 | tool | low | bundled |
| ImmuCellAI | /ɪˌmjuː.sɛlˈeɪ.aɪ/ | 伊缪塞尔艾 | tool | low | bundled |
| IQTREE | /ˌaɪ.kjuːˈtriː/ | 爱丘特里 | tool | low | bundled |
| iTOL | /ˈaɪ.tɔl/ | 伊特 · 啊尔 | tool | low | holdout |
| LIGER | /ˈlaɪ.ɡər/ | 里吉 · 尔 | tool | low | holdout |
| MCPcounter | /ˌɛm.siːˈpiː.kaʊn.tər/ | 艾姆西皮康特 | tool | low | bundled |
| MetaPhlAn | /ˌmɛt.əˈflæn/ | 梅特 · 阿 · 弗兰 | tool | low | holdout |
| MrBayes | /ˌmɪs.tərˈbeɪz/ | 米斯特贝兹 | tool | low | bundled |
| OrthoFinder | /ˈɔr.θoʊ.faɪn.dər/ | 奥索芬德 | tool | low | bundled |
| PAGA | /ˈpɑː.ɡə/ | 帕格 | tool | low | bundled |
| PCAWG | /ˈpiː.kɔɡ/ | 普考格 | database | low | holdout |
| Pfam | /fæm/ | 法姆 | database | low | bundled |
| QIIME2 | /ˈtʃaɪm tuː/ | 柴姆图 | tool | low | bundled |
| quanTIseq | /ˈkwɑn.ti.sɛk/ | 匡提塞克 | tool | low | bundled |
| RAxML | /ˈræk.səm.əl/ | 拉克斯姆尔 | tool | low | holdout |
| regenie | /ˈrɛdʒ.ə.ni/ | 里 · 吉 · 尼 | tool | low | holdout |
| SCOP | /skɑp/ | 斯科普 | database | low | bundled |
| TenXGenomics | /tɛn ˈɛks dʒəˈnoʊ.mɪks/ | 特恩克斯 · 杰恩 · 啊 · 米克斯 | institution | low | holdout |
| Unicycler | /ˌjuː.nɪˈsaɪ.klər/ | 尤尼赛克勒 | tool | low | bundled |
| AlphaFold | /ˈæl.fə.foʊld/ | 阿尔 · 法 · 否尔德 | database | medium | bundled |
| AnnData | /ˈæn.deɪ.tə/ | 安 · 戴 · 塔 | tool | medium | bundled |
| antiSMASH | /ˈæn.ti.smæʃ/ | 安 · 提 · 斯马什 | tool | medium | bundled |
| Bakta | /ˈbæk.tə/ | 巴克 · 塔 | tool | medium | holdout |
| Ballgown | /ˈbɔl.ɡaʊn/ | 包尔 · 高恩 | tool | medium | bundled |
| BBTools | /ˌbiː.biːˈtuːlz/ | 比 · 比 · 图尔兹 | tool | medium | bundled |
| bcftools | /ˌbiː.siːˈɛf.tuːlz/ | 比 · 希 · 诶弗 · 图尔兹 | tool | medium | bundled |
| bedtools | /ˈbɛd.tuːlz/ | 贝德 · 图尔兹 | tool | medium | bundled |
| BGI | /ˌbiː.dʒiːˈaɪ/ | 比 · 吉 · 爱 | institution | medium | bundled |
| BioGRID | /ˈbaɪ.oʊ.ɡrɪd/ | 拜 · 欧 · 格里德 | database | medium | bundled |
| Biopython | /ˌbaɪ.oʊˈpaɪ.θɑn/ | 拜 · 欧 · 派 · 三 | tool | medium | bundled |
| Bowtie | /ˈboʊ.taɪ/ | 伯 · 泰 | tool | medium | bundled |
| BRAF | /ˈbiː.ræf/ | 比 · 拉弗 | gene | medium | bundled |
| BRCA1 | /ˌbræ.kəˈwʌn/ | 布尔卡乌 · 恩 | gene | medium | holdout |
| BRCA2 | /ˌbræ.kəˈtuː/ | 布尔卡 · 图 | gene | medium | holdout |
| BUSCO | /ˈbʌs.koʊ/ | 巴斯 · 寇 | tool | medium | holdout |
| BWA | /ˌbiː.dʌb.əl.juːˈeɪ/ | 比 · 达 · 巴尔 · 尤 · 诶 | tool | medium | bundled |
| Canu | /kəˈnuː/ | 科 · 努 | tool | medium | bundled |
| CDHIT | /ˌsiː.diːˈhɪt/ | 希 · 迪 · 希特 | tool | medium | bundled |
| CellChat | /ˈsɛl.tʃæt/ | 瑟尔 · 恰特 | tool | medium | bundled |
| CheckM | /tʃɛk ɛm/ | 切克姆 | tool | medium | holdout |
| CIBERSORT | /ˈsaɪ.bər.sɔrt/ | 赛 · 巴尔 · 扫尔特 | tool | medium | bundled |
| ClinVar | /ˈklɪn.vɑr/ | 克林 · 瓦尔 | database | medium | holdout |
| clusterProfiler | /ˈklʌs.tər.proʊ.faɪ.lər/ | 克拉斯 · 塔尔 · 普罗 · 法伊 · 拉尔 | tool | medium | bundled |
| CNVkit | /ˌsiː.ɛn.viːˈkɪt/ | 希 · 恩 · 维 · 奇特 | tool | medium | bundled |
| Cuffdiff | /ˈkʌf.dɪf/ | 卡弗 · 迪弗 | tool | medium | bundled |
| Cufflinks | /ˈkʌf.lɪŋks/ | 卡弗 · 灵克斯 | tool | medium | bundled |
| cutadapt | /ˈkʌt.ə.dæpt/ | 卡特 · 呃 · 达普特 | tool | medium | bundled |
| DADA2 | /ˈdɑː.dɑː tuː/ | 达德 · 啊 · 图 | tool | medium | bundled |
| dbGaP | /ˌdiː.biːˈɡæp/ | 迪 · 比 · 加普 | database | medium | bundled |
| dbSNP | /ˌdiː.biː.ɛs.ɛnˈpiː/ | 迪 · 比 · 诶 · 森 · 皮 | database | medium | bundled |
| DDBJ | /ˌdiː.diː.biːˈdʒeɪ/ | 迪 · 迪 · 比 · 吉诶 | database | medium | bundled |
| Delly | /ˈdɛl.i/ | 德尔 · 里 | tool | medium | holdout |
| DepMap | /ˈdɛp.mæp/ | 德普 · 马普 | database | medium | holdout |
| DESeq2 | /ˈdiː.sɛk.tuː/ | 迪 · 瑟克 · 图 | tool | medium | bundled |
| DrugBank | /ˈdrʌɡ.bæŋk/ | 德拉格 · 邦克 | database | medium | bundled |
| EGA | /ˌiː.dʒiːˈeɪ/ | 伊 · 吉 · 诶 | database | medium | bundled |
| Enrichr | /ɪnˈrɪtʃ.ər/ | 因 · 里奇 · 呃尔 | database | medium | bundled |
| Ensembl | /ɛnˈsɛm.bəl/ | 恩 · 瑟姆 · 巴尔 | database | medium | bundled |
| fastp | /fæst piː/ | 法斯特普 | tool | medium | holdout |
| FastQC | /ˈfæst kjuː siː/ | 法斯特 · 丘 · 希 | tool | medium | bundled |
| FastTree | /ˈfæst.triː/ | 法斯特 · 特里 | tool | medium | bundled |
| featureCounts | /ˈfiː.tʃər.kaʊnts/ | 菲 · 彻尔 · 考恩茨 | tool | medium | bundled |
| fgsea | /ˌɛf.dʒiː.ɛs.iːˈeɪ/ | 诶弗 · 吉 · 诶 · 希 · 诶 | tool | medium | bundled |
| FinnGen | /ˈfɪn.ɡɛn/ | 菲恩 · 根 | database | medium | bundled |
| FreeBayes | /ˈfriː.beɪz/ | 弗里 · 贝兹 | tool | medium | bundled |
| GATK | /ˌdʒiː.eɪ.tiːˈkeɪ/ | 吉 · 诶 · 提 · 凯 | tool | medium | bundled |
| GDC | /ˌdʒiː.diːˈsiː/ | 吉 · 迪 · 希 | database | medium | bundled |
| GenBank | /ˈdʒɛn.bæŋk/ | 杰恩 · 邦克 | database | medium | bundled |
| gnomAD | /ˈnoʊ.mæd/ | 诺 · 马德 | database | medium | bundled |
| HISAT2 | /ˈhaɪ.sæt.tuː/ | 嗨 · 萨特 · 图 | tool | medium | bundled |
| HMDB | /ˌeɪtʃ.ɛm.diːˈbiː/ | 诶 · 切姆 · 迪 · 比 | database | medium | bundled |
| HMMER | /ˈhʌm.ər/ | 哈 · 马尔 | tool | medium | bundled |
| HTSeq | /ˌeɪtʃ.tiːˈsɛk/ | 诶奇 · 提 · 瑟克 | tool | medium | bundled |

> 表格最多列 80 条；完整 160 条在 `data/bio-review.csv`，可直接用 Excel 打开。

## 重点低置信度

- `CATH` /kæθ/：卡斯
- `cBioPortal` /ˈsiː.baɪ.oʊ.pɔr.təl/：西拜欧波特尔
- `CCLE` /ˌsiː.siː.ɛlˈiː/：西·西·艾利
- `ChEMBL` /ˈkɛm.bəl/：凯姆博
- `FUMA` /ˈfuː.mə/：法 · 马
- `GDSC` /ˌdʒiː.diː.ɛsˈsiː/：吉迪艾斯西
- `GTEx` /ˈdʒiː.tɛks/：吉泰克斯
- `Hifiasm` /ˈhaɪ.fi.æz.əm/：海菲阿泽姆
- `ImmuCellAI` /ɪˌmjuː.sɛlˈeɪ.aɪ/：伊缪塞尔艾
- `IQTREE` /ˌaɪ.kjuːˈtriː/：爱丘特里
- `iTOL` /ˈaɪ.tɔl/：伊特 · 啊尔
- `LIGER` /ˈlaɪ.ɡər/：里吉 · 尔
- `MCPcounter` /ˌɛm.siːˈpiː.kaʊn.tər/：艾姆西皮康特
- `MetaPhlAn` /ˌmɛt.əˈflæn/：梅特 · 阿 · 弗兰
- `MrBayes` /ˌmɪs.tərˈbeɪz/：米斯特贝兹
- `OrthoFinder` /ˈɔr.θoʊ.faɪn.dər/：奥索芬德
- `PAGA` /ˈpɑː.ɡə/：帕格
- `PCAWG` /ˈpiː.kɔɡ/：普考格
- `Pfam` /fæm/：法姆
- `QIIME2` /ˈtʃaɪm tuː/：柴姆图
- `quanTIseq` /ˈkwɑn.ti.sɛk/：匡提塞克
- `RAxML` /ˈræk.səm.əl/：拉克斯姆尔
- `regenie` /ˈrɛdʒ.ə.ni/：里 · 吉 · 尼
- `SCOP` /skɑp/：斯科普
- `TenXGenomics` /tɛn ˈɛks dʒəˈnoʊ.mɪks/：特恩克斯 · 杰恩 · 啊 · 米克斯
- `Unicycler` /ˌjuː.nɪˈsaɪ.klər/：尤尼赛克勒

## 怎么审校

1. 在 `data/bio-review.csv` 里把正确的 IPA 填到 `ipa` 列，或直接改 `data/bio-terms*.json`；
2. 重新运行：

```powershell
python tools/build-bio-lexicon.py
node tools/evaluate-oov.cjs --bio --write
```

3. 再看 `docs/bio-oov-eval.md` 的 PER/重音是否变化。

## 边界

- 生信 IPA 是项目 AI 辅助整理，不是语言学家或领域母语者审校；
- 工具名读法本身不统一（例如 QIIME2、PAGA、LIGER），应以作者/组内习惯为准；
- 本清单是结构审校 + 置信度分层，不是最终审校结论。
