# V8-23A · 初入仙途

基点为 `ba7ad3c705db2a4af04114c78490096149667cf3`，树为 `531f81643b8bee88cdfc2ffc62ccc4e3a70dc0ca`。本线不修改正式页面、样式、场景挂载、V21 格式或器物成本。见 [十项验收](ACCEPTANCE.md) 区分真实动作与待接界面。不要把测试台当正式页面，也不要把受控快照当自然新档。

## 接线

### 下一步、任务和教学

以同一个真实 Store getter 创建一次按需引导会话。各入口共用查询，不要在组件各自算条件。先读建议；用 beginNavigation() 绑定本次目标，待宿主观察到场景、抽屉、锚点及禁用状态后再次读取。锁妖塔备战的 `control` 是具体属性和值，不应转成一个不存在的通用 `data-guide`。

```ts
const live = useGameStore.getState;
const { createJourneyGuide } = await import('src/engine/journeyGuidance');
const guide = createJourneyGuide(live);
guide.track({ kind: 'goal', id: 'imprint_ten' });
const view = guide.read({ source: 'home' });
```

用户本人点名而不是页面初见时才创建追踪。已学、已入场、已读和本次暂缓不能当领奖证据。任务确认使用既有 Store 写者并传当前 `saveEpoch`。页面离开、换档和轮回后丢弃陈旧回调；不要跨档复用会话对象或把它写成另一套永久存储。原因码和真实动作样本见 [引导](GUIDANCE.md)。

### 塔、擂台和出关

塔沿用 `beginInk → launchInk → settleInk` 真实校验链和原回调顺序。试刀时直接使用低阶亦可打开的塔内备战，不必自行开放藏剑阁。装备对比不能替玩家换装。塔和扫荡来源分开见 [战果](TOWER.md)。

拟接回执的宿主从 `src/store/firstJourney/arena.ts` 调用 `readArenaEntry(masterId, pacts)` 和 `startArenaEncounter(masterId, { receipts: true, ...已核准的宿主回调 }, pacts)`。只在 `read()` 返回 `credited` 后展示相应增量；退场用 `close()`。不要传模拟的结果、随机数或奖励策略。旧 `ArenaPanel.tsx` 仍使用既有 `createMasterDuel` 路径及 `fullReward` 语义；不能先切奖后仍按旧文案声称每次有新匣。前端接通前两条路径都必须正确描述自己的交易。点选新旧匣使用 readArenaChoice() 的当次票与 claimArenaChoice(ticket, optionId)；不可复用旧头匣或旧档的票，即使文字相同。固定权益、旧匣位置、工具和验收边界见 [擂台](ARENA.md)。

出关只读取已存在的回执。按需导入 `readSettledReturn` 自 `src/engine/returnLedger`，传最新 Store 快照。新页面优先用 src/store/firstJourney/returned.ts 的 currentReturn(options) 取得回执和票，退出调用 dismissSeenReturn(ticket)，避免早一夜的旧回调关掉当前回执；不重跑结算。老档缺当次回执只显示未知，不推断一无所获。开岁华匣是另一笔，不计入夜间生产；来源与收支例见 [出关](RETURN.md)。

### 飞升前卡点与跨线样本

`readAscensionRecovery(state, now)` 自 `src/engine/firstJourney/ascensionRecovery.ts`。如已具备图纸，继续实际建阵/制核/落位，已拥有但未使用的法则不能计为已装配。推荐是明确下一步，不购买、不改修为、不掷市场；见 [长期轨迹](JOURNEY.md)。

来源字段 `source` 是 `tower | sweep | arena`，`sourceId` 为十进制层数或擂台对象标识，`eventKey` 只标记本次入库事实、不具备领奖授权。由获准的发放入口传给原双参 API 的可选第三参，保留其完整返回补丁。B 接收的仓外 `origin-23.json` 每行是一笔真实入库调用的前后状态；一场战斗的前后净账另存，避免用外层整场状态把两笔交易混一行。不要以 A 试验档推断 B 新字段已生成。

## 验收顺序

```sh
npm ci
V823_BASE_CHECKOUT="$BASE_CHECKOUT" node docs/development/V8-23A/verify.mjs "$BASE_DIST"
node docs/development/V8-23A/clone-audit.mjs --negative  # 预期非零：clone.first-assignment.early-credit
node docs/development/V8-23A/origin.mjs --write "$ABSOLUTE_ORIGIN_JSON"
python3 "$PACK/check-scope.py"
```

在原锁 Node 24 环境用不同工作树先构建固定基点 `BASE_DIST`。`verify.mjs` 输出每项退出码与各自临时日志；不覆写预期。双端点击、临时试验入口、回档与真实冷请求数据见 [实玩](BROWSER.md)。仓外证据包保留发生过的实际失败、反事实和原始记录。

## 回退

停止接线时退回旧查询和旧擂台入口；同场只能一个动作写者，不同时启动两条结算。换版本前导出原始 V21 字节、核对校验值并在独立测试档读回。已领取的固定权益、器物和历史不从旧进度重算。需要回退规则时由总控在源代码上反向集成，不用旧客户端覆盖已在新规则结算后继续成长的存档。
