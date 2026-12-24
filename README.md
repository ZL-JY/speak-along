# 开口练

离线英语口语练习 App。短文跟读可粘贴最多 2400 字符的英文，也可以随机练习一则带来源和日期的英文新闻短讯。

**公网 PWA（已部署）**：<https://zl-jy.github.io/speak-along/>  
仓库：<https://github.com/ZL-JY/speak-along>。iPhone 用 Safari 打开后「分享 → 添加到主屏幕」；还没有 iPhone 真机验收。

[![Mobile tests](https://github.com/ZL-JY/speak-along/actions/workflows/mobile-tests.yml/badge.svg?branch=main)](https://github.com/ZL-JY/speak-along/actions/workflows/mobile-tests.yml)

## 项目状态（先看这里）

这是一个**个人维护的本地优先英语跟读项目**，不是应用商店上架版本，也不是完整商业产品。

| 端 | 当前状态 | 入口 |
| --- | --- | --- |
| 公网 PWA | **1.25，可用**；iPhone/iPad 用 Safari 添加到主屏幕 | <https://zl-jy.github.io/speak-along/> |
| Android | **1.25 / versionCode 30**；release 签名 APK 由本地 `dist/speak-along.apk` 提供 | 本仓库源码 + 本地构建；当前未挂 GitHub Releases |
| Windows | **1.24.0**；Tauri 2 + NSIS 安装包由本地 `dist/windows/` 提供 | `desktop/` + 本地构建；未做商业代码签名 |
| macOS / Linux | 没有原生安装包；可用浏览器/PWA | — |
| 原生 iOS / App Store | 没有 `.ipa`、TestFlight 或 App Store 条目 | iPhone 走公网 PWA |

**重要边界**：PWA 已上线；Android/Windows 安装包尚未作为 GitHub Release 附件发布，`dist/` 被 `.gitignore` 排除。仅克隆仓库不能直接得到这两个安装包。代码采用 MIT License（见 [LICENSE](LICENSE)）；第三方数据、模型和音频不自动纳入该许可，见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 快速开始

- **只想使用**：iPhone/iPad 用 Safari 打开 <https://zl-jy.github.io/speak-along/> → 分享 → 添加到主屏幕。首次短文翻译会下载约 119 MB 模型，建议 Wi-Fi。
- **开发/测试**：安装 Node.js 22+、Edge 或 Chrome；`node tests/reading-check.cjs`（31 项核心测试）；`node tests/browser-check.cjs --reader`；测试说明见[修改和构建](#修改和构建)。
- **复现 Android**：按“修改和构建”安装 JDK 17、Android SDK Platform 35、Build Tools 35.0.0 后运行 `build-android.ps1`；Windows 桌面版见 [desktop/README.md](desktop/README.md)。

### 目录

[项目状态](#项目状态先看这里) · [开始练习](#开始练习) · [近音提示怎么读](#近音提示怎么读) · [修改和构建](#修改和构建) · [仓库结构](#仓库结构) · [本地资源](#本地资源) · [许可证说明](#许可证说明)

## 开始练习

- **手机 / 平板 / 桌面**。手机单列加底部导航；平板从 760px 起双栏；桌面从 1024px 起左侧导航，短文页左侧输入、右侧结果。Android 平板使用同一个 APK。
- **电脑预览 / 安装**。双击 `preview.cmd`，或 `dist\电脑版.cmd`（需要 Node.js 22+），默认打开 `http://127.0.0.1:4173/index.html`；端口被占用时可设置 `SPEAK_PREVIEW_PORT`。也可以用 Edge 或 Chrome 的「安装」把页面装成 PWA；固定端口能让安装后的 PWA 一直使用同一个本地地址。短文输入框支持 Ctrl/Cmd+Enter 生成练习。`dist\安装说明.txt` 里有安卓和电脑两套安装步骤。
- **Windows 安装**。运行 `dist\windows\Speak-Along-1.24.0-win64-setup.exe`，按提示安装 Windows 10/11 x64 桌面版；不需要 Node.js，不需要单独打开浏览器。安装包未做商业代码签名，SmartScreen 可能提示未知发布者，请先核对 SHA-256；详见 [Windows 桌面版说明](docs/windows-desktop.md)。
- **iPhone / iPad（PWA）**。共享前端已经补上 iOS 主屏幕元信息和系统音色适配；已部署到 <https://zl-jy.github.io/speak-along/>，公网部署和真机验收步骤见 [公网 PWA 部署](docs/pwa-deploy.md)。没有原生 iOS 安装包。
- **安卓安装**。把 `dist/speak-along.apk` 传到 Android 8.0 或更新版本的手机或平板，打开文件安装。Windows 电脑不能直接安装 APK，请使用 Windows 安装包或上一项的预览/PWA。短文翻译需要支持 WebAssembly SIMD 的 Android 系统 WebView。建议更新 Android System WebView。
- **短文练习**。粘贴英文后点「生成练习」。初阶显示英文、近音助记和译文。中阶在提示上方加上同字号美式 IPA，高阶显示英文、美式 IPA 和译文。点单词可听原音、查看每拍的提示和词典里的其他读法。全文、单段和单词都支持 0.8 倍速。
- **推荐练习**。点「随机新闻」从内置短讯抽取练习，连续两次尽量抽到不同文章。新闻从公开报道改写，原文链接在结果上方；当前是 **2026-12 离线新闻包**（含 2026 年 NASA/ESA 条目）。需要更新时可点「联网刷新最新新闻」：只请求 Spaceflight News API 的公开新闻，不上传短文；请求有 10 秒超时和一次重试，断网时会显示「改用离线新闻」入口。
- **示例句库**。右上角可切到 **72 句、12 个日常场景**（日常交流、咖啡点单、出行问路、工作沟通、购物退换、餐厅用餐、看病买药、租房邻里、银行支付、电话客服、社交约见、学习课堂）。点爱心收藏，点「标为已练」更新进度，也可以启动逐段带练。
- **我的词条**。点「我的词条」或词下方的「保存为我的读法」，可以为生信/医学/工具名保存自己的 IPA、中文提示、备注和点读同音词；本地词条优先于词典、补表和自动推测。支持 JSON 复制/导入，便于同组共享；只保存在本机。
- **短文草稿**。粘贴的个人短文和最近阅读的新闻**分开保存**；点「随机新闻」或联网新闻不会覆盖个人短文。离开页面后再回来会优先恢复个人短文和显示级别；新闻记忆单独保留，清除个人短文后仍可恢复最近新闻。点「清除我的短文」只删除个人草稿。

短文朗读调用系统已安装的 `en-US` 离线音色。安卓手机如果缺少该音色，可从结果页进入系统语音设置下载。Windows 桌面版优先用 WebView2 的本机音色，没有时通过内置命令调用 Windows PowerShell 的 `en-US` SAPI 语音；本地预览则使用 `/local-voice`。示例句库使用 Microsoft Zira 的预生成音频。

近音助记现在用完整的普通话音节表：`android/assets/mandarin-syllables.json` 由 Unihan 生成 417 个去声调音节，`chinese-near-sound.js` 把每个英语音节转成一个或多个中文音节，例如 `checking` → 切克 · 英，`library` → 莱 · 布雷 · 里，`Visitors` → 维兹 · 伊 · 特兹。`pronunciation-mnemonics.js` 是人工审校层，按完整 IPA 覆盖 386 条提示（309 个基础词 + 77 条缩写或词典外形式），命中时优先显示；其余词典内词使用自动转写，词典外词先用医学词素表拆解，再用拼读规则兜底。初阶显示中文近音，中阶在提示上方加同字号美式 IPA，高阶显示英文和美式 IPA；点词可看每拍 IPA、中文近音和原音。千分位数字、百分比、序数、货币符号和常见缩写会按英文读法处理。中文没有的音（/θ/、/ð/、/v/、韵尾 /k t p/ 等）只能近似，`ship / sheep`、`full / fool`、`sleep / slip` 这类对立无法靠汉字区分，必须用 IPA 和点读示范。覆盖统计见 [中文近音覆盖审计](docs/pronunciation-coverage.md)，规则与验收见 [近音助记说明](docs/pronunciation-guide.md)。

语流中的弱读和词典外的专有名词可以跟着朗读练习。中文译文由内置模型生成，粘贴文本留在设备上。

## 近音提示怎么读

- `·` 分拍，粗体表示这一拍带主重音；汉字按实际音节的声母、韵母和韵尾近似，忽略声调。
- `checking` 的「切克 · 英」对应 /tʃɛk/ + /ɪŋ/；`library` 的「莱 · 布雷 · 里」对应 /laɪ/ + /brɛ/ + /ri/。
- 386 条审校提示（309 个基础词 + 77 条缩写或词典外形式）是人工审校的；其余词典内词自动生成，长词、辅音连缀和生僻词可能有偏差。点词后能看到这一拍的真实 IPA、中文近音和「自动生成」提示。
- 另有 **328 条外部医学词表** + **120 条生信补表** + **61 条多邻域补表** + **1,210 条技术/开发者词表** + **3,845 条 OpenEPD 通用试点** 随包，只用于词典外的词。医学表来源是 Telnyx（CC BY 4.0，未临床审校）；生信/多邻域表是项目整理、AI 辅助；技术表来自 say-it（MIT）；OpenEPD 试点是频率过滤后的通用/专名补充（CC-BY-SA 4.0）。界面上都标「词典外/近似」。
- 评测集：300 条医学 + 40 条生信 hold-out。医学基线：覆盖率 300/300，音素完全一致 27/300，主重音一致 225/300，平均 PER 26.5%；生信基线：40/40 有 IPA/谐音，完全一致 12/40，重音一致 17/40，平均 PER 23.6%。报告见 [oov-eval.md](docs/oov-eval.md) / [bio-oov-eval.md](docs/bio-oov-eval.md)。两次简单发音类比（复合词拆分、最近词整词复制）都让 PER/重音变差，已回退，记录在 [analogy-experiment.md](docs/analogy-experiment.md)。
- 当前去重后可发音词形约 **123,114** 个，其中有中文近音约 **123,106** 个；外部补表 328 + 120 + 61 + 1,210 + 3,845 = **5,564** 条，人工提示 386 条，其余为自动转写。
- 词典外的医学词、药名和专有名词会先用词素拆解，再用拼读规则兜底，不会再留空；这类结果标为「词典外/近似」，点读系统发音才是实际读音。没有引入神经网络模型，只增加了少量规则表。
- 中文无法区分 `ship / sheep`、`full / fool`、`sleep / slip` 这类元音对立；这些词必须对照 IPA 和点读示范。
- `read`、`record`、`live`、`use`、`close`、`the` 等按上下文选读法；`read` 现在按**所在分句**判断，不再被同句另一个时间状语带错，`I read every day, but I read that book last week.` 的两个 read 分别是 /ɹid/ 和 /ɹɛd/。`turtle` 的 /tɝ/ 会显示「特尔」并附卷舌说明。

## 修改和构建

发布前检查、公开发布阻塞项、华为兼容性和包体积明细见 [release-audit.md](docs/release-audit.md)。当前 APK 的校验值在 `dist/SHA256SUMS.txt`；隐私说明见 [privacy.md](docs/privacy.md)，版本变更见 [CHANGELOG.md](CHANGELOG.md)。

在 `android/assets/lessons.js` 编辑句子、分段和翻译。改动英文或分段后，从项目目录运行 `./tools/generate-audio.ps1`，使用 Windows 上启用的 `en-US` 语音生成 WAV 文件；再用 `./tools/compress-audio.ps1 -Ffmpeg <ffmpeg.exe>` 转成 64 kbps MP3 并删除 WAV。App 播放的是 `audio/*.mp3`，MP3 比原来的 WAV 小约 6.7 MB。

准备 JDK 17、Android SDK Platform 35 和 Build Tools 35.0.0。将 `JAVA_HOME` 和 `ANDROID_HOME` 指向安装位置，再运行 `./build-android.ps1`。也可用 `-JavaHome`、`-AndroidJar` 和 `-BuildTools` 指定工具位置。默认仍用 `build/local-debug.jks` 方便开发；正式分发用：

```powershell
./build-android.ps1 -ReleaseKeystore build/release.jks -ReleaseKeyAlias speakalong
```

发布密码放在 `build/release-credentials.txt`，该目录已被 `.gitignore` 排除。**必须离线备份 `release.jks` 和密码**；丢失后无法给同包名应用发更新。不要把 `build/` 或任何 `.jks` 放进分享包。1.24 起使用 release 签名，所以已安装的 1.21/1.22 debug 版需要先卸载再装，卸载会清掉本机收藏、进度和草稿。

运行 `node --test tests/reading-check.cjs` 验证分句、音节切分、语境选读、中文近音、音标和推荐逻辑。`node --test` 会把测试文件放进子进程；如果当前终端限制了子进程管道，可直接运行 `node tests/reading-check.cjs`。运行 `node ./tools/pronunciation-audit.cjs` 检查全词典是否每一拍都有中文近音、结构是否漏音，并用 `--write` 更新 [中文近音覆盖审计](docs/pronunciation-coverage.md)。运行 `node ./tests/browser-check.cjs --reader` 验证短文预览、刷新恢复草稿和实际本机翻译；设置 `SPEAK_ONLINE=1` 可额外验证在线新闻刷新。运行 `node ./tests/browser-check.cjs` 验证示例句库。运行 `node ./tests/responsive-check.cjs` 验证 390/820/1024/1440 四档布局、PWA manifest 和 service worker；运行 `node ./tests/medical-platforms.cjs` 验证医学/生信/多邻域/技术/通用段落在平板和桌面上每个词都有 IPA 和中文近音；运行 `node ./tools/evaluate-oov.cjs --write` 更新医学 300 条基线，运行 `node ./tools/evaluate-oov.cjs --bio --write` 更新生信 40 条基线；运行 `node ./tools/review-bio.cjs`、`node ./tools/review-domain.cjs`、`node ./tools/review-tech.cjs` 和 `node ./tools/review-openepd.cjs` 更新审校表。浏览器测试使用 Node.js 22 或更新版本和 Edge，可通过 `SPEAK_BROWSER` 指定 Chrome 的可执行文件路径。

## 仓库结构

```text
android/                  Android 原生壳（Java）与共享前端
  assets/                 文章/句库 UI、词典、新闻、翻译模型、音频、图标
  src/                    MainActivity、ReaderSpeech（系统 TTS）
desktop/                  Windows Tauri 2 工程（src-tauri、图标、Cargo.lock）
android/assets/models/    OPUS-MT en-zh 量化 ONNX 模型（Git LFS）
android/assets/audio/     216 个句库 MP3
docs/                     平台、隐私、审计、发音、部署、评测说明
tests/                    核心单元/浏览器/响应式/医学/移动端测试
tools/                    构建、预览、PWA 导出、音频压缩、词典评测脚本
data/                     词表、评测集、来源与审校数据
.github/workflows/        pages.yml（公网 PWA）与 mobile-tests.yml（Android/WebKit）
```

当前 `main` 的验证来源：`mobile-tests` workflow（Android API 35 模拟器 + WebKit iPhone 13 配置）和本地 31 项核心测试。上传的测试运行示例：[Mobile tests #51280621588](https://github.com/ZL-JY/speak-along/actions/runs/51280621588)。

## 本地资源

- 发音词典使用 [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict)。
- 在 `android/assets/pronunciation-readings.json` 可维护已核对的读音。每个词使用一组 CMU 音素串，首条用于默认显示，其他读法可点词查看。同形词的语境选择在 `reading-core.js` 中。资源来源见 `android/assets/licenses/SOURCES.txt`。
- 近音提示维护在 `android/assets/pronunciation-mnemonics.js`。短文词条以小写拼写和完整 IPA 匹配，`cue` 是单词下面的简短提示，`note` 是点词后的说明。示例句库按句子 ID 读取提示。改切分或 IPA 格式后，旧键会失配，测试会指出具体词条。
- 自动近音在 `android/assets/chinese-near-sound.js`：把英语音节拆成声母、韵母和韵尾，再用完整普通话音节表转写；`android/assets/phonetic-guide.js` 负责逐拍呈现中文近音。音节表由 [Unihan](https://www.unicode.org/reports/tr38/#kMandarin) 的 417 个常用读音生成，`tools/build-mandarin-syllables.py` 可重新构建。全词典的结构覆盖和失效手写键由 `tools/pronunciation-audit.cjs` 检查。
- 英译中使用 [Helsinki-NLP OPUS-MT 英译中](https://huggingface.co/Helsinki-NLP/opus-mt-en-zh) 的 [Xenova ONNX 量化版本](https://huggingface.co/Xenova/opus-mt-en-zh/tree/046f55aec303cdee3e0318604406d4df20f1e8ea)，由 [Transformers.js](https://github.com/huggingface/transformers.js) 及 [ONNX Runtime](https://onnxruntime.ai/) 在本机执行。
- 外部医学词表来自 [team-telnyx/medical-pronunciation-dictionary](https://github.com/team-telnyx/medical-pronunciation-dictionary)，数据许可 CC BY 4.0；本项目过滤 acronym/CMU 已知词、把 IPA 转成 ARPAbet，并拆成 300 条评测 + 328 条随包补表。外部数据由 LLM 生成，未经临床审校。
- 许可证位于 `android/assets/licenses/`。新闻来源与日期保存在 `android/assets/reading-news.js`。
- PWA 入口是 `android/assets/manifest.webmanifest` 和 `sw.js`；图标在 `android/assets/icons/`，为项目自行生成。缓存名是 `speak-along-1.25`，改动页面或词典后要同步更新缓存名。桌面、平板和 PWA 的布局说明见 [platforms.md](docs/platforms.md)。

## 许可证说明

本项目原创代码和原创文档采用 **MIT License**，Copyright (c) 2026 ZL-JY；全文见 [LICENSE](LICENSE)。

MIT 许可证不自动覆盖第三方词典、外部词表、翻译模型、运行时和音频。它们仍受各自条款约束，归属与许可文件见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 和 `android/assets/licenses/`。其中 Windows Zira 合成音频的公开再分发条件尚未核实；上架或商业分发前请先确认，详见 [release-audit.md](docs/release-audit.md) 与 [privacy.md](docs/privacy.md)。
