# G18 · 千层图谱与实时水墨战场

固定基点 `29ded0994061d0c62f1e0b5033ed020c2f364eb7`，交付分支 `codex/g18-content-atlas-and-canvas-arena`。本任务不依赖 G17 的未合入代码，也不接管默认游戏入口。所有演练在独立页面中运行，不发真钱、物品或战绩。

## 复跑

使用 Node 24 与仓库原锁。Mac 可把 Homebrew 的 node@24 加到 PATH。浏览器依赖在仓库外安装，不改项目依赖。

```sh
npm ci
npm run typecheck
npm run test -- src/game/content src/rebuild/arena
npm run test
npm run build
node tools/rebuild-arena/audit.mjs
node tools/rebuild-arena/run.mjs build
node tools/rebuild-arena/verify.mjs
git status --short --untracked-files=all
git diff --check 29ded0994061d0c62f1e0b5033ed020c2f364eb7 HEAD
```

## 规则来源与边界

- 内容参照 `20-content.md` U1–U3、`07-treasures.md` H1–H2；签发表仅用于审计，不作运行时素材。
- 战场参照 `06-combat.md` G1–G4 与 `19-art.md` T3；逻辑钟、画面刷新和输入录像分别核对。战场的安全性不靠颜色，减少动态设置不会关闭必要判定。
- UI 为独立试玩，不接既有库存、战绩或默认存档。合成对照不代替真实上线的角色数值授权，也不把云端 Chromium 帧耗外推到没有测试过的机型。

签发基线有 1,293 项测试。云机并行负载下，签发基线的既有 G05 用例曾触发其原 5 秒超时；仅在复跑环境设置 `VITEST_MAX_WORKERS=1` 来避免抢核，基线全过，没有改变断言、超时、配置或测试名单。

## 公开入口

- `src/game/content/index.ts`：`towerFloor(50)`、`towerPhase(50, 168, '回', 80)`、`towerForecast(50, 96)`、`generateTowerAtlas()`。层号按 1–1000 检查；样品与二访是纯投影，只读已确认上游事实，不生货或真奖。
- 同一内容入口导出器型、套装、功法、合击、器性条件、洗练与定作、铭雷和证据目录。替位只补件数，未拿真物不补物性。洗练按案号、权限与真资源审查；待选时不交割。领域函数给出所需的数据与提案，实际扣款、锁物及保存归集成层。
- `src/rebuild/arena/index.ts` 导出可挂载 `ArenaStage`。底层 `engine/index.ts` 的 `createArena / queueInput / stepArena / exportReplay / replayArena / arenaResult` 可脱离 DOM 复用；输入只在下一逻辑刻生效。同一 JSON 包的 `replay` 为输入白名单与配置，`result` 是待核的输出，不作为伤害输入。
- 独立入口 `node tools/rebuild-arena/run.mjs dev` 或 `preview`；默认 `http://127.0.0.1:48811/tools/rebuild-arena/` 与 `http://127.0.0.1:48812/tools/rebuild-arena/`。键盘方向键或 WASD 移动，Shift 极闪、E 化解、Q 战技、R 神通；手机用摇杆与屏幕按钮。神识开关与留招可在原局操作，不刷新冷却。战报可导出，再用 `node tools/rebuild-arena/audit.mjs --replay <录像.json>` 无头核对。
- `verify.mjs` 输出 Chromium 实际交互、录像与截图到仓库外新目录；`PLAYWRIGHT_PATH` 注入项目外 Playwright，`CHROME` 选浏览器，`G18_VIDEO=1` 额外录制可播放 MP4（系统需有 FFmpeg 和 ffprobe）。实际帧耗窗口不截图、不录屏、不改时钟；P50/P95/P99 区分浏览器 rAF、提交间隔、Canvas CPU 提交时间。单独的极闪边界验证用可控浏览器时钟，不计入性能窗口。

## 无头审计摘要

千层 `tower.csv` 8 列 + `encounters.csv` 14 列共 22,000 格，无差异。含 14 域王、6 峰影、1 玄鳞、179 巡王、800 群战；90 种队形组合，分域去重 679；14 域 1,104,480 相位点、31 处六拍预告、14 样品与 28 条再访路径。器法四表 91 行、1,175 格无差；12 后天纹、12 铭雷、真五星十淬抗量 18。42 张宗战图与原配置对齐、40 类实证与 664 上限、300 行历世对账。另验 G09 寒潭两路 42 条实击；镜头、慢速、暂停不参与逻辑结算。

## 浏览器证据

- [手机青林群战](screens/390-02-grove.png)
- [手机减少动态：白尖、虚线和余拍](screens/390-11-quiet-warning.png)
- [桌面寒潭冰相](screens/1280-04-ice.png)
- [桌面化解来势](screens/1280-07-parry.png)

仓库内为开发验收截图节选，干净复跑的全套截图、按刻 JSON、回放 MP4、原始帧样本和汇总见脚本打印的验收目录。压测 `node tools/rebuild-arena/stress.mjs` 为独立过量投放实验，不代替真实交互或实时帧率：在画图调用前拒绝超限，剑体、特效、跳字、墨粒桌面分别封于 112/40/32/96，手机墨粒 32，减少动态时为 0。

首次移动用例出现二进制浮点尾差，3.6 步/秒改用等价的 3/100 步每刻后保留原断言。首次浏览器帧样本发现近 60Hz 的时间戳误差会积累到绘制阈外，修正仅渲染时钟对齐，不改 120Hz 推进、战斗数据或输入排队。单独压力实测还核对了溢出预算，画面省笔不省命中。复跑指标应以最后一次记录为准，不用旧截图推断帧率。

- [audit.json](audit.json) 完整无头核查
- [files.txt](files.txt) 单独新增范围

修复前保留的两次 8 秒 Chromium 试跑中，Canvas CPU 提交 P95 为手机 1.8–2.4ms、桌面 2.4–2.9ms；有掉帧时观察到 rAF 或提交间隔 P95 为 33.3ms。重新喂入实录时间戳后，修复前多丢的提交机会全部消除（390 的 430/446 → 446/446，1280 的 430/434 → 434/434）；这是时间戳复算，不宣称已达到所有机器稳定 60。最终干净运行的帧率、卡顿次数和原始样本由验收包 `browser/report.json` 与两份帧样本给出。

首个干净快照另外捕获 React 类型重载把可选初始配置当成未知属性的问题。修正 `ArenaStage` 入口的参数签名后，保持原来的初始配置默认值和测试，重新从干净快照执行。
