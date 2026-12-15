# G08–G09 · 候潮赠剑与寒潭再战

固定基点 `23a0005953fe2f4cb871f38b14c86b48f9492ddf`，交付分支 `codex/g08-g09-gift-and-combat`。本包只新增 G08/G09 独占目录。没有接入经典版、G06 导航、G07、真实存档或任何部署。本页是接手入口。

## 从一晚开始

需要 Node 24。以下命令均从仓库根目录执行：

```sh
npm ci
node tools/rebuild-gift-combat/run.mjs dev --port 48089
# http://127.0.0.1:48089/tools/rebuild-gift-combat/
node tools/rebuild-gift-combat/run.mjs preview --port 48090
# http://127.0.0.1:48090/tools/rebuild-gift-combat/
```

两个命令各自绑定独占回环端口，用 Ctrl+C 停止。刷新请保持同一浏览器、主机名和端口，否则是不同的存储域。工具壳只切换卷；G10 可独立挂载 `src/rebuild/features/gift/index.ts` 和 `src/rebuild/features/combat/index.ts` 的组件。不要复用默认 Vite 端口、G06 演示档或经典版存储键。

- **候潮与清玄**：物篇先把图录、空鞘、真剑区分开。借清玄后核对所有者和实持者，借持可用不可赠。归还后看因果镜，两路预览都可退出且不落盘。赠剑落笔后剑归清玄，新身 375 石；隔离重置再携剑，本人持有，新身 75 石。
- **寒潭再战**：从照水败局点冰痕，只改用迟归；逐击看 1.6 秒回剑，播放、暂停或直接到结局。试胜由固定步长实际计算，试影不领真赏。持久回执只存在独立合成世界。
- 两域刷新可读上次已发布的快照。G05 不自动把写者身份交给新页面；继续写由当前页显式接管。后续代码接入不得把“观察成功”误作“当前页可写”。

## 规则与预期

G08 以 [C2–C4](../../specs/current-design/02-rules.md)、[转世](../../specs/current-design/04-rebirth.md)、[器物](../../specs/current-design/07-treasures.md)、[人物](../../specs/current-design/13-people.md) 和[长生录](../../specs/current-design/16-chronicle.md) 为准。只覆盖「芦津一夜」一次交接，不承诺多世系统或 NPC 跨世演化。赠剑不是卖剑收入：300 石携财加新身 75 石；另一路实物占格，只带新身 75 石。两个选项都从同一试验世界起点复算。

G09 采用 [G1–G4](../../specs/current-design/06-combat.md) 的 120 Hz 逻辑刻及同刻次序。固定步长输出的结构化事件逐列比较 [黄金战报](../../specs/current-design/model/results/frost-events.csv)，原 CSV 不进入生产依赖图。

| 并列场景 | 事件数 | 结局 | 关键读数 |
|---|---:|---|---|
| 游龙御剑 · 照水 | 24 | 14.4 秒败 | 王余 163.2，身余 0，削定 19.0 |
| 同敌同面板 · 迟归 | 18 | 11.6 秒胜 | 1.6 秒回剑 823.68，身余 1200，王余 0 |

## 干净复跑

```sh
npm ci
npm run typecheck
npm run test -- src/game/relationships src/game/combat src/rebuild/features/gift src/rebuild/features/combat
npm run test
npm run build
node tools/rebuild-gift-combat/run.mjs build
node tools/rebuild-gift-combat/verify.mjs
git status --short --untracked-files=all
git diff --check 23a0005953fe2f4cb871f38b14c86b48f9492ddf
```

