# 1.25 发布前全面检查

检查时间：2026-12-23  
对象：`D:\技术学习\speak-along`、`dist/speak-along.apk`、`dist/windows/Speak-Along-1.24.0-win64-setup.exe`  
说明：这是工程/交付审计，不是应用商店或法律合规的最终结论。

## 1.25 本次修复

- Android TTS 兼容性：区分引擎未启动、无音色、仅在线音色；新增显式的「使用在线语音 / 系统默认英文语音」按钮，默认仍只使用离线 en-US 音色。
- 离线音色优先；允许网络/默认音色前必须由用户点击，并明确提示文字会交给系统语音服务。
- Android 1.25 / versionCode 30；PWA 缓存 `speak-along-1.25`。

## 1.24 本次修复

- 新增「我的词条」：本地保存自定义 IPA、中文提示、备注、点读同音词；优先于词典/补表/自动推测。
- 支持从词下「保存为我的读法」、面板新增/编辑/删除，以及 JSON 生成/复制/导入。
- 同拼写按 `updatedAt` 合并；词条只保存在本机，不上传。

## 1.23 本次修复

- 个人短文与最近新闻改为两个独立存储；随机新闻、联网新闻、刷新页面都不会覆盖个人短文和练习级别；清除个人短文后仍能恢复最近新闻。
- `read` 按所在分句判断时间线索，`I read every day, but I read that book last week.` 现在分别显示 `/ɹid/` 和 `/ɹɛd/`。
- `turtle` 的 `/tɝ/` 第一拍显示「特尔」并附卷舌说明，通用 ER 拍也补上「尔」。
- 在线新闻增加 10 秒超时和一次重试；失败时提供「改用离线新闻」入口。
- Euclid 新闻标题改为“发布用于绘制三维地图的数据”，与 ESA 原文一致。

## 结论摘要

| 项目 | 结论 |
| --- | --- |
| 核心功能 | 基本齐全，现有 31 项单元测试和浏览器/响应式/平板检查通过 |
| 私人/小范围分享 | 可用，适合 sideload 测试 |
| 公开上架 | **不建议现在直接上架**；Android 签名已解决；Windows 安装包未做商业签名，另有隐私、备案、音频授权和商店材料前置项 |
| 安全性 | 架构保守、权限很少；release 签名已启用，本地明文草稿和第三方音频授权仍需处理 |
| 华为平板 | HarmonyOS 2/3/4（兼容 Android）大概率可用；HarmonyOS NEXT 5.x 不能装 APK |
| 安装包版本 | `dist` 只有 1.25 一个 APK，旧版本没有保留 |
| 安装包体积 | 89,201,919 字节（85.07 MiB / 89.20 MB） |
| 公开网址/仓库 | <https://zl-jy.github.io/speak-along/> · <https://github.com/ZL-JY/speak-along> |

## 1. 功能检查

已实现并验证：

- 短文粘贴、2400 字符限制、三档显示（初阶/中阶/音标）；
- CMUdict + 中文近音 + IPA + 点词/分段/全文 TTS；
- 本地英译中，模型不联网；
- 随机新闻离线包（2026-12，8 条）；
- 可选「联网刷新最新新闻」（Spaceflight News API，只发新闻请求）；
- 短文草稿自动保存/恢复、显示级别恢复、清除草稿；
- 我的词条：自定义 IPA/提示/备注/点读同音词，JSON 复制/导入；
- 72 句、12 个日常场景、216 个预生成音频；
- 收藏、已练进度、分类筛选、逐段带练；
- Android App、平板、桌面 PWA 共用前端；
- 390/820/1024/1440 响应式检查通过；
- 医学/生信/多邻域/技术/通用段落 37 个词全部有 IPA/谐音。

已测试：

```text
node tests/reading-check.cjs          31/31
node tests/browser-check.cjs --reader
SPEAK_ONLINE=1 node tests/browser-check.cjs --reader
node tests/browser-check.cjs
node tests/responsive-check.cjs
node tests/medical-platforms.cjs
```

仍缺/有限制：

