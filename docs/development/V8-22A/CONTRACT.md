# V8-22A · 从第一次吐纳到一世飞升

固定输入 `619534ce44add5ab9bba6cecfd4fa71db82fb5f4`（总控输入包，含 V8-21A/B 和两处复核修正）。分支 `codex/v8-22a-first-journey`。**本线交规则、诊断与可执行证据，不上线候选经济，不改产品 UI、玩家文案或 V21。**

## 交接入口

| 交付 | 调用位置 | 证据/限制 |
| --- | --- | --- |
| 1 首世至飞升 | `firstJourney/replay.ts` 的 `observeJourney`、独立 `journey-audit.mjs` | [旅程、七种打法与分叉](JOURNEY.md)；分开看真实动作、模拟等待和构造档。 |
| 2–3 奖励的来源、候选与反证 | `battleRewards/index.ts` 提供预览、真实结算缝与顺序回放 | [经济取舍](ECONOMY.md)；有条件胜场抽样不是人类通关时长。 |
| 4 任务前往、挂奖与回到原追踪 | `journeyGuidance/taskRoutes.ts` 的 `readJourneyTasks`、`beginTaskPursuit`、`resumeTaskPursuit` | [引导矩阵](GUIDANCE.md)；系统已开、能抵达、控件已挂、可点、已生效分别验。 |
| 5 教学 | `journeyGuidance/teaching.ts` 的 session 事件入口；`disclosure.ts` 的 `assessTeaching` | [渐进披露](DISCLOSURE.md)，不读取 DOM 或保存已读。 |
| 6 出关与发奖 | `returnLedger/index.ts` 的 `readReturnLedger` / `settleReturnForReview`；仍用 21A 的预览和 Store 事务 | [来源账与回归](RETURN.md)，单 V21 不凭空恢复旧简报。 |
| 7 七道卡点 | `firstJourney/diagnosis.ts` 的 `diagnoseJourneyBlock` / `readDaoFrontier` / `readLifeBoundary` | [恢复路线与节奏反事实](DIAGNOSIS.md)；无战斗记录不假定死因。 |
| 8 真结算候选接线 | 隔离入口构建与实打、另存、重开、回退（路径同经济证据） | 原游戏不导入候选；改不动的消费界面或 schema 不在这条线。 |

## 宿主只读调用与确认边界

```ts
const current = useWorldStore.getState();
const query = { source: 'chapter', target: { kind: 'goal', id: 'imprint_ten' } } as const;
const task = readJourneyTasks(current, query);
const visit = startTeachingVisit(current.saveEpoch, current);
const lesson = assessTeaching(current, visit, query);
const saved = readReturnLedger(current, current.pendingOfflineSummary, beforeSameSettlement);
```

- 待领、已付款、可战宿敌、已胜是不同事实；择赏时始终重新读取 Store 和 `saveEpoch`。不可把预览当支付结果，或在载入、关闭、托管时补结静默奖励。
- `host.observed` 来自真实已进入的页面/浮层，而不是路由表。主任务包可给前置或原目标，航向由现有宿主执行；进场后重新求值、遇上未挂载/禁用不点击。
- 当前动作完成后，宿主只将已发生事件和实际状态传入教学；不以旧档、入页、图鉴或关闭替代亲自操作。一张票只在原存档会话使用。
- 要从 C 的脱敏测试档复核：`node docs/development/V8-22A/read-journey.mjs <V21.json> --target goal:imprint_ten`。可加 `--before <同次早一刻V21.json>` 重演和验证配对；若无足够证据，得到 unrecorded 或 mismatch，而不是零。测试导出不应含个人资料或真实玩家数据。
- 候选结算只能由可信的真实胜利事务调用。没有产品开关；不要将客户端随意提交的“胜利”或可编辑实验回放接到正式发奖。

## 复核优先级

1. 决定是否接入被动建议和明确追踪的同一套判断，核对宗道阶碑、容量反馈与挂载失败的回路。
2. 根据隔离经济报告决定是否继续宽样本验证；未批准前保留现行掉落。
3. 对照实玩导出的真实等待与机械等待，优先复核严格冲塔末段与非首选道途，不把离线总时长当活跃手操。
4. 独立有界修复（例：旧引雷半秒分段）不写到别线文件；保持可复验补丁和失败样本。

见 [双端实拍入口](BROWSER.md)、[两轮挑刺](POLISH_LOG.md) 与仓外校验清单。所有评估均相对固定输入，不按主线新 head 复用旧截图。

全套工程回归：安装原锁依赖后运行 `node docs/development/V8-22A/verify.mjs <固定基点的 dist>`。浏览器命令见上。历史剑道审计需本地拥有 `c6dbd345cded8d2397bf81fa9c18830bd37101dc` 的源码对象；部分克隆先用 `git archive --format=tar c6dbd345cded8d2397bf81fa9c18830bd37101dc src >/dev/null` 使它们可用。比较必须使用同一 Node 工具链。
