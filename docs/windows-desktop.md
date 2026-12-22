# Windows 桌面版（1.24.0）

## 下载与安装

```text
dist/windows/Speak-Along-1.24.0-win64-setup.exe
```

- 适用：Windows 10/11 x64；
- 安装器为 Tauri 2 + NSIS，按当前用户安装，不需要管理员权限；
- 已嵌入 WebView2 Bootstrapper；系统没有 WebView2 Runtime 时会引导安装；
- 安装包未做 Authenticode/商业代码签名，可能出现「未知发布者」SmartScreen 提示；
- 先用发布说明里的 SHA-256 校验文件，再点「更多信息 → 仍要运行」；
- 安装后从开始菜单打开「Speak Along」，窗口标题是「开口练 · Speak Along」；
- 安装包和 Android APK 是两个独立产品，不共享安装位置，也不共享本机数据。

## 桌面版特点

- 不需要 Node.js、不需要另开浏览器、不需要本地服务器；
- 首页、72 句句库、短文阅读、本地英译中、离线新闻、草稿、我的词条都使用同一套前端资源；
- 短文和句库音频随包，不依赖网络；
- 短文点读优先使用 WebView2 的声音；WebView2 没有可用声音时，调用 Windows PowerShell 的 `System.Speech` SAPI；
- SAPI 回退需要 Windows 已安装 `en-US` 语音包；缺少时窗口里会提示缺少离线语音；
- 联网新闻仍然是显式点击才请求 Spaceflight News API，不上传短文或我的词条；
- 桌面版不注册 Service Worker，更新完全由安装包替换应用资源。

## 数据位置

- 桌面版使用 Tauri/WebView2 的本地存储，和 Android APK、浏览器 PWA **不是同一个 origin**；
- 草稿、我的词条、学习进度、收藏只存在本机，不能自动从 Android 或 PWA 迁入；
- 我的词条可以通过 JSON 生成/复制/导入手动迁移；草稿可以复制文本；
- Windows 上通常位于 `%LOCALAPPDATA%\com.speakalong.desktop` 下；卸载或清除应用数据会丢失本机内容；
- 不联网同步，不上传用户文本。

## 已验证和未验证

在构建环境里实际启动了桌面版（通过 `SPEAK_ALONG_WEBVIEW_DATA` 把 WebView2 数据放到构建机 E: 盘），确认：

- 窗口创建成功，标题「开口练 · Speak Along」，URL `http://tauri.localhost/`；
- 首页资源加载，72 句句库可见；
- 短文页可粘贴、分句、显示近音/逐词提示；
- 本地英译中在桌面版成功运行（中文翻译返回）；
- 从 Tauri 调用内置 PowerShell 语音命令能到达 SAPI，但构建机的受限会话阻止了真实发声（`System.Speech` 报语音不可用）；**真实音频需要在普通 Windows 桌面上点读确认**。

安装包已构建并校验 SHA-256；未在干净机器上做完整安装/卸载回归。Windows 10/11 自带 WebView2 时预期可用。

## 构建

见 [desktop/README.md](../desktop/README.md)。

## 暂不支持

- macOS、Linux 原生包；
- iOS；
- Windows ARM64 专用包（当前为 x64）；
- 自动更新、托盘、文件关联、代码签名证书；
- 与 Android/PWA 的云同步。