- 没有 iOS 原生版；Windows 桌面安装包见 `dist/windows/Speak-Along-1.24.0-win64-setup.exe`（Tauri 2，桌面版 1.24.0），macOS/Linux 没有原生安装包；
- iOS 走公网 PWA 路线：已部署到 <https://zl-jy.github.io/speak-along/>；Apple 主屏幕元信息、180px 图标、iOS 系统音色适配、GitHub Pages workflow 和 `dist/pwa` 导出目录已准备；2026-12-23 workflow 成功，公网页面/Service Worker 已从桌面浏览器检查，没有 iPhone 真机测试；
- 没有跨设备同步、账号、导入/导出；
- 没有多草稿历史，只保留最近一条；
- 新加的 48 句没有逐句手写 lesson mnemonic；
- PWA 不预缓存 216 个句库音频；
- 没有自动更新/崩溃上报；
- 华为设备的系统 TTS、旧 WebView 未做真机回归。

## 2. 安装包和版本

### 当前 APK

| 项 | 值 |
| --- | --- |
| 文件 | `dist/speak-along.apk` |
| 大小 | 89,201,919 字节 / 85.07 MiB / 89.20 MB |
| 包名 | `com.speakalong.practice` |
| versionName | 1.23 |
| versionCode | 30 |
| minSdk | 26（Android 8.0） |
| targetSdk | 35 |
| 签名 | APK Signature Scheme v2 + v3；v1 未启用 |
| 对齐 | zipalign 4 通过 |
| debuggable | 否 |
| 权限 | 仅 `android.permission.INTERNET` |
| 组件 | 只有 launcher `MainActivity` 导出；没有 service/provider/receiver |
| SHA-256 | `6FC5096C3D78C180C1F7F2D739D319C183A6DA4991461DCE6C90623D1C6910A8` |

静态判断可安装：Android 8.0+，v2/v3 签名，已对齐，无 native ABI 限制，支持 small/normal/large/xlarge 和 `resizeableActivity`。

### 版本保留

`dist/` 的 Android 包只有 1.25 一个 APK；1.9–1.24 没有保留。1.22 及更早的 debug 版不能覆盖到 1.25；1.23 起同 release 签名的版本可以覆盖。安装说明已经要求 debug 旧版先卸载，卸载会清掉本机数据。

### Windows 桌面版 1.24.0

| 项 | 值 |
| --- | --- |
| 文件 | `dist/windows/Speak-Along-1.24.0-win64-setup.exe` |
| 大小 | 92,242,561 字节（87.97 MiB） |
| 格式 | Windows x64、NSIS、当前用户安装、嵌入 WebView2 Bootstrapper |
| 技术栈 | Tauri 2.13.1、Rust 1.100.1、WebView2 |
| SHA-256 | `D6285444AC73D1014135D27B5DAA9B012D45670A82FB667B351F3FA827BBC0C8` |
| 代码签名 | 未做 Authenticode 商业签名；SmartScreen 可能提示未知发布者 |
| 数据 | 本机 WebView2 配置目录，与 Android/PWA 分开 |

桌面版实测窗口成功启动、首页/短文页/本地中文翻译通过；构建机受限会话阻止了 SAPI 真实发声，Windows 点读是否出声需要在普通桌面验证。没有在干净机器做完整安装/卸载回归。字段和边界见 [windows-desktop.md](windows-desktop.md)。

### 签名：正式 release 证书

1.23 已改用正式发布证书：

```text
CN=Speak Along, OU=Personal, O=Speak Along, C=CN
RSA 4096
证书 SHA-256: 5e01db7079eb03492a0b2a548e91ef4395094cea45f71a3daeb495031cc33a53
```

- `build/release.jks` 是私钥，`build/release-credentials.txt` 是口令，二者都在 `.gitignore` 的 `build/` 下；
- **必须离线备份**；丢失后不能给同包名应用发更新；
- 1.21/1.22 是 debug 签名，不能覆盖升级，必须先卸载旧版（会清掉收藏/进度/草稿）；1.23/1.24 同 release key，可以覆盖。
- 1.23 之后的版本只要继续用同一 release key，就可以覆盖升级。

## 3. 安全性

### 做得比较保守的地方

