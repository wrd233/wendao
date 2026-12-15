# G17 · 万象归一

固定基点 `29ded0994061d0c62f1e0b5033ed020c2f364eb7`，独立分支 `codex/g17-grand-unified-app`。G10、G11、G12、G13、G14、G15、G16 的交付提交均由 `git merge-base --is-ancestor` 核实为基点祖先。验收只用临时浏览器资料和合成存档；不读取真实玩家档。

## 本地试玩与复跑

在仓库根使用 Node 24，保留原锁。macOS 可先执行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。

```sh
npm ci && node tools/rebuild-ui/run.mjs dev
```

打开命令输出的回环网址（含 `/rebuild/`），用 Ctrl+C 结束。需要保留同一试玩档时，重启后沿用同一主机名、端口及专用浏览器资料；想从零开始测试，请建独立临时资料。

```sh
npm run typecheck
npm run test -- src/rebuild/app src/rebuild/ui
npm run test
npm run build
node tools/rebuild-ui/run.mjs build
node tools/rebuild-ui/verify.mjs
git status --short --untracked-files=all
git diff --check 29ded0994061d0c62f1e0b5033ed020c2f364eb7 HEAD
git diff --name-status 29ded0994061d0c62f1e0b5033ed020c2f364eb7 HEAD
```

