# G15 · 问鼎长生

固定基点 `f13a65dc3f95d4845d521ee41505eb85447c16fe`；独立分支 `codex/g15-heaven-and-ascension`。启工前用 `git merge-base --is-ancestor` 核实 G11 `314be514d6a6469e7ea4b66bf111c7a2032e5919`、G12 `4b3a40b1b299c86d58f486b35c7063bac3aacab9`、G13 `3c64f85a6f1b287d7b65806bb41ac37a626a381e` 已合入。只新增 G15 白名单内的四处目录，不进入成熟版或经典版默认路由。

## 试玩与复跑

在仓库根目录用 Node 24（macOS 可把 `/opt/homebrew/opt/node@24/bin` 加到 PATH 首位）。试玩仅使用本任务合成档。不要把玩家存档、既有浏览器资料或其他试玩的端口用于验收。

```sh
npm ci
node tools/rebuild-heaven/run.mjs dev
```

逐项复核：

```sh
npm run typecheck
npm run test -- src/game/heaven src/rebuild/features/heaven
npm run test
npm run build
node tools/rebuild-heaven/audit.mjs
node tools/rebuild-heaven/run.mjs build
node tools/rebuild-heaven/verify.mjs
git status --short --untracked-files=all
git diff --check f13a65dc3f95d4845d521ee41505eb85447c16fe
git diff --name-status f13a65dc3f95d4845d521ee41505eb85447c16fe HEAD
```

