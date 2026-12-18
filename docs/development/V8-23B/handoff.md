# 万物有缘：正式规则接入

本线基点 `ba7ad3c705db2a4af04114c78490096149667cf3`。原装备面板、玩家文案与部署不在本线。首次打开器物详情时才加载 B 的界面适配，不放到启动预取。正式塔战和 V21 存档不需要总控重复写交易层。

## 以原物标识驱动，不以器种当主键

`src/store/natalCraft/index.ts` 是调用入口。器种 ID 查目录，小图及原部位；原物 ID 查持有、形体、先天、题名、养成、契约和逐场亲历。一人一契不等于一件装备，不同原物可共享器种，但不能重复占位或叠乘。同种旧方法仅在原物唯一时执行有代价的改变。原有保底、定轨、碎片、溢出权益继续存在；有多个原物时使用 `allocate-star` 或 `allocate-refine` 给指定原物，不能猜测。现有旧画面按器种显示，原物计数用新接口而非旧库存数组长度。

```ts
const relics = await import('./store/natalCraft');
const view = relics.listOriginals23();
const item = view.items.find(o => o.id === id);
const q = relics.previewOriginalAction23({
  type: 'life',
  action: { kind: 'equip', id, slot: 'weapon' },
});
if (q.ok) {
  // 显示前后装配、契约和花费。用户点确认时用原 ticket，不能 JSON 持久化。
  const test = relics.beginOriginalTrial23({ floor, plan, tape }, q.ticket);
  // 试战结果没有资格用来结算真实战果。test.trial 可以核对正式再战的开局。
  const result = relics.commitOriginalAction23(q.ticket, { deliberate: true });
  if (result.ok && !result.duplicate && test.ok)
    relics.recheckOriginalTrial23(test.trial, 'after');
}
```

- `type:'life'`：按原物换装、离位、题名、锁定、立/改/续/解绑契、指定带走、赠予、出借归还、形体调整、同渡权益的取/缓/舍/反悔。先确认试演与实际配装不同。现实胜负通过正式 Store 发票，不接收实验手工胜负摘要。
- `type:'growth'`：全材料养成，或预览并明确消耗一件合条件的普通原物。随机锻造预览只给路线、门槛、保留策略和价格，不露下一炉先天；成功写盘后 receipt 才含实际产出、材料与原物 ID。旧式重复奖励不是另一件器物。
- `type:'forge'`：给形体、触发、目标、负荷、路线、实际用到的雷源；未选雷源时使用当前全部已取雷意，改动后必须重报。显式默认 sealed 与省略相等，排列不产生新花费。确定可付且契约生效才落锤。试一眼的 `forecastOriginalForgeTrial23` 是明确隔离反事实，无试战票、不可写盘。
- `cancelOriginalAction23`、`cancelOriginalTrial23`：关闭抽屉和切档时作废。交易票在一屏会话内、两分钟、最多 24 张；试战对齐票五分钟、最多 8 张。拒绝原因原样传给界面本地字典。成功重复确认是 `duplicate:true`，不是新收据。
- 重点原因：`ambiguous-original` 需要准确 ID；`unchanged` 表示无变更、零扣料；`requote`、`save-changed`、`expired`、`closed` 必须重新打开报价；`battle-active`、`pending-choice` 不许边打边改；`save-not-ready`、`write-not-committed` 不得显示完成或就地改背包。保持原有存档故障提示，再读实际 Store。具体行动仍可返回 `no-flex`、`no-room`、`locked-slot` 类正式原因，按各模块专册一次映射。
- 试战封存实际敌方阵、药、兵形、起始资源及输入；若一方更早终局，返回未用输入数，不能说完整等价。敌方或入口有变则拒绝用同敌预言。按需展示真实 hit 日志及 relicEvents，只有 hit/拦截之类事件能说明实质发生，不能用动画当命中。

## A 的来源交接

原入口 `collectRelics(state, ids, origin?)` 和 `grantTreasure(state, item, origin?)` 接受同一个可选只读末参。原函数两参、窄 Pick、旧结果仍可用。有 A 授权交易才传稳定键；不得把来源字符串当作领赏能力。对真新物保留出处和批内位置；真实两参且没有可信证据的来源显示未知。原物失去之后旧回执不重建物权；仅目录的已验奖也防止重复累计。只读验证命令：

```sh
node docs/development/V8-23B/origin.mjs --read /absolute/path/origin-23.json
node docs/development/V8-23B/origin.mjs --write-example /tmp/origin-23.json /tmp/reward-evidence.json
node docs/development/V8-23B/verify.mjs --out /tmp/v823b-qa
node docs/development/V8-23B/verify.mjs --negative
```

冠奖、扫荡、塔关仍由其正式来源控制。B 不改上游奖励或队列。单线原擂台和扫荡还缺 A 的可选末参接线时，只保存已有的可信出处或未知；不能据时间、库存净涨或同名确定某笔归属。B 塔中按已核验的真实 boss/进度两个批次处理，先合并 BOSS 再处理进度；只有入战已在位的原物累积经历。请总控组合验证 A 的发出样本与 B 的读取，确保首胜及旧匣同场不混。

## 存档和安全停用

保持 V21，原物账是可选字段。旧档没有证据就不补造雷劫，也不把虚影、复刻、赠出的原物当作自有。新字段损坏时拒绝护住原档，不静默删字段；读原有历史备份的方法不变。回退时先保留完整的新 V21 文本和原应用版本；让新客户端继续读、但停用新的动作入口可保住历史和权益。禁止拿不知道新账的旧客户端覆盖新档。用独立的副本和旧原档检查回退时，不以恢复覆盖真实用户存档。没有正式组件接入，不等于上线。
