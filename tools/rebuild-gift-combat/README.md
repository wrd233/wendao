# 芦津双卷 · 候潮与清玄 / 同敌再战

从仓库根目录运行。基点 `23a0005953fe2f4cb871f38b14c86b48f9492ddf`，Node 24，沿用仓库原锁。独立体验页不接经典版、默认入口和真实档。两卷共用一个页面，不共享写入权、物权、奖励或战斗结果。

## 先玩一遍

```sh
npm ci
node tools/rebuild-gift-combat/run.mjs dev --port 48089
# http://127.0.0.1:48089/tools/rebuild-gift-combat/
# Ctrl+C 只停止本次服务；下条命令独立构建后提供生产预览。
node tools/rebuild-gift-combat/run.mjs preview --port 48090
# http://127.0.0.1:48090/tools/rebuild-gift-combat/
```

端口需空闲且独占。固定同一浏览器、主机名及端口再打开，才是同一存储域。不要通过默认 Vite 的端口打开 HTML：那里不会初始化双卷。点顶栏或在卷名上用左右键切换；地址片段只记所选卷（`#combat` 可直达），不带存档。

- **候潮与清玄**：先查来历，将候潮借清玄，核对剑主与实持，归还后分别预览并退出两路。正式落笔赠剑后，新主为清玄，新身 375 石。刷新查回执；显式接管并确认重置，再选携剑，原剑在沈砚手上，新身 75 石。重置是测试世界另开分支，不是向清玄强收或复制原剑。
- **同敌再战**：先看照水原局，点冰痕回到当击。只换迟归，从头逐击至第二击，看 1.6 秒的回剑；此时刷新可回到同一击。接管试影后可继续逐击或快进，回原局可复看败因。单次试影不影响另一卷与真赏。
- **刷新后只读**：G05 写权不会因刷新或崩溃自动转交。页面自动读回已发布快照，要继续写才点当前卷的接管。原页再写受 G05 写入代际校验；预览和未提交状态不会恢复为成功。浏览器拒绝 IndexedDB 或档案校验失败时，不覆盖旧档。没有云同步。

## 边界与复算

- [赠剑领域](../../src/game/relationships/index.ts) 以 G02 原件、G04 结构化操作和可核来源链为准；[G05 适配](../../src/rebuild/features/gift/adapter.ts) 绑定物证、私财分配与落笔回执。金额是本场景的结构化落笔结算，不是完整经济账本或额外的 G04 货币转移。药庐分别得 600 或 900 石，均随同一笔 G05 提交核验。`world:g08-houchao-v1` 是本页独立场景，只有一件实物。赠剑的 375 是携财 300 加起行钱 75，不是卖剑收入；携剑占去一格，携财为零。
- [战斗内核](../../src/game/combat/frost.ts) 接收数值输入，以 120 Hz 运行。[试影读取](../../src/rebuild/features/combat/trial.ts) 用剑式与已阅击数恢复，保留同刻逐击的停点。[书签适配](bookmark.ts) 在 `world:g09-frost-bookmark-v1` 写 G05 检查点，时间固定为零、序号递增，不写物品、真赏、血量或战斗结果。重读时逐条复算已接受的书签，校对回执、来源版本、域数据、资产与奖励声明。两域每次提交均显式传原观察快照的完整来源版本与分支，禁用简写。
- [战斗规则](../../docs/specs/current-design/06-combat.md) 是实现依据。[参考向量](../../docs/specs/current-design/model/results/frost-events.csv) 只供测试与 Node 端验收对照，网页不读取或播放 CSV。独立构建禁用默认配置、公用目录与环境文件，产出 `graph.json` 检查实际导入；仅接受两域、G02/G04/G05、壳层及其运行依赖。生产服务只提供当次新目录内清单命中的文件，未知路由不回落到经典版。

## 复跑

```sh
npm run typecheck
npm run test -- src/game/relationships src/game/combat src/rebuild/features/gift src/rebuild/features/combat tools/rebuild-gift-combat
node tools/rebuild-gift-combat/run.mjs build
npm run test
npm run build
```

根类型检查覆盖 src；独立构建另用同一套 TypeScript 检查壳层与其测试。浏览器依赖装在仓库外，亦可通过 `CHROME` 指定现成 Chromium 可执行文件。标准安装示例：

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --no-package-lock playwright@1.62.1
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
node "$PLAYWRIGHT_PATH/cli.js" install chromium
node tools/rebuild-gift-combat/verify.mjs
```

[浏览器验收](verify.mjs) 启动真实独立生产构建，在新建 Chromium 上下文分别走 390×844 触屏模拟（减少动态）及 1280×800 桌面鼠标，并检查键盘切换。两卷均验证另一标签页接管后，旧页不能按旧状态发布。不是手机真机或 Safari 实测。缺少浏览器或断言失败返回非零。开始时打印仓库外新建的证据目录，结束时关闭此次浏览器和服务器。

- `graph.json`：生产依赖图；`report.json`：浏览器版本、点击目标、视口、页面错误、逐击读数与书签检查。失败保留日志，能截图时另存失败画面。
- `*-01-original.png` 至 `*-07-carry-reload.png`：物证、借持、双路预览、赠剑与携剑重读。`*-08-defeat.png` 至 `*-13-win-reload.png`：原局、冰痕、回剑、刷新与胜局。
- [路径断言](checks.mjs) 通过实际控件逐击，对照原局 24 行与迟归 18 行的时间、量、王余和身余，再核播放、暂停、快进、重读、无奖励及跨域不变。只读抽查已发布的 G05 记录，不直接注入游戏状态。完整事件列及无头推进另见 [内核测试](../../src/game/combat/frost.test.ts)。