Playwright 不写入项目依赖。用系统已有 Chromium（可设 `CHROME` 指向真实可执行文件），或安装到树外：

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --no-package-lock playwright@1.62.1
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
node "$PLAYWRIGHT_PATH/cli.js" install chromium
node tools/rebuild-heaven/verify.mjs
```

## 规则出处

- [R1 九击与八路亲历、R2 飞升/仙阶/回凡](../../specs/current-design/17-heaven.md)为本轮规则；R3 跨界寄信、举界迁人、自立天道不在本轮。普通破境九雷与登临九霄仙劫是两套验收。
- [E3–E4](../../specs/current-design/04-rebirth.md#e3)界定合法携物和道果差额；[V4](../../specs/current-design/21-balance.md#v4)区分固定敌势模型与实际守关。
- [thunder.csv](../../specs/current-design/model/results/thunder.csv)、[thunder-trace.csv](../../specs/current-design/model/results/thunder-trace.csv)和[深渊奖励分账](../../specs/current-design/model/results/abyss-ledger.csv)为只读黄金对照；它们不是运行时状态、玩家练习记录或奖励来源。

## 接线与试玩路径

- 领域入口：[src/game/heaven/index.ts](../../../src/game/heaven/index.ts)。先给本人可调之识、真实明证和适用于本法的变化经验。承留原处，引挪至邻处，消按是否已解/入微付费。身、地、时都必须大于零；预演只示代价和解释，不要把预演返回值写作通关。正式记录保留逐击判断、余耐受、实耗、失配和已用援手，恢复时由初始锁定条件重演。
- 独立试玩入口：[src/rebuild/features/heaven/index.ts](../../../src/rebuild/features/heaven/index.ts)。合成档已有一条可解释的合变明证；默认不借外力。先排一遍承/引/消，正式应雷可主动挂起；重开进入观察模式时须接管写权，再续同一击。九劫完成只取得就绪，不自动登临。
- 飞升预览的空行、空核、铭器互斥。以 G04 物权而非器图录判断试档里的二代空核和归云；候潮早已赠清玄，即使历史载明玩家曾持有，也不会回来。G05 真正提交时，将本次物账事实和资产快照、领域状态、仙源差额与纪元一笔发布，前一代旧账可追溯。关窗、取消与刷新仅改变观察或写者代次，不给材料或仙源。
- 上界先读登临纸再闯深渊、买天赋或从因果镜回凡。独立擂台使用 G12 的实际战果，势压算术投影不授奖；守关失败不升阶。已领进度按历世保存，回凡不会把同一层或同一升阶再发一份。回凡是另一次不可逆提交，世数加一但纪元不动；上界战力不下带。

## 对照与实测证据

| 对照 | 复算基准 |
|---|---|
| 九劫版本迭代 | 最低根基的三组均可付 5,123 条，通关数依次 0、0、8。早期两组只在审计里供比对，正式固定用 68% / 40%。 |
| 低限手算 | 身、地、时初始各 44；「引承承，引消引，引引引」实扣 32,400 识，三处各余 2、8、4，份数 0。 |
| 三变三助 | 初始各 48、10 份，按已签真实三符和相应落处应雷，余 22、15、15，余份 1；摄雷条件真实成立才一次入账 49。 |
| 天门 | 太初真仙起始 42,000,000 气 / 9,500 识 / 30,000 石。十域、二代、两律共 92 仙源；核速 100 / 1,075 / 50 精确映成 62 / 666.5 / 31。 |
| 深渊 | 首层 3、五段 8 / 9 / 10 / 11 / 12 共 53，守关另加 300。整段与拆段同账；重过无新增。 |
| 天赋 | 92 买四象、种庭、推演一阶后余 35，推演二阶后余 5；不出售重复道忆与阵图。 |
| 因果镜 | 世数 +1、纪元与兵解次数不变，回炼气 20 气 / 10 识 / 75 石，再加真实可携部分；熟路上限 r10.2。新一世不会拿旧仙阶攻击进凡塔。 |

[无头审计](audit.json)按四张黄金表核 2,460 行 / 26,082 个字段。另跑真实战果、才阶消费、原件权属、上界回凡及重登不复发。站桩 `abyss.csv` 是 V4 独立对照，不用它决定正式胜负。重登对账从合成的“已修满下一世”起点重新实际渡九击，未模拟两世之间完整 G11 升境。故意改坏对照输入：`node tools/rebuild-heaven/audit.mjs --negative` 按预期退出 1 并报 `thunder.csv:7:可过`；正常路径不改黄金表。

| Chromium 视口 | 逐击恢复 | 天门三择一 | 登临纸 | 五仙阶 | 回凡 |
|---|---|---|---|---|---|
| 390×844 | [续劫](screens/390x844-thunder.jpg) | [交割](screens/390x844-gate.jpg) | [首登](screens/390x844-arrival.jpg) | [大罗](screens/390x844-abyss.jpg) | [新世](screens/390x844-mortal.jpg) |
| 1280×800 | [续劫](screens/1280x800-thunder.jpg) | [交割](screens/1280x800-gate.jpg) | [首登](screens/1280x800-arrival.jpg) | [大罗](screens/1280x800-abyss.jpg) | [新世](screens/1280x800-mortal.jpg) |

附 [三符实助与凝雷盏](screens/1280x800-aided.jpg)，用另外一个合成世界（试玩 URL 后加 `?slot=aided`）。[浏览器记录](browser.json)有实际存档块的校验值、回执链和截图 SHA-256；[验证总表](validation.json)列命令和测试数；[文件清单](files.txt)列本轮新增路径。浏览器实测是 Linux Chromium 桌面及触屏仿真，不是 Safari 或物理手机。

原锁基点 109 个测试文件、1,042 项均通过；G15 定向 5 文件、51 项，全量 114 文件、1,093 项，无跳过。类型检查、默认构建、独立构建均通过。默认构建的 79 个文件与基点逐字节一致；模块图核对 1,850 经典 / 1,709 试玩模块，双向越界 0。

## 验收边界

独立小擂台复用 G12 的确定性 120 Hz 战斗，并在深渊结算接入 R2 的护候、削定和五域相位；守关采用归一战局与本人应法，不照搬旧版仙尊整套场景动画。八路证据的校核留在领域；默认合成档以通才自应，辅助档实际消耗签定三符并摄雷。两档只读取各自的 G05 库，不触碰真实存档，不替完整上界经营、世界迁移或跨设备同步落档。

下游时间接线可用 `settleAbyssWatch(state, throughMs)` 写入**已验证的累计有效实守时长**：分段保存余量、每小时用独立 G03 随机流、空池不抽；仙纹与道韵按实际时段结算。试玩不会把设备时间、停在菜单或刷新当有效实守。玩家本世回凡后可看三个页签各自的史页，不在这张单屏自动重走整条凡间修行链。
