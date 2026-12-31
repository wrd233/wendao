# V15 Wave 2 经济、Store 与 V22 夹具交接

工作分支 `v15/w2-codex-economy`，基线 `v15/integration@a990fa18`。
M1 `6874663b`，M2 `9a8d819d`，M3 清理 `0b740acd`，夹具 `890d169c`。
分两次推送 M3，以便物理档有可核验的干净源码提交。本文取代中途检查点。

## 1. 真实战斗与经济

[联调报告、复跑命令和 CSV](../../scripts/research/v15-economy/w2-integrated/README.md) 固定于 M1。
Node 24.24.0，5/15/45 分钟三档，各取 13、29、41、73、103。共用前 120 分钟、8h 离线及醒后 15 分钟，再分档到 D30。
每组走方案 I 正式战斗、战果、购买、抽卡与符合门槛即轮回。高执行率引擎样本不含阅读与犹豫时间。

|每日活跃|120 分关位|睡前 → 8h 醒来器魄|回访后|D1 峰值|D7 双核|D30 峰值|D30 实抽中位|
|---|---|---|---|---|---|---|---|
|5 分钟|154|10 → 52|200|229–234|5/5|487–526|2,200|
|15 分钟|154|10 → 52|200|229–254|5/5|600|5,260|
|45 分钟|154–164|11 → 54–57|200|294–299|5/5|600|19,650|

- 常规 13 历史 F58 的两组曲线都未开炉，缺气 29,137。V13 F164 与它的战斗、策略、权限有多项差别。合拢树同策略自动御剑实测卡 F4。
- 仅将炼气蓄气上限 450 提到小周天实价 960，溢气转淬体相应推迟。首破仍需 360 气和 F10。540 对照仍停 F4。960 加初缘 A 到 F154，原心愿单对照 F164。
- 首过 F65 约 25–33 分钟，15 组都从零魄起，继续连关、亲领一次开炉料，39.4–50.825 秒内已付二星。纯放置攒六魄才需 90 分钟。Wave 3 请露出已可领的备料，不自动代领。
- F99→100 每 8h 基础 32.31668→32.33359，定时样本叠加周期 9，整数均入 41，余数保留。F200+ 基础 34 与合拢起点相同，比更早的 25.714 高 32.22%。低频有囤积样本。
- 初缘 A 薄青、黑楼兰，D7 15/15。抽数含换世重打与兑换。七道乙自然爬塔到 D30 仍有未投练的零阶。另以五条常规线的每日实抽、胜关、境界约束有投练习的日程，均衡 T3 最迟 D11，固定日程 D16。单道 T7 为 D67–151，假设实练与考验成功、D30 后留在已到最高境，未实玩 151 天。
- 4-15 R3 三星主兵 60→70→78，实付 89,471 和 142,943 石，目标 DPS +12.28879% 和 +1.03266%，EHP 不变。与战斗装配逐项误差 0。完整读取 P50 130/105 ms，直接报价 5.5/5.9 ms。仅打开比较或方案变化时计算，增益只转一次百分数。

## 2. Wave 3 接线

从 [worldStore.ts](../../src/store/worldStore.ts) 取 `useWorldStore.getState()`。确认前重新取状态。

