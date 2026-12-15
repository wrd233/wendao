# G10 · 芦津一夜（R2 实玩世界）

固定基点 `364d0bc9c383b6276534b9677ac858265d479560`，交付分支 `codex/g10-lujin-integration`。G06 `5288821464e0ad00675ef772018030112a92feb0`、G07-plus `445906971e7f30915a36184904ad7b07147205eb` 和 G08–G09 `0afa4dcde55aff97ff40f84c252658658eba30e3` 均已核为该基点祖先。这是独立成熟版入口，不修改经典版、上游独立工具、依赖或设计规范。

## 本地试玩

仓库根目录准备 Node 24、运行 `npm ci`，然后：

```sh
node tools/rebuild-ui/run.mjs dev
```

只监听回环地址，打开终端打印的试玩地址；Ctrl+C 结束。跨刷新、关页重开需相同浏览器资料、主机名和端口；用同一空闲 `--port` 可跨服务重启保留同源。建议使用此任务专用浏览器资料，不要载入任何真实玩家档。

1. **洞府炉田：**确认播种后选择自播种起的目标秒数。400 秒见两草入炉，490 秒刷新后余 90 秒；新页需显式接管才能再落笔。580 秒首丹归库，归山及《长生录》可追此笔；980 秒两丹。独立新档可在 400 秒先撤续炉，两草留库。
2. **寒潭旧战：**看照水 14.4 秒败局，换迟归逐击、播放或直达结局，核 1.6 秒回剑 823.68 与 11.6 秒试胜余血 1200。这里是旧战试影，持久化的是战报与试胜记录，不是真赏。
3. **物篇与因果镜：**清玄借持不是所有；由清玄自愿归还。先预览，再选择取消或确认落笔。赠剑路线是旧财携 300 + 新身津贴 75 = 375 石；携剑路线是原剑随身、只领 75 石。两路总账都为 975 石。足迹、物篇和寒潭共享候潮的当前归属，历史战报不随实物换主而重写。
4. **会话与复玩：**同源另一页默认观测，显式接管后才可写，旧页不再有写权。诊断包可导出。隔离重置开启新试玩分支，不删除前档或强收已赠器物。

## 接线与权威边界

```text
rebuild/index.html → 单屏交互壳 → Evening 会话 → G05 持久化事务
                                    │         │
                                    │         └─ 一份 Snapshot：G02 根回执链、G04 实物、侧录和来源版本
                                    └─ G07 炉田/G03 + G08 候潮/G04 + G09 寒潭 120 Hz
```

- [统一世界](../../../src/rebuild/app/world.ts)从独一份可信初态和根回执重算三个域。G07/G08 各保留其本域规则与原生证据次序；库内没有各域独立可写的世界、头指针或领奖状态。每个 G04 子动作按原来证据在[同一本账](../../../src/rebuild/app/ledger.ts)重提案并对账；只有 G05 可以原子发布一笔根回执和对应实物变化。
- G07 的时间刻是真实炉田经过。清玄交割、回看片段追加在已经结算的同一时刻之后，不凭空让炉田增长。G09 的 120 Hz 战斗刻是战报相对时间，与炉田时间不相加。试影只记录进度、首次胜局及其来源；不写草、丹、真剑、石或领奖权。
- [会话边界](../../../src/rebuild/app/index.ts)为每次落笔冻结原操作号、全量来源版本和所见分支。广播只通知重读，不授予写权，也不携带可信库存。镜中预览和确认绑定当时指针与写者代次，旧预览不会重签成新命令。重置用 G05 预览导入及确认开新分支，保留 `forkedFrom`，不删除 IndexedDB 或修改旧分支。
- [交互壳](../../../src/rebuild/ui)只投影核验后的快照。刷新回山并重读；图录、空鞘、所有权和实持人分别呈现。界面没有缓存一套可投稿的演示回执。诊断包供核查，不是直接可导入的存档。R2 不迁移经典版或上游独立测试档。

## 复跑

```sh
npm ci
npm run typecheck
npm run test -- src/rebuild/app src/rebuild/ui
npm run test
npm run build
node tools/rebuild-ui/run.mjs build
node tools/rebuild-ui/verify.mjs
git status --short --untracked-files=all
git diff --check 364d0bc9c383b6276534b9677ac858265d479560
```