- 只申请 `INTERNET`，没有存储、相机、麦克风、定位、通讯录权限；
- `allowBackup=false`，不参与系统备份；
- `usesCleartextTraffic=false`，不允许明文 HTTP；
- WebView 关闭 file/content 访问，混合内容设为 never；
- 页面 HTML 有 CSP；翻译/词典都是本地资源；
- 在线新闻只允许 `https://api.spaceflightnewsapi.net`，CSP 不允许任意域名；
- 外部新闻链接只走用户点击后的系统浏览器，不在 WebView 内加载；
- 新闻 API 只接收新闻请求，不上传粘贴的短文；
- TTS 只选择不需要网络的离线 `en-US` voice；
- `ReaderSpeech` 的 JS 接口校验 utterance id 格式、文本长度，速率限制为 0.8/1.0；
- `shouldInterceptRequest` 校验 app origin、GET、路径字符和 `..`；
- APK 没有开启 WebView 调试；没有导出 service/provider。

### 需要修/确认的地方

1. **私钥保护**：`build/release.jks` 和口令只留在本机/离线备份，绝不放进分享包；公开仓库要排除 `build/`。
2. **本地草稿明文**：短文草稿存在 WebView `localStorage`，没有额外加密。私人设备可接受；如果用于医院/患者文本，应加应用级加密或明确“不要粘贴敏感信息”。
3. **在线新闻**：虽然不传短文，API 仍会看到 IP；新闻内容来自第三方，需在隐私说明和来源标注里写清楚。
4. **任意 https 外链**：`isNewsSource()` 目前接受任意 https，点击新闻里的原文链接会交给系统浏览器。风险不高，但公开发布前可以收紧为“仅在线新闻返回的 URL”。
5. **隐私政策/免责声明缺失**：公开发布需要说明草稿、网络请求、第三方新闻、发音/翻译的不准确性。
6. **音频授权**：216 个 MP3 由 Microsoft Zira（Windows SAPI）生成。公开分发前要核实语音输出再分发条款；不确定时建议换成开源 TTS 或改为运行时系统 TTS。

### 安全结论

- **自己用/朋友 sideload**：可以接受，权限和 CSP 都比较克制。
- **公开应用商店**：release 签名已解决；当前主要缺隐私/备案和音频授权，仍不建议直接上架。

## 4. 华为平板兼容性

分两种情况：

### HarmonyOS 2/3/4（兼容 Android APK）

大概率可用：

- 不依赖 Google Play Services / GMS；
- 纯 Java + Android WebView + 系统 TTS；
- 支持 large/xlarge 和 `resizeableActivity`；
- 响应式已覆盖 820/1024/1440；
- 华为平板常见 16:10 比例不会触发横向滚动；
- 只需允许“安装未知应用”（纯净模式可能拦截）。

需要注意：

- 华为系统 TTS 不一定预装离线 `en-US` voice；没有时短文点读会提示去系统语音设置下载。句库的 216 个音频是随包的，不受影响；
- 华为 WebView 版本较旧时，本地翻译模型需要 WebAssembly SIMD，可能翻译失败；发音提示仍可用；
- 在线新闻 API 在国内网络可能不稳定，失败会自动回退离线包；
- 没有华为真机，以上是静态兼容判断，不是实测结论。

### HarmonyOS NEXT / 5.x（纯鸿蒙）

**不能直接安装 APK。** 需要：

- 用 ArkTS/ArkUI 重做原生 HAP，或
- 把前端部署成公网 PWA，让浏览器访问（当前没有公网地址）。

## 5. 公开发表可行性

### 可以做的部分

- 代码结构清晰，资源都能离线打包；
- 有测试、安装说明、来源说明；
- 可作为个人项目、GitHub 源码、技术文章或小范围 beta 分享。

### 现在不建议直接上架的原因