- `previewPractice(floor, overrides, options)` 同时提供命名导出和 Store 动作。options 传真实 sourceSHA、srcTree、attemptID，saveEpoch 由 Store 覆盖。返回摘要与观察记录，无结算或消耗。无可用会话返回 null。
- 43 项权限继续看 `evaluateDisclosureNode`。用 `observeInvitation(input, blocked)` 采样，真实操作传 true，前台间隔不超过 30 秒。手动主线、输入或其他模态占用时 blocked 传 true。前台恢复丢弃空档。F0/10/15/100/250/600 只留最近候选。
- 真能呈现才 `await presentInvitation(ticket, canShow)`，成功后显示单席。接受或略过用 `answerInvitation(ticket, skipped)`。重载可从 invitations.visible、saveEpoch、reincarnationCount 恢复 id、epoch、life。跳过跨世不追，不标掌握、不发课款。间隔至少 900,000 活跃毫秒，滚动活跃与墙钟一小时各至多三次。
- 换掉旧主动浮层，保留已付未完课程、独立首礼及手动入口。五座游乐场在 attentionEngine 和 smartNextAction 中不因可用而每日催办，正在处理的派遣可保留上下文。
- 熟务用 `previewDelegation(request)` 读报价，取消即丢弃。显式同意后 `await confirmDelegation(quote)`。同会话重放上次相同回执不二扣，过期或冲突须重报。浏览器缺 Web Locks、锁忙或持久化失败时拒绝新授权。
- 文火 `{kind:'warm', batches:1, reserve:20, offline:false}`，可加 target。只认熟方文火手证，留草 0/20/50/100。授权本身不投料，逐炉复核。撤回用 `revokeWarmOrder()`，已投保留。缺料、到量、变更和暂停原因看 alchemy.stopped。不托新方、异火或手压黄金窗。
- 洞府 `{kind:'cave', reserve:100}`，一次权益单独同意才加 useProof。按实报整组补空位，保护留养，旧 `rebuildCaveBlueprint` 在六百关停用。轮收独立走 `tendCave({type:'auto'})`，默认关闭。
- 首领 `{kind:'boss', bossId:'red_furnace_lord', count:2}`。默认 1，全部传 'all'。纯计划 `planWorldBossBatch` 逐令按旧八管九成打七管，两令四晶、六魄、十二凡蛊材料，最高纪录和真杀不变。原手动单扫保留。
- 命名导出 `buildHomecomingSingleAction(s,s.pendingOfflineSummary)`，必须传本次同一回单。返回一个真实可走的破境、镜前、开穴、留款后正收益比较或等待原因。只导航，后续由本人确认。不要把投资收益写成胜率。

## 3. 物理档与复验

[随仓清单](../../scripts/research/v15-economy/generated-v22-fixtures/manifest.json) 由 `0b740acd` 的源码生成。
[生成与 strict 命令](../../scripts/research/v15-economy/generated-v22-fixtures/README.md) 包含六个主档、29 个派生输入、40 个场景。
在根目录执行 `bash scripts/research/v15-economy/generate-v22-fixtures.sh`，传 `scripts/research/v15-economy/generated-v22-fixtures/current/manifest.json` 给 strict。
它逐行校验 HEAD 与 HEAD:src，每次合并或提交后重生成。相同源码树下 `--check` 可复核随仓快照。禁止使用个人浏览器存档。

- F0、F64、F99、F165、首轮回、F600 均真实序列化、哈希核对、二次回读。F165 同配实败于 4,368 tick。Q8 在 F130 打赢，改用 C4 同题 F245 实败。
- 副本验证首轮回及防重，F600 无镜拒绝，真实心魔胜后交石开劫、首雷中途回读、灵力守九雷成功，再交同一终局拒绝。
- 隔离 Chromium 145.0.7632.6，390×844 与 1280×800 分别导入六档，12/12 关位、境界、轮回次数一致，F64 看见真实 8h 离线页。另以双页签并发确认同笔批扫，仅一次提交。
- 原版 strict 已读完 40 个场景并进入生产页。现有离线弹窗缺 Wave 3 的 return-card，首次控件超时后结束读档探测，未执行完整交互、动效与声画验收。界面由 Wave 3 接线后再跑。

## 4. 范围与门禁

- U4 全仓核对后仅去掉 markDailyBeat、takeTowerEventReward 两个无外部引用的 Store 包装。claimIdleChest 原已移除。createMasterDuel、claimStarterGuardian、toggleEquipRelic、retryTowerAuto 仍被测试调用，保留。青瓶对照显式授权普通轮收，另验未授权只生长。
- 未实施 D5-B、D7-B 或抽卡 B。战斗独占区、面板和 src/cloud/recovery.ts 差异为零。
- `npm run typecheck` 通过。首轮 `npm run test` 有 4 项超过 5 秒，原时限单进程复验 4/4。保留断言和隔离，用 `VITEST_MAX_WORKERS=2 npm run test -- --testTimeout=15000` 复跑，364 文件 4,200 项全过，零跳过。两轮均设 VITE_UI_PW 指向本仓 playwright/index.mjs，使用隔离浏览器。键盘测试的临时 IIFE 有既有 import.meta 警告。
- `npm run build` 通过，2,697 个模块，0 循环分块警告。仍有超过 500 kB 的体积提示。用临时独立 Git 引用将 v15/integration 指向 a990fa18，已跑 `git diff --stat v15/integration..HEAD` 并与直接基线比较一致。
- 本机 Homebrew 路径缺 Node 24，实际使用本地 Node 24.24.0 与锁定依赖。全周期实跑和两次长间隔使墙钟超过五小时，M1、M3 和 M4 的墙钟超过各自分配，保留了中间检查点和实际门禁结果。