Playwright 依赖只装在仓库外。可用现成 Chromium 的可执行文件设置 `CHROME`，或按下例安装配套 Chromium：

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --no-package-lock playwright@1.62.1
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
node "$PLAYWRIGHT_PATH/cli.js" install chromium
node tools/rebuild-gift-combat/verify.mjs
```

验证脚本启动新的生产预览和隔离浏览器上下文，结束只清理自己的服务。证据目录由脚本在仓库外创建并打印；详细证据在交付包，不把构建物、安装目录或大日志纳入 git。浏览器验收是 Chromium 触屏/鼠标模拟，不是真机或 Safari 实测。

## 范围与上游边界

- 祖先核验：G02 `b375569efa6da4fa1a27b0cd3fca7bbbdaec3799`，G03 `fc01fb0e8ccbcc97274b718510ee6da118f2ec28`，G04 `0443b7a0161d38e02421fe45f63f3c94410ee4f8`，G05 `d9f31bc1c5b48734a0b9778e3c5eacb31d1b8425`，G06 `5288821464e0ad00675ef772018030112a92feb0`，均为固定基点祖先。读取远端 `codex/rebuild` 确认其指向仍是签发基点。
- G09 是这套固定输入下的单敌中央固守战，不是五兵形通用引擎。对照包括照水、迟归、留招和护持等战法及定力/空门；未实现自由移动碰撞、多敌招式、援救与真战的结算。常规试影没有肉鸽签。
- [逐行比对](frost-golden.md) 附八组全部 149 行的数量与终局；[内核测试](../../../src/game/combat/frost.test.ts) 同时逐刻、逐击、整局计算。黄金向量只作测试输入的预期，不进入运行时。
- G05 的读者重开会继承已发布快照而不是写权。新页需要接管，旧页再次提交按代际拒绝；不直接改 G05 实现。提交以当前观察快照的完整来源和分支作并发条件，不从 UI 造版本默认值。

## 接线与核账

**物篇和因果镜。** `src/game/relationships/` 以 G02 的主体、权限、数量和事实定义调用 G04。候潮唯一真品的来历从结构化物权历史复算；清玄借持、归还和赠与各有明确事实。赠后旧主不能重赠、穿戴、炼魄或强收；穿戴/炼魄在本包只查权，不实现装备或炼制系统。私财 900 石也在 G04 账内，携财上限按 E3 算为 533，本场只选携 300。赠剑路：旧财 600 留药庐 + 300 随身，新身另领一次 75；携剑路：旧财 900 留药庐 + 0 随身，新身仍领一次 75。两路世界结余都是 975 石；没有把新身 75 算作候潮售价。

**事务边界。** G04 的单步提案在领域内排成有序账证，G05 只原子发布一次落笔。档案重读时重新跑 G04 `rebuild` / `auditHistory` 校对完整结构化顺序，再 `provenance` / `inspect` 投影候潮来历和权限，`reconcile` 对账。拒绝或取消镜中备选不发布资产、版本或回执；允许的落笔以 G05 `irreversible: true` 锚定。查看旧锚点先判定 writer，调用 G05 `previewRollback` 后取消该票据，仅展示，不把预览伪装成已重置。测试页的隔离重置不等于强收或生产回滚。

**寒潭。** `src/rebuild/features/combat/` 的 G05 档案同时保存选式、进度、旧战报告与首次迟归试胜的事件及回执来源。重开后重新计算并核对档案，换回照水仍可查原来的迟归战报。战报不会改变物权、库存或奖励。留招 3.3 秒撞冰和 3.4 秒遇露可在浏览器实际重算对照，不覆盖主战报。两域使用独立合成世界和独立 IndexedDB 命名，不读取经典版或 G06 档。

## 验收留档

- 固定基点原有 619 项通过。任务定向 55 项（G08 26、G09 29），另外独立壳继承/接管 2 项。完整测试预期合计 676 项，实际干净复跑结果随交付证据提供。
- Node 24.24.0 / npm 11.21.3 / Vitest 5.1.2 / Chromium 158.0.8127.0 / Playwright 1.62.1。初次云机系统 Chromium 启动器缺真实二进制，官方 Playwright CDN 在本环境返回 403；在仓库外仅解包 `@sparticuz/chromium@158.0.1` 的 Chromium 供 `CHROME` 使用，不更动仓库依赖。若默认 npm 缓存不可写，在仓库外建目录并设置 `npm_config_cache`。
- 第一轮浏览器发现异步查看落笔前再取消时，移动端焦点未归还。修复在停用原按钮前记下真实入口，关闭对话框后归还焦点；保留原断言，390×844 和 1280×800 各 106 次点击或触控、11 次焦点归还通过，无控制台错误、页面错误或外层溢出。另核键盘、Esc、遮罩、局部滚动与最小 44×44 目标。见 [截图清单](screenshots.md)。
- 带有合成哨兵的存储检查覆盖经典版、G06、写者接管、旧页拒绝、不同分支和跨刷新；不读取任何真实档。旧的实验书签世界不迁移到新的试影档案命名空间。没有验证 Safari、真机、跨设备同步和未来 G10 导航集成。
- 文件白名单见 [交付清单](files.txt)。G04 一步一受理与 G05 一次一原子发布的接口隔离：调用 `recoverGift(snapshot).book` 可取得经根回执绑定并展开的 G04 账，用 `auditHistory` / `rebuild` / `reconcile` 检查；不要把 G05 复合父回执当成一笔 G04 受理。