| 阻塞项 | 现状 | 需要做什么 |
| --- | --- | --- |
| 签名 | release 证书（已完成） | 离线备份 `release.jks` 和密码 |
| 包名 | `com.speakalong.practice` | 换成自己拥有域名的反向包名，避免冲突 |
| 隐私 | 无隐私政策 | 写清草稿、网络、第三方新闻、无账号/无上传 |
| 中国合规 | 无 APP 备案/软著信息 | 按发行渠道要求办理 APP 备案、隐私、软著等 |
| 音频 | Microsoft Zira 生成 | 核实再分发许可，或换开源 TTS/运行时 TTS |
| 数据许可 | Telnyx CC BY、OpenEPD CC-BY-SA、say-it MIT、CMU/Unicode | 保留 NOTICE、署名、share-alike 说明；代码选 LICENSE |
| 商店材料 | 无截图/描述/隐私表单/内容分级 | 准备 Google Play / 华为 AppGallery 材料 |
| 更新 | 无自动更新 | 商店分发或手动版本更新 |
| 体积 | 93.65 MB，模型 119.5 MB | 如需上架，考虑 AAB/资源分包/模型按需下载 |

### 推荐路径

1. 先作为 **GitHub 源码 + Releases APK beta** 分享，不标“正式版”；
2. 生成正式 keystore，换包名，出 release AAB；
3. 补隐私政策、免责声明、第三方 NOTICE；
4. 核实 Zira 音频授权，或替换；
5. 用华为 HarmonyOS 4 平板和 HarmonyOS NEXT 各测一次；
6. 再决定是否走华为 AppGallery / Google Play / 国内商店。

## 6. 分享给他人

### 适合

- 朋友、同事、实验室内部 sideload；
- 作为“离线英语跟读 + 专业词发音”beta；
- 附上 SHA-256 和安装说明，提醒未知来源安装。

### 不适合

- 直接当正式应用公开下载；
- 连同 `build/release.jks`、`build/release-credentials.txt` 或 `build/local-debug.jks` 一起发源码；
- 让非技术用户自己处理签名冲突/数据丢失。

分享时必须说明：

- 当前是 release 签名（1.23 起）；1.21/1.22 debug 版需要卸载重装。继续用同一 release key 的后续版本可以覆盖升级；
- 没有自动更新；
- 草稿只在本机，卸载/清数据会丢；
- 新闻在线刷新是第三方 API，可能失败；
- 发音/翻译是近似，不是医学或语言学校订标准。

## 7. 网址和资源库

当前**没有**：

- 没有公开 App 下载网址；
- 没有 GitHub/Gitee 仓库；
- 没有项目官网；
- 没有公开 PWA 地址。

现有的只是：

- 本地项目：`D:\技术学习\speak-along`；
- 本地 PWA：`http://127.0.0.1:4173/index.html`（需要 `preview.cmd` 启动）；
- 数据来源链接：`android/assets/licenses/SOURCES.txt` 和 `README.md`；
- 当前 APK：`dist/speak-along.apk`。

如果要建公开资源库，注意：

- 模型 119.5 MB，GitHub 普通文件限制 100 MB，需要 Git LFS 或对象存储；
- 不要把 `build/local-debug.jks` 或 `build/release.jks` 提交/分享；
- 先确定代码 LICENSE 和数据 NOTICE；
- 公开 PWA 需要能提供模型文件的静态托管（支持范围请求/CORS），不能只用本地 `preview.cjs`。

## 8. 体积明细

| 项 | 字节 | MiB |
| --- | ---: | ---: |
| APK | 89,201,919 | 85.07 |
| 翻译模型（7 个文件） | 119,495,650 | 113.96 |
| 句库音频（216 个 MP3） | 2,436,984 | 2.32 |
| 其余 assets 顶层文件 | 4,349,770 | 4.15 |

APK 比模型原始体积小，是因为 ONNX/MP3 在 zip 里有压缩；安装后占用会明显大于 89 MiB，建议按 **130 MB 左右**预估设备空间。

## 9. 建议的下一步

按优先级：

1. **正式 keystore + 换包名**（公开发布前必须）；
2. **确认 Zira 音频再分发许可**，不确定就替换；
3. **补隐私政策/免责声明/NOTICE**；
4. **华为 HarmonyOS 4 真机测试 TTS/翻译/安装**；
5. **决定发行渠道**（GitHub Releases / 华为 AppGallery / Google Play）；
6. **再考虑源码仓库和公网 PWA**。

在此之前，1.23 作为个人使用和小范围 beta 是合适的。
