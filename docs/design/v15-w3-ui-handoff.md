# V15 Wave 3 · 主壳与系统减法 UI 交接

供 Antigravity 在 `v15/w3-codex-ui-shell` 终验，基线为 `v15/integration@f869d521287e8c62afb7652fd72c30c12a6e0e43`。
本轮只改派发单所列 UI、对应测试和本文。沿用 V22 与 Wave 2 Store，不改存档、经济、战斗、音频或恢复代码。

## 按提交核验

| 步骤 | 落点与行为 | Vitest 通过数 |
| --- | --- | --- |
| M1 · `b673341a` | 五域顶栏、真器判定、破境留款、单缺口和原账。31 项按需与 4 项熟务可追溯，另两项局内钱留在各自场内 | 4480 |
| M2 · `78592cc7` | 仙山、山河、五域通知减法，文火和复阵授权、原价批扫、双人初缘与七道分账 | 4485 |
| M3 · `0b0120f7` | 六次邀约、回归单项与账簿、淬锋试算和常驻文案 | 4496 |
| M4 · 本提交 | 校正窄屏和宽屏、焦点归还、F15 误记学会、主兵报价定位、牌局验存与护山暂离 | 4497 |

各轮以 Homebrew Node 24.19.0 跑 `npm run typecheck`、`npm run test`、`npm run build`。默认有一项依赖 VITE_UI_PW 的条件测试。M4 另指定本地 Playwright 运行 gameUi.test.tsx，29 项通过，含该条件项。
生产构建无循环分块警告，仍有超过 500 kB 的体积提示。最终分支可用 `git diff --stat v15/integration..HEAD` 核对。

## 自动化入口

下表短名均为 `data-testid`，方括号表示其余实际 DOM 属性。

| 场景 | 入口、状态与结果 |
| --- | --- |
| 五域 | `v15-home` 位于实际主舞台，`v15-motion-mode[data-motion=static]` 对应减动。切域用 `[data-domain-tab]` |
| 钱包 | `wallet-core-item` 同时标 `data-resource` 和 `data-v15-persistent-resource`，值为 qi、spiritStones、条件性的 relicEssence。另有 0 或 1 个 `wallet-gap` |
| 原量 | `wallet-detail`。灵气详情可按原名查 `[data-account]`，四派道痕、各境秘匣、两种天机碎片分开读。缺口只跟踪亲选目标或实际资源门槛 |
| 托付 | 从仙山 `[data-mountain-building=alchemy]` 或 cave 进入。山河 `[data-world-card=world_boss]` 打开 `dialog[data-sheet="shell:world-boss"]` |
| 授权 | `duty-alchemy`、`duty-cave`、`duty-boss` 各加 `-preview`、`-cost`、`-confirm`、`-cancel`、`-result`。预览标 `data-eligible=yes/no`，无资格禁用，变价重报 |
| 收回与轮收 | `[data-kiln=revoke]` 收回后不再续炉，丹房可读暂停原因。普通田轮收 `[data-v8-cave=auto]` 独立授权，留养不采 |
| 星池与七道 | 普通请星心愿单内 `first-bond` → `first-bond-confirm`。首人到场锁两席，齐备回心愿单。各道阶碑 `.study-ledger` 分列已付经验、待日结和账号首证 |
| 六邀约 | `active-invite[data-node-id]`、`invite-accept`、`invite-dismiss`。F0 / 10 / 15 / 100 / 250 / 600 分别去塔前、请星首礼、比兵、镇世碑、分身、照心镜。已付未完教学保留，其他由玩家按需进入 |
| 归山 | `return-card` 只出现一个 `return-go` 或 `return-wait-reason`。明细 `return-ledger-open`、`return-ledger`、`return-ledger-close`，收起 `safe-exit`，回看 `return-replay` |
| 淬锋 | `investment-open[data-guide=read-weapon-quote]` → `investment-level-78[aria-pressed=true]`。试算不可用时说明原因，购买仍需另按支付按钮 |

## 生产预览实测

用隔离 Chromium 上下文载入独立 V22 测试档。390×844 使用触控和减动，1280×800 使用正常动效。以下抽检未见控制台错误或页面横向溢出。

- F0 两钱包，无缺口。另测有可养兵且缺石的三钱包单钉。原账两层 Esc 与焦点回到入口。
- F64 闭关八小时。明细开关不写主档，前往后聚焦突破小境。另测冲穴、主兵试算落点，F65 待选兵时仅显示原因和备料提示。
- F165 主兵 60 级，点到 78 级无交易。选中前景 #fff4d8、背景 #214c40，实测 8.83∶1，桌面悬停和键盘焦点相同。
- 三类授权均验预览取消零写、无资格禁用。青灵草授权时 26 株，下炉投药后 24 株。复阵补两格。首领旧八管，选两令每令七管，共四魂晶，余零令，旧绩及真杀不变。均复查刷新结果。
- 六节点走真实输入，F0 略过刷新不追，899999 活跃毫秒不补邀。另测初缘两席、阶碑、塔防同页暂停续战、掌眼离席后重进、三处授权场景按 Esc 返回入口。

## 合并联调注意

- 以 U2 的明确授权为准。首领报价默认一令，验证两令时在最终确认前点「全部」。原脚本 duty 的两令向量少了这一步。
- 默认出生在塔前。原脚本直找仙山建筑前需点 `[data-domain-tab=mountain]`。邀约正例在页面就绪后先做一次真实输入，如 Tab，纯挂机不会触发。
- 本轮复用仓库脚本的检查函数，未改脚本。整套 strict 还需集成夹具与 Codex 2 的战败、试演和音画路径。本轮 F165 从器阵进入试算。
- 五座游乐场沿用原权限。掌眼只续落盘手牌，剑匣沿用原续局，星棋按已破关继续。护山暂离只在同页同世保留原战局，刷新失效。宗门大比可续，演武可场内暂停，撤退回本战起点。
- 跨进程逐步重放需要战斗层支持。未自行另存战果，也未改白名单外的宗战舞台、世界首领战斗舞台或塔内文案。
