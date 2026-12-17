# 双端实玩与观器悟法接入抽查
本目录只放可复算的驱动、校验器与小型结果摘录。无游戏 UI、玩家文字或美术改动。看图入口是下载包内的 `browser/gallery.html`，精简版是 `browser/quick.html`。

## 证据的边界
- **正式游戏界面**：桌面 1280×800 的原生鼠标、手机 390×844 的原生触摸视口，Chromium 143；不是实体手机。桌面连续 VP8 实录按 800×500 编码，截图保持原始视口；手机录像、截图皆 390×844。
- **三组独立采样**：组合基点、第一提交、精修后整合候选。本次没有第四个独立运行版本，不重复累计。相同名称的按钮不等于相同版本；每份分发物另有完整哈希清单。17/42/73 分别穿上丝剑、保留木剑、穿上再撤回。它们复用同一合法无进度 V21，后续不注入属性、掉落、对局与胜负。基点和整合候选各有两个纯空白浏览器，不预装 V21、不固定时钟/随机数；后者不冒充三种子对照。
- **正式与实验分开**：新观器悟法尚无正式前端按钮。独立工具 `study.ts` 只调用拟接入正式 Store 及塔内引擎；来自原生生产源码构建，不将演练结果写成实战。其筑基、2000 石/100 精和塔已开放是受控起点；前五层击杀、四层 r1 丝剑、五层 r2 重刀、旧木剑 5 次出战与签契全部来自正式动作。每次点击、付费、取消、实战、恢复两手以及重载均留 V21。实战事件必须与独立的提前试演逐条吻合，且只能由已经接受的实战重新读取。
- **同一把剑，两类写盘口**：B 结果页的换装确认可拒绝写满并恢复，不能据此宣布全部整备入口原子化。额外 `seat.mjs` 从实际塔前整备按钮卸竹剑，以单个本地测试键模拟拒写。其正式旧 A 路径先发布内存再存盘，测试仅观测，不越权修改。复验器的 `--strict-seat` 应在没有 A 线配套修复的组合版本明确失败。
- 三电量档同敌同输入比较线上与已预热断网；本地服务器在断网段物理拒绝每个请求，另记未命中的非致命资源。独立新缓存另测“只打开过主页”的断网重载能否保住可操作主页与未暖整备，区分页面外壳、可用功能与恢复后的真实存档。真实后台与恢复采用独立空白 Mac 正版 Chrome 的同窗原生标签切换；控制客户端先断开，不合成 `visibilitychange`、不模拟冻结。个人 Chrome 配置和真实存档均未使用。

## 复验
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
# 无需浏览器：只读校验提交的缩略记录；此候选冷首屏增加 5,598 B，预期退出 1，而非全绿
node docs/development/V8-26B/browser/verify.mjs
# 把所有浏览器卷解压到同一目录，以实际输入、存档、截图、ffprobe、研究事件重算
node docs/development/V8-26B/browser/verify.mjs --check /absolute/download/browser --source /absolute/candidate-checkout --allow-checked-eof
# 应退出非零，并准确指出是哪种错误，不能把拒绝冒充通过
node docs/development/V8-26B/browser/verify.mjs --negative
node docs/development/V8-26B/browser/verify.mjs --check /absolute/download/browser --phase final-seat --seat-only --strict-seat
(cd /absolute/download/browser && sha256sum -c SHA256SUMS)
```
重新采样：仓外安装 Playwright、Chromium、ffmpeg/ffprobe，分别独立检出或解包三个实际采样的不可变版本、按同一 lockfile 安装并构建。在空证据根目录按 `run.sh baseline|first|r2-integration /absolute/dist /absolute/new-browser` 运行；脚本上方列输入环境变量，整合版的 `STUDY_INPUT` 可用证据包中的 `browser/r2-study/pre-study.v21.json`。Mac 原生标签按基点老驱动 `docs/development/V8-25B/browser/native-hidden.cjs` 的目录约定，复制准确待测 dist 到 `payload/dist`，把基点 `desktop-17/07-five.v21.json` 的逐字节原档复制为 `payload/fifth.json`。用隔离 Mac 临时目录运行 `CHROME_HEADLESS=1 node native-hidden.cjs rich eco still`，取其 `evidence/` 为基点的 `browser/native-base/` 或整合版的 `browser/r2-extra/native-final/`。抽查包里没有完整录像；需完整图账包及对应录像包，在同一目录解压使用。

`--source` 默认逐文件逐字节校验。整合候选录完后，最终仓里的 `src/engine/natalCraft/lifetime/memory26.ts` 只去掉了末尾一个空行（1 字节）；没有通配豁免。用 `--allow-checked-eof` 只放行此路径的两个固定 SHA 且必须验证唯一差异为末尾 LF，其它一律拒绝。研究输入实际共 202 项，最终 201 项逐字节相等，余 1 项按此规则记录在输出；403 个生产分发文件全部原样相等。若使用原始冻结源，不需要该选项。
