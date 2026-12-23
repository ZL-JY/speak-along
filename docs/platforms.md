# 手机、平板与桌面

开口练的界面是同一套 HTML/CSS/JS，按窗口宽度切换布局；Android App、平板和桌面 PWA 共用同一份前端资源。

## iPhone / iPad

没有原生 iOS 安装包。共享前端已准备成公网 PWA：Safari 打开 HTTPS 地址后「分享 → 添加到主屏幕」即可。需要先由 GitHub Pages 或 Cloudflare Pages 提供公网地址；部署和真机验收步骤见 [公网 PWA 部署](pwa-deploy.md)。目前没有公网 URL，也没有 iPhone 真机结果。

## 三档布局

| 宽度 | 首页 | 短文跟读 |
| --- | --- | --- |
| 小于 760px | 单列，底部三项导航 | 单列，输入区在上、结果在下 |
| 760–1023px | 双栏：示范卡 + 分段工具，底部导航 | 单列，内容最大 940px |
| 1024px 及以上 | 左侧导航卡 + 右侧双栏练习区 | 左侧输入区（滚动时吸顶）+ 右侧结果 |
| 1440px 及以上 | 导航 224px，练习区加宽 | 输入区 400px，结果区加宽 |

桌面首页的导航从底部移到左侧；移动端仍保留底部导航。页面在 390、820、1024、1440 四个宽度由 `tests/responsive-check.cjs` 检查，不允许出现横向滚动。

## Android 手机和平板

- 安装包：`dist/speak-along.apk`（1.24），Android 8.0（API 26）及以上。
- 平板使用同一个 APK，不需要单独打包。
- `AndroidManifest.xml` 已声明 `resizeableActivity` 和 large/xlarge screens；横竖屏切换由 WebView 重新布局。
- 手机仍是单列 + 底部导航；平板 820px 左右是双栏 + 底部导航；大屏平板横屏会进入左侧导航布局。
- 短文草稿分为两份：个人短文和最近新闻分开保存；随机新闻/联网新闻不会覆盖个人短文，清除个人短文后仍可恢复最近新闻。草稿存在本机 `localStorage`；换浏览器、清除站点数据或卸载 App 会丢失。随机新闻是随包离线内容（当前 2026-12 包）；「联网刷新最新新闻」是显式操作，只请求 Spaceflight News API，不上传短文，10 秒超时、一次重试，失败时显示「改用离线新闻」。
- 「我的词条」只保存在本机 `localStorage`，JSON 复制/导入由用户主动操作；不上传。
- Android 1.24 起声明了 `INTERNET` 权限，但只在用户点「联网刷新最新新闻」时发起请求；没有自动联网、后台同步或上传短文。

## 电脑

### 本地预览

双击项目根目录的 `preview.cmd`，或在项目目录运行：

```powershell
node tools/preview.cjs --open
```

需要 Node.js 22 或更新版本。命令会启动只监听 `127.0.0.1` 的本地服务器，默认地址是 `http://127.0.0.1:4173/index.html`。固定端口是为了让安装后的 PWA 一直使用同一个 origin；端口被占用时设置 `SPEAK_PREVIEW_PORT` 换一个。短文输入框支持 `Ctrl+Enter`（macOS 为 `Cmd+Enter`）生成练习。

Windows 上如果浏览器没有可用的本机 `en-US` 音色，短文播放会调用 `tools/preview-voice.ps1`，默认使用系统自带的 Windows PowerShell 5.1，也可以用 `SPEAK_POWERSHELL` 指定 PowerShell 7。

### 安装成 PWA

用 Edge 或 Chrome 打开本地首页后，地址栏右侧会出现「安装」入口；安装后以独立窗口运行。PWA 依赖：

- `android/assets/manifest.webmanifest`：名称、图标、`start_url`、快捷方式。
- `android/assets/sw.js`：缓存首页壳、脚本、词典和音节表；模型在首次翻译后按需缓存。
- `android/assets/icons/`：192、512 和 maskable 图标。

PWA 的缓存名是 `speak-along-1.25`。改动前端资源后要同步改这个版本号，否则旧缓存会继续提供旧文件。已经在旧版安装过 PWA 的，重新打开一次并刷新即可切到 1.25。

安卓 1.25 的语音兼容性：默认仍只用离线 en-US 音色；小米等只提供在线音色的系统引擎会在缺少离线音色时显示「使用在线语音」按钮，点击前明确提示文本会交给系统语音服务。没有可用音色时会区分引擎未启动与只有在线音色的情况。

### PWA 的边界

- 本地预览需要 Node.js；PWA 安装后可以在没有网络时打开已缓存的页面和词典，但短文翻译模型和示例句库音频不预缓存，必须在首次使用时加载一次，之后才可能命中缓存。要完全离线使用，先在联网状态播放一次要用的音频并翻译一次短文。随机新闻本身是离线文本；只有点「联网刷新最新新闻」才会访问 API。
- 本地语音仍依赖 `preview.cjs`；关闭本地服务器后，桌面 PWA 只能用浏览器自带语音。Android App 使用系统 TTS，不受这个限制。
- Windows 桌面版已有独立安装包：`dist/windows/Speak-Along-1.24.0-win64-setup.exe`（Tauri 2 + NSIS）。它读取同一套前端资源并随包，不需要 Node.js；桌面版的数据 origin 与浏览器 PWA、Android 分开，不自动同步。安装器未做商业代码签名。详见 [Windows 桌面版](windows-desktop.md)。本地预览/PWA 仍保留，适合开发和快速试用。

## 验证

发布前完整检查见 [release-audit.md](release-audit.md)，APK 校验值见 `dist/SHA256SUMS.txt`。

```powershell
node tests/responsive-check.cjs
node tests/medical-platforms.cjs
```

会在 `build/` 生成：

- `responsive-index-phone.png` / `responsive-index-tablet.png` / `responsive-index-desktop-small.png` / `responsive-index-desktop.png`
- `responsive-reader-tablet.png` / `responsive-reader-desktop-small.png` / `responsive-reader-desktop.png`
- `medical-tablet-1.24.png` / `medical-desktop-1.24.png`（医学 + 生信 + 多邻域 + 技术 + 通用试点段落，全部有 IPA/谐音）

并检查：

- 390px：单列、底部导航、无横向溢出。
- 820px：双栏、底部导航、无横向溢出。
- 1024px：左侧导航、双栏、无横向溢出；短文页输入区与结果区并排。
- 1440px：左侧导航、双栏、无横向溢出；短文页输入区与结果区并排。
- PWA manifest 可解析、service worker 激活、缓存中存在 `reader.html`。

Android 平板仍建议在真机上检查系统字体缩放、横屏和安全区；浏览器截图不能完全代替 WebView 真机测试。
