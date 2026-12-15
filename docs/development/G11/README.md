# G11 · 初入仙途与主动轮回

固定基点 `364d0bc9c383b6276534b9677ac858265d479560`，交付分支 `codex/g11-cultivation-and-rebirth`。经远端读取并核验 G02 `b375569efa6da4fa1a27b0cd3fca7bbbdaec3799`、G04 `0443b7a0161d38e02421fe45f63f3c94410ee4f8`、G07-plus `445906971e7f30915a36184904ad7b07147205eb` 均为祖先。本任务不改正式入口、已有源码、依赖或存档。

## 运行与复核

Node 24，沿用原锁。macOS 可先把 Homebrew 安装的 Node 24 加到 PATH。默认 npm 缓存受限时用仓库外的临时缓存。

```sh
npm ci
npm run typecheck
npm run test -- src/game/cultivation src/game/rebirth src/rebuild/features/cultivation
npm run test
npm run build
node tools/rebuild-cultivation/simulate.mjs
node tools/rebuild-cultivation/run.mjs build
node tools/rebuild-cultivation/verify.mjs
git status --short --untracked-files=all
git diff --check 364d0bc9c383b6276534b9677ac858265d479560 HEAD
git diff --name-status 364d0bc9c383b6276534b9677ac858265d479560 HEAD
```

浏览器工具仅在仓库外配置。参考：

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --no-package-lock playwright@1.62.1
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
node "$PLAYWRIGHT_PATH/cli.js" install chromium
node tools/rebuild-cultivation/verify.mjs
```

如官方 CDN 无法访问，设置 `CHROME` 为现成的 Chromium 真实可执行文件（不是缺二进制的包装器），重试时不修改原锁。浏览器测试必须走独立生产 URL 和干净的合成档，不直接调用组件内部状态充当实际操作。

## 对账口径

- [首局 B1–B2](../../specs/current-design/01-journey.md)、[修行 D1–D4](../../specs/current-design/03-cultivation.md)、[转世 E1–E4](../../specs/current-design/04-rebirth.md)、[数值 V1](../../specs/current-design/21-balance.md) 是规则依据。 `params.csv` 用于逐行参数核对，`standard-gates.csv` 用于比较场景时点，`turns.csv` 用于比较选定策略的实复历时。
- 首局基础账：净需 220 气（150 + 6×15 − 初气 20）以每秒 1.5 获得；炼气圆满 1,800 气以每秒 2.25 获得。合计 946⅔ 秒填满门槛。V1 示例另有 66 秒决定与守雷，约 16.8778 分完成。该用时不是对真人阅读、探索或反应速度的承诺。
- E2 只用自身算术参照：r5.0 约 1.671455 小时，r5.1 约 1.938122 小时，r5.2 约 2.338122 小时，r10.2（已证四类）约 2.614706 小时。r10.2 指实际落入末小重，尚未再填该小重最后 50%。模型 CSV 中开窗、外供、选择时长与路径不同，不能与纯修结果冒充同一配置。真实脚本结果另列。
- 雷谱独立核对目标：筑基伤害和 84、纯自守余 16、末击全护余 31；金丹伤害和 94；大乘伤害和 224，七次指派护识应耗 238、余耐受 9。普通九雷不是飞升九霄仙劫。

## 接线边界

- 领域主入口是 `src/game/cultivation/index.ts` 与 `src/game/rebirth/index.ts`。修为推进用 G02 的数值和事件契约、G03 的事件与精确余量。灵石燃用、凝露、护符、真器及留世动作经 G04；无法开足批次时不用赊账，碎石余角只续燃。各小段与关前的气都应以当前余数、累积和对应履历解释，不能从画面四舍五入后的数字反推。
- 问心可以独立受理。再次入雷须核当前门槛，已成立的镜证不必重做。普通雷的九个相对击点只解释展示次序；原子受理不重复把 14.85 秒算进控制器的决策与守雷预算。正式飞升不套用这份普通雷谱。
- 可信实证由对应领域提供，结构化校核不把试影当真事、也不把预览变成奖励。当前试玩只把实际实现的关口行为接入；未合入上游各道证、真正塔层、完整洞府和其他外域生效点不在这里伪造。丹相、天命的外域规则接口不等于已在所有玩法出手。
- 兵解预览是纯计算；已签的交接、世数、一次道果、天命游标和 G04 资产在一笔 G05 发布。不把护识回填当成付款、制符或交易的神识；已有旧证未经实际到点不算复境。玩家未选命前，纯自身的显式授权可先走，但未选命格的效果不启用。
- 独立试玩使用合成世界，不接经典版、G06/G08–G09 实验档或用户现有世界。刷新后优先回读完整提交；G05 已有其他写者时，只有明确接管后才继续签字。

## 无头对账记录

[节奏与关口输出](timing.md) 附机器可读 [JSON](simulate.json)。`params.csv` 12 行 × 13 项无差异；首世标准前三关的落境绝对时间与 V1 向量仅有毫秒取整差。16 个实际达到的旧峰逐一转世，按任意切点、阈值前后 1ms 以及序列化重读复算；有加快及无加快两组均对照 `restore.csv`。不同日程和供给的 `turns.csv` 行单列，不混作同条件验证。

## 试玩与浏览器证据

```sh
node tools/rebuild-cultivation/run.mjs dev --port 48111
# http://127.0.0.1:48111/tools/rebuild-cultivation/
node tools/rebuild-cultivation/run.mjs preview --port 48112
# http://127.0.0.1:48112/tools/rebuild-cultivation/
```

这两条命令分别绑定独占回环端口，用 Ctrl+C 停止。使用相同浏览器、主机名、端口再打开才是同一合成存储域。组件 `CultivationFeature` 可从特性入口单独挂载。完整相对文件路径见 [交付清单](files.txt)。

[截图与浏览器实测索引](screenshots.md) 保存关键画面和全部证据文件名。双尺寸验收从 0.0 真点六穴、比较三种九雷护法、合流失利再试并定丹相、在元婴取消镜面后正式落笔，再分两条真实路径（携石先修 / 携器等命）跨刷新回到原峰。校验原始 G05 帧校验值、资产账、只读接管及随机流，不从画面文字推断保存成功。

## 验收环境与未验项

- Node 24.24.0、npm 11.21.3、Vitest 5.1.2、Playwright 1.62.1、Chromium 158.0.8127.0。参考向量与干净运行的 JSON 按字节核对；默认经典版的 79 个构建文件与固定基点逐字节核对。
- 390×844 为触控与减动模拟（42 操作、4 次刷新、15 图），1280×800 为桌面（45 操作、5 次刷新、15 图），未测 Safari 或手机真机。初轮因用户界面护器的正式标识与脚本预期不同，检查立即失败；脚本随后改为该护器的实际 G04 标识，并继续核对权利、余额、帧校验值和每一步断言。手机页面末项动作露出在独立复测中已确认。
- 引擎能到凡身大乘，保留真仙参数行，不代做飞升九霄仙劫。单屏体验覆盖本次定向路线（首世至元婴初、首次轮回再复元婴初）；不模拟所有高境 UI、真塔首战、真人操作时长、真实离线墙钟和跨设备存档。D4 本源债和封护以已核的数据作为输入，不自动生成外域风险。
- 初世真器与低境相符；继承真器封护时可查身份、原来的来源和在位试用说明，G04 不将其视为可自由使用、转赠或卖的库存。低境在位试用的实际战斗效果仍留给消费领域。
