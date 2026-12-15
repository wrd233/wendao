# G12 · 五兵形、兵匣器法与首座塔域

固定基点 `364d0bc9c383b6276534b9677ac858265d479560`；唯一交付分支 `codex/g12-forms-and-tower`。本任务只新增兵器、塔域、特性试玩、独立工具与接手说明五处；不改 G09、经典版、正式入口、原锁或其他执行分支。

签发基点已从 `origin/codex/rebuild` 获取。G02 `b375569efa6da4fa1a27b0cd3fca7bbbdaec3799`、G04 `0443b7a0161d38e02421fe45f63f3c94410ee4f8`、G07-plus `445906971e7f30915a36184904ad7b07147205eb`、G08–G09 `0afa4dcde55aff97ff40f84c252658658eba30e3` 都是其祖先。

## 指令与接手路径

从仓库根运行，使用 Node 24 和原有锁。macOS 可把 `/opt/homebrew/opt/node@24/bin` 加到 PATH；默认缓存不可写时另建仓库外的临时缓存。

```sh
npm ci
npm run typecheck
npm run test -- src/game/treasures src/game/tower src/rebuild/features/tower
npm run test
npm run build
node tools/rebuild-tower/audit.mjs
node tools/rebuild-tower/run.mjs build
node tools/rebuild-tower/verify.mjs
git status --short --untracked-files=all
git diff --check 364d0bc9c383b6276534b9677ac858265d479560 HEAD
git diff --name-status 364d0bc9c383b6276534b9677ac858265d479560 HEAD
```

Playwright 只装在仓库外，或用 `PLAYWRIGHT_PATH` 指到已有副本：

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --no-package-lock playwright@1.62.1
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
node "$PLAYWRIGHT_PATH/cli.js" install chromium
node tools/rebuild-tower/verify.mjs
```

若官方 CDN 被网络拦截，`CHROME` 需指向现成或在仓库外解包的真实 Chromium 可执行文件，而非缺二进制的系统包装器。独立预览应绑定回环地址，使用合成环境，不能打开真实存档或默认 Vite 入口。

## 核对口径

- [G1–G4](../../specs/current-design/06-combat.md) 定义 120 Hz 刻、0.1 秒拍、同刻排序、真实命中、多敌分配与 3 秒空门。[H1–H2](../../specs/current-design/07-treasures.md) 定义五位实装、比较细目与兵匣。当实物是 1 星 / 0 淬，本位真用达到 5 星 / 10 淬且匣 10 时新器可发挥 4 / 6；并不改变新物的真星、真淬、赠出或炼魄计价。
- [I1–I3](../../specs/current-design/08-tower.md) 定义三个塔域、30/60 秒普通行路、门前待决、实等 1 秒抵 4 秒路、最多抵 1800 秒、300 秒一轮与个人 / 当地双限。额外的 5 层初见亲赴来自本次工作书；签发的 `tower.csv` 此栏原为 0，50 层为 1；模型对照保留原栏值，不能把 5 层覆盖冒充黄金表原值。
- [J1–J3](../../specs/current-design/09-explore.md) 的浅岸线索与前沿战斗权为两种资格。旧世 486、今世 32 可走浅岸，不把前沿写到 50，不补发 50 层首赏；一季一支真莲。碑的试石可在真实耗材上复验，不修改原碑或拿笔记造器。
- 冰窗王对照请注明 G09 老校准和 G12 多敌版本所用的同一尺、不同输入；不同敌队、条件或 Q 计划不得套抄胜负。线上不加载 `tower.csv` / `relics.csv` / `crowd.csv` 代替领域推进。

## 独立试玩

```sh
node tools/rebuild-tower/run.mjs dev --port 48211
# http://127.0.0.1:48211/tools/rebuild-tower/
node tools/rebuild-tower/run.mjs preview --port 48212
# http://127.0.0.1:48212/tools/rebuild-tower/
```

两条命令分别使用独占回环端口，Ctrl+C 退出。跨刷新必须保持同一浏览器、主机和端口；不要复用其他试玩端口。特性通过 `src/rebuild/features/tower/index.ts` 的 `TowerFeature` 接入，不需要改正式页面。

- **器法兵匣：** 先看失去、得到、条件变化，再展开 13 项。能试一式不等于拥有试场道具，当前五位与归属一起核查。真用最高值不从匣子借来的效果反向灌回物上。战前只锁已许相容丹，看得到哪一次真扣与退出退回。
- **登塔前沿：** 能主动入关，也能用无耗授权推到最近停点。未准入下一道初见门不预扣余路。本人直接入关只打一场；战斗刻不从乘势中扣。经历、当世通过与首赏分别记。
- **镇妖与探幽：** 镇妖查询当前持有的实效构筑与旧胜证，不把一场用了丹的胜报当作无耗资格。产出按 G03 有效工秒和 G04 落账。探幽的 486/32 是独立旧卷旁案，不改当前试玩的真实塔层。试石才耗苔；取莲只影响本试验季和对应真品。
- **存档：** 独立 G05 IndexedDB 合成世界；读取已发布快照，必要时明确接管才继续写。G05 主操作回执与结构化 G04 事实一笔发布；同号重试不能重复收取样品或材料。不把未提交显示为新样品。

## 核验与尚未覆盖

- [六桩逐式与塔域核算](audit-summary.md)、[机器审计 JSON](audit.json)、[截图索引](screenshots.md)、[交付文件清单](files.txt)。无头同一 120 Hz 流比较逐击与快速结局的序列化字节；签入的 G09 寒潭、群桩和王有各自对照。比较调用实际计算，不读取已写好的过程当回放。
- Node 24.24.0、npm 11.21.3、Vitest 5.1.2、Playwright 1.62.1、Chromium 158.0.8127.0。系统 Chromium 壳缺执行文件时，复测使用仓库外隔离解包的 Chromium，未改原锁。
- 首轮浏览器发现升匣按钮确认后置灰会丢失焦点，修复为忙时将焦点送到仍可用的关闭键，保留原断言。重新实测两尺寸通过。4 档视口只在 Chromium；主验收是 390×844 / 1280×800，不是真机或 Safari。
- 战斗含多敌、Q、神通、探测到的延迟来击与同刻顺序。采用受控站位或自动靠近，不是完整即时手操、闪避/E、复杂障碍路径或连续弹道渲染。塔域止于第 50 层，没有 51 层以后、完整附约、场内选签或跨真实档共享。
- 入门三器试影可以比较却不占有；成熟合成档含五形与已知器物。没有实现后续铭文、套装、额外本命因果乘区。可信配方、遗失、旧世界季候等只在本工作书指定场景用有据输入，不造其他系统。枝钩和寒莲使用固定试验季，未实现三小时季候全系统。

额外的默认构建隔离对照发现，仓库原有 Tailwind 会扫描新增测试的描述和工具的变量名，误生成两条无关的默认入口样式。已仅重命名这两处新增标记，不改经典版、Tailwind 配置和试玩行为；最终干净复跑额外要求默认构建 79 个文件逐字节与签发基点一致。
