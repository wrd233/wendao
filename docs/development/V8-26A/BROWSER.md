# Chromium 外置复跑

桌面鼠标 1280×800 与移动触摸 390×844；生产构建只由回环服务提供，所有档与用户浏览器隔离。正常流程点击正式界面，不通过调试脚本完成实际闯关。跨浏览器进程的受控时钟样本、故障注入与主动触摸会分开记账。浏览器并不是实体手机功耗实验。

准备 Node 24、原项目锁、仓外 Playwright 和可运行的 Chromium。云端 Chromium 测试使用 Playwright Core 1.58.2、Chromium 158.0.8127.0 及同版 Playwright 的 FFmpeg 视频组件；系统 Chromium 路径失效时，使用仓外浏览器，不改项目依赖。定位真实浏览器可用具体版本的 Chrome for Testing 或另一已安装 Chromium。示例：

~~~sh
export PW_PATH=/absolute/external/node_modules/playwright-core
export CHROME=/absolute/chromium
export PLAYWRIGHT_BROWSERS_PATH=/absolute/isolated/playwright-browsers
node "$PW_PATH/cli.js" install ffmpeg
PROOF=$(mktemp -d)
bash docs/development/V8-26A/replay-browser.sh baseline "$BASE_DIST" "$PROOF"
bash docs/development/V8-26A/replay-browser.sh round1 "$ROUND1_DIST" "$PROOF"
bash docs/development/V8-26A/replay-browser.sh round2 "$PWD/dist" "$PROOF"
node docs/development/V8-26A/browser-ownership.mjs round2 "$PWD/dist" "$PROOF"
CASE="$RAW_BATTLE/cases/10-3301-fresh-held.json"  # 对应 battle 审计的正式败局见证；见 BATTLE.md 实际路径
node docs/development/V8-26A/browser-practice.mjs --case "$CASE" --out "$PROOF/round1/practice" --phase round1
node docs/development/V8-26A/browser-practice.mjs --case "$CASE" --out "$PROOF/round2/practice" --phase round2
node docs/development/V8-26A/browser-audit.mjs --check "$PROOF"
node docs/development/V8-26A/browser-audit.mjs --negative "$PROOF"  # 必须非零
~~~

第 1 轮是保存/装备过渡候选，第 2 轮是最终候选。实际阶段由各记录中的 HTML SHA 区分。第二轮输入必须与基点样本字节相同；外置包的原始录像、V21 与截图可单独对账，不需要生成新的 R1 来替换历史。两轮之间查出的问题与没有改动的正式界面边界见 POLISH_LOG.md。

- 每轮 6 条正式主路：吐纳、开穴、前五层、同敌试演、三种装备决策、原敌再战、手动失利与重试、出塔刷新。复跑脚本串行避免浏览器和压测并发耗尽内存。保留失败尝试的独立记录，不计入成功。
- 跨进程样本真正关闭并重启 Chromium，唯一复用本轮临时资料，任意两次都不借用个人浏览器。8→7→8→9 小时须为 120/120/120/135 次扫荡，571/571/571/633 灵石。
- 三档功耗的断网恢复用已经访问保存面板的缓存，拒写通过测试环境的主键故障注入，并非填满真实设备存储。等同输入的三档正式战斗以实际结果核对。后台用受控可见性在真实 Canvas 上测零绘制，另收集可信 pagehide；后者只证明真实导航发生，不代替系统切后台实机验证。资源边界见原始控制台记录。
- 冷启动无任何手动输入，实际请求与原始解码内容单独计量。Vite 构建的自报 gzip、同机静态 gzip/Brotli 与浏览器协商转移字节是三种不同读数。

附加保存会话验证台让同源的两个真实标签页共享浏览器 localStorage。先拒绝从旧主档写入，再让两页都读同样字节、仅改已付凭据；后写旧页依然被拒，第三页重读正确时段。用受控时钟，不冒充随机系统调钟，也不把独立验证台当玩家页面。

冷启动实测两端都维持 14 条同源请求（10 条 HTML/JS/CSS，4 张既有场景素材）。基点与最终版本已解码 HTML/JS/CSS 为 1,090,476→1,090,269 B。此 HTTP 传输的正文观测为 406,027→406,619 B，不能与按文件离线压缩的 +609 B 混报。
