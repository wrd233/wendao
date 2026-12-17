# V8‑15B · 夺脉流程复验

- 固定基点：`11a3ac41087390bf323a3bbfb76864c79d5f9673`。
- 交付分支：`codex/v8-15b-sect-world-rts-mastery`。
- 设计与机制：[DESIGN.md](DESIGN.md)；两轮视觉复核：[POLISH_LOG.md](POLISH_LOG.md)。
- 仅使用合成角色，在隔离浏览器运行；未读取个人浏览器的档案。

## 复跑

macOS 使用 Homebrew Node 24：

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm ci
npm run typecheck
npm run test
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node src/engine/meridianDao/audit.ts
node docs/development/V8-13A/projection-audit.mjs
node docs/development/V8-13A/replay-audit.mjs
npm run build
node docs/development/V8-15B/scope-audit.mjs
```

首屏验证需另有一个干净的基点工作树，双方均用原锁 `npm ci`。脚本从生产 HTML 跟随静态模块与预载，不把空闲调度的后续场景算作冷首屏：

```sh
git worktree add --detach ../wendao-15b-base 11a3ac41087390bf323a3bbfb76864c79d5f9673
(cd ../wendao-15b-base && npm ci)
node docs/development/V8-15B/build-audit.mjs ../wendao-15b-base
```

浏览器用独立目录安装 Playwright 1.62.1 并选用 Chromium 143。下方命令自启停回环预览、创建隔离上下文，截图、报告输出到新临时目录。也可用 `V8_DIST` 指定独立生产构建产物。

```sh
pw=$(mktemp -d)
npm install --prefix "$pw" --no-save playwright@1.62.1
PW_PATH="$pw/node_modules/playwright" CHROME=/path/to/chromium \
  node docs/development/V8-15B/browser.mjs final
```

## 基线与验证口径

固定基点全量 **146 组 / 1,244 项**。正式宗门战斗引擎、桥接结算、原地图数据与 V21 读写不改。沙盒用原规则与隔离初态，确定性记录：中脉转青后反扑触发于 **6.82 秒**、**9.96 秒**提示施展真实主帅大术、**17.28 秒**进入双路合围、**25.58 秒**真实取胜。两路先后可换，错点以及同一路重复下令不会推进演练。

浏览器桌面为 1280×800，手机为 390×844 的触控和高 DPR 模拟。隐藏页回归使用 Chromium 内受控可见性事件与绘制计数，不是物理手机功耗测量。另测自然运行以及将世界自动计时单独静止的回放，用于区分正常挂机写档和演练副作用。正式接战、双端触点和演出仍由真实事件驱动。

## 冻结版本结果

- 原锁干净工作树：Linux x86‑64，Node **24.24.0** / npm **11.21.3**。云端等价复跑；macOS Homebrew 路径供本机复验。
- 全量 **152 组 / 1,275 项**（增加 6 组、31 项），无跳过。类型检查、生产构建、天道 **3 卷**均通过。天道、脉道、投影 **5,425 步**与重放 **365 检查点**的审计输出与冻结基点逐字节一致。
- 最大生产块 **376,376 B**，无 >500 kB 告警。冷入口 JS **−5 B**，CSS **0 B**，HTML **−106 B**，三者 gzip 合计 **−26 B**。统计从 HTML 的脚本、样式和静态预载递归展开。没有新增直达冷入口的宗门模块。[构建图与体积](build-audit.json)
- 首轮分包试验有 **+142 B** 冷 JS：新增的是懒块路径索引，并非执行了演练。修正为战局与演练共用按需载荷、山河图入口门与画卷分开；地图与其样式一起取回，消除丢样式后重试裸显。
- 独立接力在双端复现并修复“焦点在暂歇钮但空格被地图回正吞掉”。两端均验证战中开练、Esc 回焦、恢复无补时、隐藏零绘制以及直达灵脉、救援、出征、换帅、召回、兵法五试和敌宗演武。[独立红绿对照](relay-audit.json)
- 生产产物逐文件指纹、旧审计对照和运行时代码指纹：[verification.json](verification.json)。
- 冻结生产包两端终验：**12** 个独立上下文、**334** 次操作、**88** 次采样，**1,210 / 1,210** 个可见控件中心命中、最小 **44 px**；聚光最大差 **0.38 px**。正式玉壶浅脉双端实胜，分别 **18.52 / 18.26** 战局秒。隔离停表与自然运行的存档对照均通过；整份 V21 强制重存后字节相同。两轮故障、修正与 90 张精选图的索引见 [POLISH_LOG.md](POLISH_LOG.md)。
- 终版截图与采样：[browser-final.json](browser-final.json)；证据静态复查：`node docs/development/V8-15B/browser-evidence.mjs`。
