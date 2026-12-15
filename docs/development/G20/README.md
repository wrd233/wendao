# G20 · 万象合龙

固定基点 `1e1e4fcdb9554bd7d76a9189deaaca1357ae5036`；交付分支 `codex/g20-arena-atlas-wiring-and-polish`。只改成熟入口、主卷与战场界面、独立工具和本交付目录；不改领域核、G05 存储与运行时、特性目录或经典入口。不合并，不部署。

## 试玩和复跑

仓库根使用 Node 24 与原锁。macOS 可先运行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。

```sh
npm ci
node tools/rebuild-ui/run.mjs dev --port 47061
# 或用独立生产预览
node tools/rebuild-ui/run.mjs preview --port 47062
```

打开输出中带 `/rebuild/` 的回环地址；Ctrl+C 停止。用临时浏览器资料验证。刷新、重启后若沿用同一浏览器资料、主机与端口，会回到同一 G05 卷；切换端口则是另一个浏览器来源。

```sh
npm run typecheck
npm run test
npm run build
node tools/rebuild-arena/audit.mjs
node tools/rebuild-ui/run.mjs build
node tools/rebuild-ui/verify.mjs
git diff --check 1e1e4fcdb9554bd7d76a9189deaaca1357ae5036 HEAD
```

Playwright 放在仓库外，不改原锁。导出 `PLAYWRIGHT_PATH` 指向独立 Playwright 包目录；指定已有 Chromium 可执行文件时，用 `CHROME`。例：

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --no-package-lock playwright@1.62.1
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
node "$PLAYWRIGHT_PATH/cli.js" install chromium
node tools/rebuild-ui/verify.mjs
```

## 主卷怎样收战报

1. [总卷会话](../../../src/rebuild/app/grandSession.ts)按本人、当世、层数、已戴兵形、甲乙与实效配置，生成入场凭据并绑定分支、指针及所见源版本。未开战、撤出以及仿影不写账。寒潭实战接在第 49 层之后；回看旧战仍不发真赏。
2. [ArenaStage](../../../src/rebuild/arena/ArenaStage.tsx)只交输入录像和逐击结果。120Hz 逻辑与画布绘制解耦；托管/亲控、按键/摇杆发生在同一逻辑轴。试锋允许换层换形，不拥有入账回调。
3. [战果核验](../../../src/rebuild/app/g20-arena.ts)重算入场配置，再用无头逻辑从第零刻重放，核对终局、血量和逐击，而非相信界面的输赢。落笔沿用单一 G05 事务；受益实物、首通、功德、回执和《长生录》一起发布。若本卷改变或录像与前置不符，不发奖；回执原号重试不重复入账。
4. [物篇工单](../../../src/rebuild/app/g20-forge.ts)先展示 G18 核价与真物，再由总卷核版本、物权、材料及可用灵石和神识。只翻图鉴或取消预览没有交割；有待选或未决工序时仍按旧器生效。器谱和套装件数区分已见、真有、已装、可用替位。

## 一屏导航

底栏收为 **仙山、修行、洞府、锁妖塔、物篇、人间、长生录**。因果镜、轮回、天门归修行；炉田归洞府；寒潭与图谱归锁妖塔；故人、宗门、九州归人间。开卷、仙山目标所指的天门、芦津初夜的已有直达入口保留；导航只改变看卷的位置，不落笔。每层画布、书卷和滚动区的读数均使用同一卷。

## 验收证据

[浏览器记录](browser.json) · [截图](screens/) · [包体对比](bundle.json)

浏览器使用隔离资料与合成导入卷；真实指针、实物、回执与事实从同一 IndexedDB 只读交叉核对。视口验收不等同于物理手机、iOS Safari 或持续 60fps 的承诺。经典版的既有体积提示与成熟版独立分包告警分开报告。

高塔图谱与实战前沿共用一条通行水线；51–1000 层可查、可试锋，真战仍须从合法前沿逐层推进。镇妖和探幽继续使用前 50 层既有 G12 功能；不会拿新战场胜利冒充 G12 可持续、同态且无耗的驻防许可。器法效果以已佩用真物和确实支持的数值接战，不把目录里的条件性触发或未拥有的器物折算成常驻伤害。

### 数值与验证小结

- Linux x64，Node 24.24.0、npm 11.21.3、Vitest 5.1.2、Playwright 1.62.1、Chromium 158.0.8127.0。干净源树全量 **1,492/1,492**（152 套件；基点 1,452 项，新增 40 项），无跳过。共享负载下，未改的基点 G08 大用例首次超过原有 5 秒限制；相同基点定向 16 项复过，冻结版全量串行复跑不改断言、不放宽时间限制。
- G18 审计仍为千层两份黄金表 **22,000 格零差异**、器法 **1,175 格一致**、360 份无头对照，以及寒潭旧战的 42 条黄金战报一致。旧战审计与本轮第 5、50 层实战使用不同入场条件。
- 独立版最大 JS 从 **1,043,800 B → 317,827 B**，各块均低于 500,000 B，**0 个 Vite 告警**。首屏 JS 从 1,045,846 B 增至 1,148,490 B（包含冷读核验所需领域代码；Canvas 渲染、图谱和器法界面按需加载）；分包不是总下载量减少。经典版默认入口反向引入为 0，79 个默认产物逐字节一致，经典版原有的大块提示未改。
- 桌面 1280×800、手机模拟 390×844，以及 320×568、844×390 减动布局，总计 876 次操作、822 次只读核账、10,148/10,148 控件中心命中；观测最小 44×44，无外层溢出、控制台错误或经典档访问。双端真实第 5 层 348 刻、4 笔战报、余血 2,820，实得旧鳞与寻宝令；寒潭第 50 层 1,620 刻、19 笔、余血 1,380，实得寒髓×3、寻宝令与寒潭见闻图。两场各记功德一次，刷新后回执和材料仍在；1000 层仿影结束前后余额、层数、回执数和指针均不变。
- 千层仿影八秒测窗，云端提交帧率 **49.457 / 58.250 fps**（桌面 / 手机模拟），绘制耗时 P95 **3 / 1 ms**，浏览器帧回调间隔 P95 **24 / 19 ms**。60fps 是目标，不能把该环境结果报成稳定 60fps。桌面测窗首帧包含启动时累积；完整时样见录像目录。
- 公砧通过 V20 合成迁入取真器和有来源的实账，验洗练预览取消、确认、换纹，九击铭雷与换新，定作 900 工秒工单与跨刷新。还复验芦津首丹、赠候潮、V20/V21 预览/取消/落笔，以及合成大乘卷九击挂起、刷新继续、飞升回凡。未打开真实玩家档。

代表图：[桌面实战](screens/desktop-tower-live.jpg)、[手机寒潭](screens/phone-frost-live.jpg)、[手机千层图谱](screens/phone-atlas.jpg)、[铭雷预览](screens/desktop-mark-preview.jpg)、[手机洞府首丹](screens/phone-first-pill.jpg)。[可独立播放/验证的录像与帧样本](recordings/)按尺寸与场次命名：

```sh
node tools/rebuild-arena/audit.mjs --replay docs/development/G20/recordings/phone-frost.json
```
