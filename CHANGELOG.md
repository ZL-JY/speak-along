# 变更记录

- 添加项目原创代码/文档的 MIT License（Copyright 2026 ZL-JY）及第三方词典、模型、运行时和音频的归属说明 `THIRD_PARTY_NOTICES.md`。

## 1.25 — 2026-12-23

- Android TTS 兼容性：把「引擎未启动」「没有任何 en-US 音色」「只有在线/默认 en-US 音色」分开诊断。
- 仍是离线音色优先；缺少离线音色时提供显式「使用在线语音 / 系统默认英文语音」按钮，点击前提示文本会交给系统语音服务，仅本次有效。
- 保持原有隐私边界：不点击在线按钮就不会使用网络 TTS。
- Android 1.25 / versionCode 30；PWA 缓存 `speak-along-1.25`，公网 PWA 同步更新。
- PWA Service Worker 修复：缓存翻译 worker 请求；216 个句库 MP3 预缓存，并对音频 Range 请求返回 206 分片，离线翻译和离线重播均可工作。
- iPhone Safari：朗读改为在点击的同一用户手势内同步调用 `speechSynthesis.speak`，不再等待音色列举；语音列表仍提前预热，并使用系统 en-US 音色或默认音色。

## 1.24 — 2026-12-04

- 新增「我的词条」：本地保存自己的 IPA、中文提示、备注和点读同音词，优先于词典/补表/自动推测。
- 支持从词下方的「保存为我的读法」进入，也支持「我的词条」面板新增、编辑、删除。
- 支持 JSON 生成/复制/导入；合并时同拼写保留 `updatedAt` 较新的版本。
- 词条只保存在当前设备，不上传；PWA/Android 同一套本地数据逻辑。
- 新增 Windows 桌面版 1.24.0（Tauri 2 + NSIS）：独立安装包，不需要 Node.js；读取同一套前端资源；提供 WebView2/SAPI 语音回退。安装包暂未做商业代码签名。
- 准备 iPhone/iPad 用的公网 PWA：补 Apple 主屏幕元信息、180px 图标、iOS 系统音色兜底；增加 GitHub Pages workflow、Cloudflare Pages 导出目录和部署文档。
- 公网 PWA 已部署：<https://zl-jy.github.io/speak-along/>；GitHub Pages workflow 运行成功，公网页面和 Service Worker 已检查；尚未在 iPhone 真机验收。

## 1.23 — 2026-12-04

- 改用正式发布证书签名（RSA 4096），不再是 debug 证书；首次从 1.22 升级需要卸载重装。
- 句库 216 个音频从 16 kHz WAV 转为 24 kHz、64 kbps 单声道 MP3，功能不变，音频资源从 9.14 MB 降到 2.44 MB。
- 个人短文草稿与最近新闻分开存储；新闻不再覆盖个人短文和显示级别。
- `read` 按分句选择现在式/过去式；`turtle` 等 ER 拍补卷舌提示。
- 在线新闻 10 秒超时、一次重试、失败时提供「改用离线新闻」。
- 修正 Euclid、Pandora、Hera 新闻标题，补隐私说明和发布说明。

## 1.22 — 2026-12-04

- 个人草稿/新闻分离，`read` 和 `turtle` 发音修正，在线新闻超时与离线入口。

## 1.21 — 2026-12-04

- 加入 OpenEPD 频率过滤试点、草稿恢复、72 句句库、2026 新闻包、可选联网新闻。