macOS 可先将 `/opt/homebrew/opt/node@24/bin` 加到 PATH 开头。浏览器工具放在仓库外：

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --no-package-lock playwright@1.62.1
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
node "$PLAYWRIGHT_PATH/cli.js" install chromium
node tools/rebuild-ui/verify.mjs
```

已有 Chromium 时可用 `CHROME` 指定可执行文件。脚本以全新的临时资料启动生产预览，保留仓库外证据目录，只清理自己的进程与临时浏览器资料。

## 独立验收与证据

- Node 24.24.0 / npm 11.21.3 / Vitest 5.1.2，交付工作树和从固定基点重建的干净工作树均通过。目标测试 **43/43**（统一世界 16，交互壳 27）；全量 **735/735**（77 文件）。原基点为 713 项，G06 的假适配器用例按新入口迁移，其余测试源码不变。
- 默认构建 79 个产物与固定基点逐字节相同；默认图 1,850 个模块，零 `src/rebuild/`。R2 图解析 89 个模块，44 个游戏及壳模块实际贡献代码，生产、关系、寒潭、运行时、存储、时间、实物、契约八组齐全。没有经典版 App、Store、旧引擎或旧档键。产物与原始 `graph.json` 由构建命令写到仓库外。
- 上游独立验收未受影响：G05 81 个检查点、9 次注入中止；G07 两档各 14 个检查点；G08–G09 两档各 106 次点击/触控；均通过。
- Playwright 1.62.1 / Chromium 143.0.7499.0。每尺寸独立临时浏览器资料，真实关闭并重启 Chromium，用同一原点复读合成档。验证器通过只读 IndexedDB 事务重算四张表的校验值、指针、连续根版本、回执与实物，并核对界面投影。980 秒二丹和 400 秒撤令留两草均实测。
- 双页签用验证器暂缓真实候选的摘要返回；另一页获得更新的持久化写权后才放行旧页。原请求实际被拒，世界留在 580 秒，指针、摘要和库存不动。这是延迟注入，不是断电试验。撤掉赠剑预览不写账；确认后仙山、物篇、寒潭同见清玄，历史战报可查但不发奖。隔离新卷走携剑 75 石，旧卷仍按原指针可读。
- 初验发现桌面主操作不够明确、小屏隐读文字使外层溢出，以及测试探针过早在空页读存储；已修复。手机验收区分不同操作的连续触控与同一笔确认双击，仍单独检查双击不重签。

[机器可读复跑证据](validation.json)含命令结果、两次浏览器实测、分支和账本读数、守恒结果、模块清单及截图 SHA-256。[完整变更清单](files.txt)列明签发基点到本交付的路径。

| 视口 | 刷新余 90 秒 | 归山见首丹 | 寒潭试胜 | 赠剑刷新 |
|---|---|---|---|---|
| 1280×800 | [炉田](screens/desktop-490-reload.jpg) | [仙山](screens/desktop-580-home.jpg) | [战报](screens/desktop-win.jpg) | [候潮](screens/desktop-gift-reload.jpg) |
| 390×844 | [炉田](screens/phone-490-reload.jpg) | [仙山](screens/phone-580-home.jpg) | [战报](screens/phone-win.jpg) | [候潮](screens/phone-gift-reload.jpg) |
| 320×568 | [炉田](screens/narrow-490-reload.jpg) | [仙山](screens/narrow-580-home.jpg) | [战报](screens/narrow-win.jpg) | [候潮](screens/narrow-gift-reload.jpg) |
| 844×390 | [炉田](screens/landscape-490-reload.jpg) | [仙山](screens/landscape-580-home.jpg) | [战报](screens/landscape-win.jpg) | [候潮](screens/landscape-gift-reload.jpg) |

另见[三域共用一档的仙山视图](screens/desktop-gift-home.jpg)、[手机旧写者拒绝](screens/phone-late-rejected.jpg)、[桌面旧写者拒绝](screens/desktop-late-rejected.jpg)、[另开新卷携剑](screens/desktop-carry-reload.jpg)、[400 秒撤令留草](screens/desktop-400-withdraw.jpg)。四档均通过局部滚动、Esc / 遮罩、焦点归还和点击/触控中心命中，最小目标 44×44 CSS 像素，无页面错误、控制台错误或外层溢出。

**未验及刻意不做：**非 Chromium 真机、读屏器实机、跨设备或跨原点同步、传统档迁移、真实战斗领奖及后续非 R2 场景。主动时间推进不是墙钟后台收成。隐私浏览强制禁用 IndexedDB 时不得伪装落笔成功。
