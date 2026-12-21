# A → C：从已有场景读取同一条建议

唯一公开入口 `src/store/hunt27/guide28.ts#create28(host)`，host 为现有 `useGameStore`。只在相关场景打开或玩家请求时加载，不在挂载游戏、首页画静态牌面或预取时触发。常驻同一份适配实例；不支持该能力的独立分支仍使用 V8-27 路由。

```ts
// 放在 src/components/ 根层的 C 适配文件，不是 App 的静态 import。
const loaders = import.meta.glob('../store/hunt27/guide28.ts');
const mod = await loaders['../store/hunt27/guide28.ts']?.();
if (!mod) return show27();
const guide = (mod as typeof import('../store/hunt27/guide28')).create28(useGameStore);

const q = {view: 'next'} as const;
const page = guide.read(q);  // 同步、无写入
const primary = page.rows.find(row => row.kind === 'next');
const link = primary?.actions.find(a => a.enabled && a.kind === 'navigate');
if (primary && link) {
  // 在玩家点击回调里执行，不在 render/effect 或读证据时执行。
  const result = await guide.act({q, revision: page.revision, rowId: primary.id, actionId: link.id});
  if (result.ok && result.target) openExistingTarget(result);  // 检查控件挂载再聚焦
  else refreshItsFacts();  // 也涵盖只完成复演、并不导航的 ok
}
```

`revision` 是不透明的即时读数，不落盘，不缓存到其他档，不从字符串拆字段。它绑定档代、世代、所读范围、权威票和曝光行；只有原样带回最新 `q/revision/rowId/actionId` 才能执行。仅按能力的返回值路由，不能根据前端输入覆盖层数、报价、UID 或发放结果。行缺字段不等于零、无权或概率 100%。原因码未知时退回查看详情。动作 `navigate` 和 `retry` 不直接开战、消费或发奖。需要确认的动作必须再次由人确认；失败后重读，不在异常里重试扣费。

## 四种 view 与控制点

| view | 请求和回包 | 接现有控件 |
| --- | --- | --- |
| `next` | 空查询返回零或一个 `next`。吐纳例如 `target=meridian, guide=dantian, reason=first-breath`。开局后可有章赏、破境、其他合法事实。 `phase` 和 `map/rank/idle/track` 为注意力优先级，不是永久解锁。 | `[data-guide="dantian"]`，`meridian-<实际节点>`，`tower-enter`，`gear-inspect`；若有 `sheet=combat:prepare` 显式开备战，再用精确 `controlAttribute/controlValue/controlFor` 指装备，不假定它已挂载。无 scene 的章卷用 `shell:story`。 |
| `hunt` | 用真实物种 ID 或原件 UID。 `source` 行回答渠道、所得、状态与缺口；保底素材、普通原件、概率条件和过去已付不能混成同一行。 | 锁妖塔旧选层；论道 `arena-ladder`；锻炉、信札、商坊按返回 `target/guide`。没有已证实可用动作时只显示事实。跟踪不等于付费、更不等于拿到异相。 |
| `after` | 刚接受的塔战：有 `eventId`、实战胜负、实际到账差额、跨来源绝不猜 UID。进入出关弹层：留存净收益与最多一个 `next`。 | `gear-inspect` 准确指向仍在自己手里的那件；未解锁或已不持有时保持灰态。旧账不冒充当场开出的宝物。出关预告有 `afterDismiss`，用户点击后先拿到纯路由，再由既有 `dismissSeenReturn` 校验当前回执并关弹层；关不了就不跳。 |
| `coach` | 最近受理的原生单层败局；可收窄 `eventId/floor`。初读只给观察，按需复演；复演后最多一项已证建议，否则沉默。 | 同层复试 `tower-enter`，合法装备建议 `gear-inspect`。不把观察按钮当成复试，也不自动改变输入或装备。 |

`facts.observed` 区分已发生的结算、原件首次或恢复、已记的净值与复演对照；`facts.available` 不等于已领取。只有同票接受后才显示沙盘外的真实收益，不能从战斗预览或功能评价复算金币。 `facts.target/guide` 是现有路由，确实已挂载由 C 自己现场判断。

## 三条最短验收路径

1. 不导档的新档：吐纳→冲一穴→亲自入塔→拿到一件实际新物→比较→留或换→用同套配置再战→归山刷新。首层刷新不应抢走去看第一件装备的机会；试穿、退出、写盘失败不能标结。用已保留的真实旧档复验高阶权益未回退。
2. 在实有来源与原件详情查看追猎：选择可达的精确敌层，再走原生战斗，从同一受理回执核对普通战果和额外材料；离开、重复、满仓与换世均对照。B 的付费锻造在独立报价和确认链，A 不凭状态猜异相。
3. 在实际败局打开回看：先显示观测，只有复演有改善才显示一条。核对同资源、同敌、同输入预算；条件变动重读。拒绝时仍能回到已有备战，不必为了建议花掉破境储备。

前端挂载、样式和玩家文字不在本分支。B 线消费桥只验证样本与契约；只有 C+B 的真实联枝再走同一三条路径后，才能说所有新按钮在正式界面可达。

### 跨世旧层的重刀例外

同样叫「第 5 层」，第一次清真正前沿和回打旧层不是同一份权利。前沿若有原生首获，托管真胜仍可出重刀。已跨过前沿而欠本世手动首王时，`dated / reunion / manual-king` 明确有 `facts.requiresManual`。准备模式为自动时行动拒绝 `manual-input-required`；`prepare-manual` 仅导航到现有塔门的 `[data-tower="options"]`，用户由 `[data-tower="auto"]` 自行决定是否切换。只切模式或没有原生有效操作并不等于亲手取胜。显示条件下的 `minBodiesOnQualifiedWin`，不能把 `minBodiesOnWin: 0` 改读为必出。真正的原物和附带材料仍只在原生结算受理后显示；拒绝手动的人继续走别处。
