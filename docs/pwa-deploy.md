# 公网 PWA 部署与 iPhone 安装

已部署到 GitHub Pages：**<https://zl-jy.github.io/speak-along/>**。仓库：<https://github.com/ZL-JY/speak-along>。2026-12-23 的 workflow 运行成功；公网页面、静态资源、Service Worker 和 iOS 元信息已从公网地址检查，尚未在 iPhone 真机验收。没有 Mac/Xcode，也没有生成 iOS `.ipa`，这是 PWA 路线。

## 方式 A：GitHub Pages

1. 本地仓库已推送到 `ZL-JY/speak-along`（仓库启用 LFS；ONNX 模型通过 LFS 拉取）；
2. Pages 已启用，source 为 **GitHub Actions**；
3. 推送 `main` 分支，`.github/workflows/pages.yml` 会：
   - `actions/checkout`（`lfs: true`，拉取 119 MB 模型）；
   - 上传 `android/assets` 为 Pages artifact；
   - 部署到 GitHub Pages；
4. 在 Actions 运行完成后打开 <https://zl-jy.github.io/speak-along/>；其他仓库使用时替换为 `https://<用户名>.github.io/<仓库>/`。

说明：

- 仓库公开一般可直接使用 GitHub Pages；私有仓库的 Pages 是否可用取决于 GitHub 套餐；
- Pages 只有 `https://`，服务 Worker 的 scope 是 `/<仓库>/`；页面、manifest、`sw.js` 都使用相对路径；
- GitHub Pages 不会读取 `_headers`；缓存策略以 service worker 为准；
- 模型是 LFS 文件，workflow 必须保留 `lfs: true`，否则部署会把 LFS 指针当作 ONNX 发布，导致翻译失败。

## 方式 B：Cloudflare Pages

选项 1，连接 Git：

- Build command：留空；
- Build output directory：`android/assets`；
- 仓库需要包含完整的 LFS 文件（Cloudflare 是否能拉 LFS 取决于连接方式；如果拉不到，用下面直传）。

选项 2，直接上传（推荐先试）：

1. 在本机运行 `tools/export-pwa.ps1`，会生成 `dist/pwa/`；
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → Upload assets；
3. 上传 `dist/pwa/` 整个目录；
4. 获得 HTTPS 地址；
5. `_headers` 会由 Cloudflare Pages 自动读取：`sw.js` 不缓存，模型/WASM/音频长期缓存。

## iPhone 安装

1. 用 **Safari** 打开公网 HTTPS 地址；
2. 等待页面加载完成；第一次使用短文翻译需要下载约 119 MB 的本机翻译模型（建议 Wi-Fi，并保持页面在前台）；
3. 点 Safari 分享按钮 → **添加到主屏幕**；
4. 从主屏幕图标打开，确认是独立窗口；
5. 在短文页粘贴英文 → 生成练习 → 查看 IPA/谐音/翻译；
6. 点单词测试语音；测试「我的词条」保存和 JSON 复制。

## 需要真机验收的项目

以下在 Windows 构建环境无法验证，必须用 iPhone Safari/主屏幕模式实际检查：

- iOS Safari 是否接受 `speechSynthesis` 的 en-US 音色；iOS 上允许 `localService=false` 的系统音色，Android/桌面仍保留更严格的本地音色策略；
- 119 MB 模型首次加载、WebAssembly/ONNX 内存和速度；iOS 可能因内存压力重载页面；
- Service Worker 对模型/音频的缓存是否稳定，离线后能否重新打开；
- 添加到主屏幕后的状态栏、安全区、键盘和滚动；
- 「我的词条」复制的 JSON 在其他设备粘贴能否成功导入。

已经验证的桌面浏览器检查仍适用于这套共享代码：短文/草稿分离、本地翻译、我的词条、响应式布局、新闻和句库音频。没有 iPhone 真机，因此不能把 iOS 体验写成已验证。

## 不能提供的能力

- App Store/TestFlight 安装包；
- iOS 原生 `AVSpeechSynthesizer` 外壳；
- 自动更新；
- iOS 与 Android/Windows 的云同步（仍为本地数据；我的词条用 JSON 手动迁移）；
- 私有域名、HTTPS 证书和托管账号由你提供。