Chromium 测试依赖只放在仓库外。可使用已有 Chromium 可执行文件（`CHROME`），或为独立测试安装：

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --no-package-lock playwright@1.62.1
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
node "$PLAYWRIGHT_PATH/cli.js" install chromium
node tools/rebuild-ui/verify.mjs
```

## 范围和证据

| 场景 | 接线 | 权威数据 |
|---|---|---|
| 仙山、卷印 | [单屏入口](../../../src/rebuild/ui/start.tsx)、[共享色板](../../../src/rebuild/theme/tokens.css) | 只显示已核验的 G05 快照；原始操作号、书签与指纹收进诊断 |
| 修行、因果镜、天门 | [个人状态](../../../src/rebuild/app/personal.ts)、[九雷与关证](../../../src/rebuild/app/personalGates.ts)、[上界](../../../src/rebuild/app/personalHeaven.ts) | G11 吐纳/破境/轮回和 G15 渡劫、入渊、回凡；无替玩家落笔的离线险情 |
| 炉田、百艺、市坊 | [炉田](../../../src/rebuild/app/clockField.ts)、[方证与物账](../../../src/rebuild/app/clockLedger.ts)、[三地买卖与行船](../../../src/rebuild/app/activitiesCommerce.ts) | G07 原方许可与凭据、G03 临界事件、G13 分水与市价、G04 同库实物 |
| 锁妖塔、故人、宗门 | [塔域](../../../src/rebuild/app/activitiesTower.ts)、[宗门](../../../src/rebuild/app/activitiesSect.ts)、[旧战试影](../../../src/rebuild/app/frost.ts) | G08 的候潮处分权、G09 逐击档案（试影不发赏）、G12 器法/塔域、G14 门中公私账 |
| 舆图、长生录、旧卷 | [行程与驿讯](../../../src/rebuild/app/voyage.ts)、[迁移](../../../src/rebuild/app/grandMigration.ts) | G16 原路网与行历；迁移仅处理玩家明确选入的文件与合成样卷，保留双层原件校验 |
| 开卷、落笔、接管、回退 | [总账决策](../../../src/rebuild/app/grandCore.ts)、[G05 会话入口](../../../src/rebuild/app/grandSession.ts) | `world:问鼎长生-r10` 一条写者代次、当前指针与回执链，接受前无乐观实物 |

墙钟与受控推进共用 [结算入口](../../../src/rebuild/app/clock.ts)。真实墙钟有独立高水位，不会被调测提前八小时后锁住；加载和换页自身不重置满效时段。私人工时分段渐收，已开炉和已启程按原约；遇需本人判断的关口，世界可走、本人停在原处。方证在私有短算中复用 G07，水速取 G13，G03 决定末点后再按 G04 提交实草与真丹。同一原子结算里已完成的等质产物可合成一批，最后在制炉单列，不把试演和分账当成有效库存。

开卷和迁移只影响当前独立试玩分支，不覆盖经典版。试迁取消前不换指针；确认后可校验原始字节，回退也另开分支。内置大乘卷是合成验收样例，不代表普通旧档会补发凭据或新器。G16 只读迁移采用上游保留的经典纯解析和数据依赖；模块审计区分这些边界与经典 App、Store、档键或旧存档写入。具体读入映射、冻结字段与证据等级以上游 W1/W2 为准，不据合成样卷承诺真实玩家档全兼容。

复核的时点反例：创角后等 5 分钟再种田，回到第 10 分钟只长了后 5 分钟，得一草而不是一丹。元婴 72 小时末点有 647 丹，原在制余 360 秒；撤炉后最后 1 毫秒仍按承诺完工。365 天合成离山仅在许可工时内收 3,888 草，静养末态剩 2 草、无新在制，已启程的人抵达芦津。渡劫实耗第一击后挂起，再结算墙钟 8 小时，不变神识扣用、劫序、世次、纪元和实物。相关断言见 [时钟专项](../../../src/rebuild/app/clock.test.ts) 与 [跨域账本专项](../../../src/rebuild/app/grand.integrity.test.ts)。

芦津原约的 900 石在祖契中单列，并非市坊另一个能随意付款的钱包。凝石所得等共同收入进本人可支整石账；同时保留未动旧约时的「赠候潮、携 300、初资 75」交割。保留公库、已上船的旧主实物和功法最高养法，不让新身份继承旧主私人委托或批准印。

## 验证边界

- 默认经典版仍使用原 Vite 配置。不能只看模块边界：自动样式扫描也可能污染默认产物。初查发现新增两条未使用样式，调整了本任务的表述和探针后，再按同版 Node/npm 构建并逐字节比较。
- 有效参与由实际接受的玩家安排触发；读取、加载、重连、后台经过和调测不会借机重置。真实墙钟不能跨设备证明系统时间可靠，回拨只记提示，不倒退补发。
- 截图和浏览器证据为四种 viewport 的本机 Chromium，不等同于 iOS Safari、实机性能或读屏实测。回凡页面走空行；九丹相确实按本世证据开启，未把每个丹相专效扩散到所有外域。超长跨多档 P 的授权镇妖未单独压测。

## 浏览器证据

[机器摘要](browser.json)和 [截图目录](screens/)位于本目录。生产预览分别运行 1280×800、390×844、320×568、844×390，每个视口 137 次操作、150 次 IndexedDB 核读、61 处布局检查、1,354 个控件中心命中，最小 44×44，0 外层溢出、0 控制台错误、0 旧档访问。每次接管主动滞留旧页在途写入，放行后断言指针、版本和实物不变。40 张精选图的哈希在摘要中。

同一主程序跑通首世筑基、520 秒温炉成丹、兵匣换形、双主题和进程重启归来；芦津 490 秒余 90、580 秒归山见首丹、寒潭迟归不发真赏、转赠后 375 石；南岸寄售 24 石扣 2、实收 22，公库另行核批；V21 道果 7→91、仙源 5→35，V20 另作一次实际迁入，原件与导入封套分别验哈希。合成大乘卷走九击、挂起、重开、飞升、渊关与回凡，保留未签字不推进和失权旧页不可写。

基线 1,293 项；自测与独立干净副本全量各 1,333 项、其中定向 83 项，均通过。默认经典版 79 个产物逐字节一致；实际构建图为成熟入口 313 个解析节点、默认入口 1,850 个，默认入口反向引入数 0。成熟入口 19 组领域/基础依赖均有实际构建贡献。只读 G14/G16 桥接 48 条边，保留旧解析与资料但不带经典入口、状态仓或旧档键。复跑故障与测量见 [验证记录](validation.json)，完整交付路径见 [文件清单](files.txt)。
