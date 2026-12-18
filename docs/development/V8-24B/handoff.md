# 器随人道 · A/C 接线契约

固定输入 `4ca73f8ef74a70dbdc642601342ebc9c16c48a4a`。B 没改正式场景、玩家文案、启动配置或上游发奖。下文的“正式”指规则由实际 Store 及生效流程执行，不表示 C 已把它显示给玩家。

## 延续原入口，按身份而不是种类键

现有 `src/store/natalCraft/index.ts` 的列、报、撤、落锤、试战与复核接口保持语义。只在打开相应交互时按需引入。C 在当前集成未提供独立能力时，回到原 `beginOriginalTrial23` / `recheckOriginalTrial23`，不能假填新返回。正式装备、试战、入塔和结算均应保留原对象引用；不得从截图、回执文案、同名或客户端数值推算收益。

- `listOriginals23()`：显示当前真身实位、本命、保管、培养和已付形体。先天、曾发生渡劫、主动截取、装入雷意和实战触发是五个事实；不可合成一个“雷级”。同名二件只按各自原物 ID 查工具信息。
- `previewOriginalAction23({type:'life'|'growth'|'forge', ...})`：预览不扣任何材料，不滚动未确认的炉签，不发雷痕。转出、牺牲、洗练落定均要显式确认。只有 `commitOriginalAction23(ticket,{deliberate:true}).ok` 表示原写入成功；`duplicate:true` 不是第二笔收付。不应自动补发退费。
- 新 `readOriginalDebit24(ticket)` 为 A 的结构化净变动样本。在同一存档会话通过写盘才出现，复制/关闭/取消/失败票没有新事实。每行 `{resource,before,after,change}`，耗用 `change<0`，返材 `change>0`，零不输出。石、器魄、神识、业煞、宗门碎片、洗练石、令及草药不混列；投料后补回的净数不是未发生扣料，完整标价看成长专册。读到旧成功票可以复核原记录但不能再收付。A 的源账不能把此收据当作领赏权。
- 新的器物经历接口按真实原物读可选 V21 字段，没有前史就显示未知。仪式留痕不能代替玩家取雷；换到新同型没有权利。原两参/三参 `collectRelics` / `grantTreasure` 保持来源结构、批次语义及旧回执，不改变 A 的供应。

## 同敌、同药、同操作，不是预测必胜

```ts
const api = await import('./store/natalCraft')
const proposal = api.previewOriginalAction23({type:'life',action:{kind:'equip',id:originalId}})
if (!proposal.ok) return showReason(proposal.reason)
const comparison = api.beginOriginalTrial23({floor,plan,tape},proposal.ticket)
if (!comparison.ok) return showReason(comparison.reason)
// 展示 before/after 相同起点、敌方、实际药、消耗、命中、拦截、漏怪、结局，以及另一侧未用的录入。
if (!playerActuallyConfirmedEquipment) {
  api.cancelOriginalTrial23(comparison.trial)
  return api.cancelOriginalAction23(proposal.ticket)
}
const receipt = api.commitOriginalAction23(proposal.ticket,{deliberate:true})
if (!receipt.ok) return showReason(receipt.reason)
const debit = api.readOriginalDebit24(proposal.ticket)
const actual = api.prepareOriginalRematch24(comparison.trial,'after')
if (!actual.ok) return showReason(actual.reason)
// 只有用户真的点出战后调用 launch()；prepare 与试演本身均不扣丹，不入盘。
if (!playerActuallyConfirmedStart) return actual.cancel()
if (!actual.launch()) return showUnavailable()
const result = runOfficialCanvasWithActualInputs(actual.setup)
const checked = actual.settle(result)
```

示例中的交互标志、文案和实战画布由 C 提供。调用 `prepareOriginalRematch24` 会保留一张现有 Store 开局票；选 after 前须先提交同一张报价，已取消、失败或其他报价不能替代（not-confirmed）；离开抽屉用 `actual.cancel()`，或在未开战时撤销试战票阻止发起。对象、药、开局、会话、实位或两侧选择不同会拒绝匹配，不改变正式奖励。已受理的合法实际战斗若玩家换操作照样结算，只说明 `different-input`，不称同一回放。某方先终局导致后续输入未用时返回 `matched-prefix`，只比较已执行片段。没有原生受理，始终 `store-rejected`，即使模拟赢也不能发奖。原因保留既有枚举，附加接口可独立不接。改炼等报价保留 2 分钟（最多 24 张），试战保留 5 分钟（最多 8 张）；战斗已正式开始后由 Store 的战局和存档会话守卫管理，并不在战斗中因试战计时踢人。

## 战斗事件给 C，不给玩家台词

实际锁妖塔从同份 `InkSetup` 走固定拍。用 `relicTrail(arena, sinceTick)` 读取真实事件，按拍、原物、通道、主股和分股区分；交界使用闭区间时自行去重。命中、反制、候守、折返的展示不能反过来改变模拟。事件不写入个人存档，空目标不是命中，无第二真实实体不能造出牵引优势。真正截击要看阻止的有效威胁。锻材与原物来源、实位、契约、资格不由画面推断。原画四阶段只供审稿，未接正式资产。

纪传用 `src/engine/natalCraft/lifetime/journey.ts` 的 `readOriginalJourney24(state, objectId)`，空记录只表示旧事无证，不是从未发生。A 线旧抽卡入口并非 B 的写盘事务，若写盘失败可能暂显未存的结果；受保护的 `chronicleAction` 例见生涯审计。不要读取私人存档复验。擂台和试炼不能直接展示锁妖塔专属轨迹为已发动。

## 复验和安全停用

```sh
node docs/development/V8-24B/store-proof.mjs --out /tmp/24b-store.json
node docs/development/V8-24B/store-proof.mjs --negative # 退出 1，craft-debit-not-equal-to-durable-balances
node docs/development/V8-24B/verify.mjs
```

V21 是向后读取、非让老客户端覆盖新档的双向写协议。暂停新增入口不需要删玩家历史。导入前保留最新完整原档与旧备份；拒绝损坏、不覆盖。只读预览不是迁移时机。如果临时缺少 C 前端或跨线可选入口，原流程仍不需要新素材或未来模块。
