# C1｜十五位裸卡的第一招，以及 105 个不卖钥匙的成长位

普通本体 R0、尊者本体 R2，蛊/窍/铭全为 0，便可使出本人的完整解题动作。**牌可以买到另一种走法，不能买到进入考场的资格。** 以下是 Wave 2 待实装合同；数值例是确定性输入和验收期望，不能当作现版引擎胜场。

机器入口：[c1-guardians-105-nodes.json](c1-guardians-105-nodes.json)。`guardians` 按真实 ID 给出裸卡触发、落点、代价、强弱及无需该卡的原生替代；`nodes` 是导入表；`zeroGuCases` 是固定正反例。

## 编码口径

- **120 个导入行 ≠ 120 个独立技能。** 15 个 G0 + 15 人 × 7 个真实成长键 = 120；105 个成长格中，归档 14G5 的 15 个 G20 代表核心已前移到 G0，原 G20 格只留容错选项；其余 90 格逐格给出新参数与反例。不能少做 G30，也不能用 G0 冒充付费成长格。
- `unlockRealmIdx` 在本表专指**护道人转数索引**，不是主角境界。G0 用持有资格；养蛊 R4，开窍 R6，铭刻 R7，并同时校验当世 `effectiveGuardianProgression` 实际可用的蛊、窍、铭。不能用暂封的 G20 装 G20 路线，也不能据此把 G0 核心封掉。
- 每个成长格是同一原语的**可选参数组**，不是七个后台监听器。入场选一个已解锁组，不选即 G0；在 `defaultProfile` 上仅替换 `operation.parameter`，其相伴条件读 `coupledParameters`。距离条件只在相应内/外环生效。改落点、存指令或缩个人 CD 均不生成第二原语。未压低既有数值的理由不加入面板常驻池，所有新增永久乘数均为 0。
- 新档硬切，不沿用 14G5 草案的「旧满血复活 / 旧双盘 / 保留原返能」双轨。R0 基础不读高位门槛。G0 证明只要求题目出现相应**真实对象**，不许在空场凭空生灯、壳、弹或球。
- 时长为 120 Hz 整数刻；判定用 `[open,close)`。表的 `windowTicks` 是根认可的最长期限，不是全队冻结时长，更不是统一的 Q 红圈。C3 定义可交互红圈，C1 仍须受真实目标寿命/开放期限约束。位移用 `towerInk/geometry.ts` 世界单位；横屏 `(400+(x−cx)u,240+(y−cy)u)`，竖屏 `(240+(y−cy)u,400−(x−cx)u)`，`u=40×zoom`，逻辑底图 **800×480**。不是“每单位固定 50 CSS px”。

## 裸卡能做什么、何时失手

| 人 / 作业 | 可见、可验的一拍 | 高阶只换哪条路（示例） | 反例 |
|---|---|---|---|
| 龙公 · K6 | 身前真实扫过的普通弹由 1 变 0，必须本人赶到交点。 | A3 把收势后挪 0.45 单位。 | 附近另一枚弹仍可击中；光束不可挡。 |
| 凤九歌 · K1 | 队友同一个小技排程从 156 提前至 132 刻，不另开技能。 | E30 牺牲 1 单位覆盖，再抢 6 刻。 | 沉默、终结技或余 23 刻不拨。 |
| 陈衣 · K4 | 牵真实灯至近处，最多补 54/216 救援进度，最后一步仍须本人/队友完成。 | G30 拉距 1.2→1.5，但只送 42 进度。 | 尸体不是灯；不能瞬间复活队友。 |
| 薄青 · K3 | 同代盾真破才留一处准星；命中仍需原生挥击。 | A3 向目标切侧偏 0.5，斩的是实物。 | 不会再破一次定，不给 Q5 永久空门。 |
| 白凝冰 · K5 | 一枚弹在霜轨暂停 48 刻，再沿原向飞行。 | E60 可冻 60 刻，但要贴到 1.3 内。 | 冻弹不计返核，原绝对寿命不会延长。 |
| 紫山真君 · K2 | 一条实际即将结算的读条被取消；同源有 192 刻恢复。 | G20 站定可把可达距 5→5.4。 | 不断不可断招；原危险圈不被全屏删除。 |
| 武庸 · K1 | 最少两只可移活敌，首只与风眼距离可从 1.6 降到 0.4。 | E60 选短牵不把敌人拖出毒区。 | 只有王加一只杂兵不出票。 |
| 陆畏因 · K5 | 墙上扣一耐久，300 实扣变 150；不是全局减伤。 | A3/A9 分别守一侧墙。 | 满血 1000、来击实扣 249 不触发；绕后也不挡。 |
| 黑楼兰 · K3 | 真破当前代盾，推开一名护卫露出射线。 | E60 短推 0.6，让护卫留在下刀扇面。 | 孤王无护卫时不边打边凭空破壳。 |
| 东方长凡 · K2 | 拾一颗实球，把既有额度只交一人，最多 18 怒。 | A3 将同一笔交给后排。 | 无球、满怒、老球重领均不发；不立刻代开大招。 |
| 气海老祖 · K6 | 真的截一弹并送至本相核才计 1 件；只接住不算。 | A3 可走脚下折点，寿命不续。 | 截后换相，返件作废且不退券。 |
| 楚度 · K4 | 本人真中致死击才留阵 120 刻，1 HP、不能攻击/治疗。 | E60 自愿于 96 刻放开底线并撤退。 | 同击若打主角则无票；到期后照样可倒地。 |
| 星宿仙尊 · 可选 | 自己已有的同一棋盘改落点，不加一盘或叠占。 | A9 将三格旋转 90° 换边。 | 过期盘、被墙封死的点无效。 |
| 红莲魔尊 · 可选 | 退到真实可达安全脚印，只改 x/y。 | A3 可只退至中点。 | 旧点已经着火或换波时拒绝；不会退还耗券。 |
| 幽魂魔尊 · 可选 | 100 点包实杀剩 80 HP 敌，仅将剩下 20 交邻敌。 | A3 改取前方窄锥。 | 无余量无跳；次生击杀不再出票。 |

## 账本与接入

1. **一根一付**。只接底座签发的本场原生攻击、受击、敌读条、敌弹。预选不是根。先验存活、来源、实际碰撞/前置事实、目标代、相位与视线，再按有效候选的距离与 UID 稳序选目标。护墙用减免后待实扣，借命要本人真致死。拒绝不改针对该动作的任何状态。
2. **先原子扣票，后给效果**。`rootEventID` 全场唯一；个人上限、同队 `familyLimits` 上限与硬锁共同生效。个人准备不早于同族锁，目标的独立恢复从控制结束算；换波、换人、回位均不清账。几个被动可看到同一弹，但只有一个能把它真正变成挡弹/返核。已承诺的飞行件中途落空不退款。
同根还要排**谁来付**，不只排攻击目标：先过滤不合格者。跨层优先级固定为强制考题结算 → 原生保命/拦截/打断 → G0 原语 → 可选 C2。另一枚较早原生根打开了 C2 门，也不能挤掉已经合格的 G0；仅上层均不合格时可接下一枚真实攻击根。明确动作意图只在同一层内决胜。G0 内按作业判题：K6 有同代可达真核时由气海收该弹，否则把有效来弹交龙公；K1 扇内足两只可移敌时先武庸，否则试凤九歌合法待办；K3 真护卫堵住破壳走廊先黑楼兰，否则试薄青真裂点。同榜再比截止刻、实体 UID、原语 ID，永不靠订阅/数组顺序。同根只胜一人，落败者不进 CD；返件已飞才遇换相，不再转交龙公。

3. **预算只花一次**。递盏改派本来会入账的星球，必须截走原群发和主角份；不允许读到“拾到了”再奖励一遍。余波只取同包未用部分，打掉尸体不是新来源。C2 联动读已验证的局内后置状态，另花一个真正的原生打击根；不能靠订阅 `Observation` 触发。
4. **验收看前后量，而不是特效数**。记录 `attemptID/rootEventID/phaseID/sourceUID/targetUID/partUID/castUID` 及 `before/after/unit`；不开旁路不应改数值。每人一份正输入、一份单变量反例。试演账独立，不生成首通、掉落、XP、耗丹或存档。这里不把“20 点返件/余波”算作 20% 永久输出。

**本轮代码锚**：基线 `51d7993656ea3dc5174e6cc88e0febb79cbb471f` 的 `src/data/starGuardians.ts`（15 个 ID/稀有度、七档具名成长）、`src/engine/starGuardians/engine.ts:164–177`（有效等级）、`src/engine/towerInk/guardians.ts`（每人的现有施法分支；拦弹 :1054；原生拾球 :1186）、`src/components/towerInk/view.ts:11–24`（投影）。[14G5 设计母本](https://github.com/wrd233/wendao/blob/52a33daaef041134ff3ff5bc217b0f213c8bc243/docs/design/14g5/W2-A-GUARDIAN-KITS.md)仅保留动作身份：归档 G20 准入、旧档迁移和旧返能不是本版承诺。

## 可复跑：G0 数字探针

在仓库根用 Node 24 直接读下方固定参考运算，无依赖、无写入；它独立算出 15 个局部动作的数字、15 个单条件拒绝或落空，并核对全部 105 个变体。**不模拟**生产碰撞、托管走位、自然解锁或整场胜负。合拢验收仍须在同敌、同输入、同预算快照下，以生产 `Observation` 证明真实对象、命中和代价。跨表图、双禁、重复/换波用 C6 校验器。

```sh
awk '/^```js$/{p=1;next} p&&/^```$/{exit} p' docs/design/v15-combat/C1_GUARDIANS_0GU_SPEC.md | node --input-type=module
```

```js
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const d = JSON.parse(readFileSync('docs/design/v15-combat/c1-guardians-105-nodes.json', 'utf8'))
const ok=(cond, value)=>cond ? [1,value] : [0,null]
const evalCore={
  LG_INTERCEPT:f=>ok(f.flying && f.blockable && f.crossing && f.distance<=2.4,0),
  FJ_RELAY:f=>ok(f.small && !f.silenced && f.due-f.now>=24 && f.due-f.now<=72,Math.max(f.now+1,f.due-24)),
  CY_LANTERN:f=>ok(f.liveLamp && f.fromHpLoss && f.clearPath && f.progress<f.threshold-1,Math.min(f.threshold-1,f.progress+54)),
  BQ_FRACTURE:f=>ok(f.shieldBefore>0 && f.shieldAfter===0 && f.sameGeneration && f.actualOpeningTicks>0 && f.aimAnchors===0,1),
  BN_FROST:f=>ok(f.sweptRail && f.ordinary && f.lifetimeLeftTicks>0,Math.min(48,f.lifetimeLeftTicks)),
  ZS_INTERRUPT:f=>ok(f.canInterrupt && !f.immune && f.castPending && f.due-f.now>=1 && f.due-f.now<=48,0),
  WY_GATHER:f=>ok(f.mobile>=2 && f.firstDistance>0 && f.wallClearance>0,Math.max(0,f.firstDistance-Math.min(1.2,f.wallClearance))),
  LW_WALL:f=>ok(f.maxHp>0 && f.lossBeforeWall>=.25*f.maxHp && f.wallOnIncomingSide && f.durability>=1,f.lossBeforeWall*.5),
  HL_BREACH:f=>ok(f.hadShell && f.nowEmpty && f.guardMobile && f.sideClearance>=1,f.lateralStart+1),
  DF_ORB:f=>ok(f.orbUnclaimed && f.playerDistanceToOrb<=.65 && !f.energyLocked && f.recipientEnergy<100 && f.originalPacket>0,Math.min(18,f.originalPacket,100-f.recipientEnergy)),
  QH_RETURN:f=>!f.blockable||!f.partOpenAtCommit||!f.pathClearAtCommit ? [0,null] : [1,(f.samePartOnArrival && f.arrival>=f.now && f.arrival<Math.min(f.now+120,f.partExpiry))?1:null],
  CD_ANCHOR:f=>ok(f.self && f.stationaryTicks>=18 && f.hp>0 && f.incoming-f.shield>=f.hp,1),
  XS_GRID:f=>ok(f.boardActive && f.legalDestination && f.mobileInGrid>=1,f.xBefore+Math.max(-1.2,Math.min(1.2,f.xRequested-f.xBefore))),
  HLT_REWIND:f=>ok(f.hadGraze && f.safeMark && f.legalPath && f.markAge>=0 && f.markAge<144 && Math.abs(f.xBefore-f.xMark)<=4.5,f.xMark),
  YH_CHAIN:f=>ok(f.activeHole && f.nextAliveNonBoss && f.hpLeft>0 && f.packet>f.hpLeft+f.shieldLeft,Math.min(f.packet*.25,f.packet-f.hpLeft-f.shieldLeft)),
}
assert.equal(d.nodes.length,120); assert.equal(d.guardians.length,15)
assert.equal(new Set(d.nodes.map(n=>n.guardianId+'/'+n.nodeKey)).size,120)
assert.equal(d.nodes.filter(n=>n.role==='remaining-growth-profile').length,90)
assert.equal(d.nodes.filter(n=>n.role==='former-core-slot-now-optional').length,15)
for(const g of d.guardians){
  const ns=d.nodes.filter(n=>n.guardianId===g.guardianId), b=ns.find(n=>n.nodeKey==='G0')
  assert.deepEqual(ns.map(n=>n.nodeKey),d.nodeKeys)
  for(const n of ns){
    assert.equal(n.primitiveId,b.primitiveId); assert.equal(n.rootTrigger,b.rootTrigger)
    assert.equal(n.hardLockTicks,d.familyLimits[n.family].hardLockTicks)
    assert.ok(n.cooldownTicks>=n.hardLockTicks && n.maxChargesPerBattle<=d.familyLimits[n.family].maxChargesPerBattle)
    assert.ok(n.maxTargets<=b.maxTargets && n.maxTargets>0)
    assert.equal(n.producesRoot,false); assert.equal(n.energyRefund,0); assert.equal(n.permanentMultiplierAdded,0)
    assert.ok(Math.abs(n.rangeLogicalPxAtZoom1-40*n.maxRangeWorld)<1e-8)
    if(n!==b){
      assert.deepEqual(g.defaultProfile[n.operation.parameter],n.operation.from)
      assert.notDeepEqual(n.operation.from,n.operation.to)
    }
  }
  const p=d.zeroGuCases.find(c=>c.caseId===b.zeroGuUsableProof)
  assert.deepEqual([p.setup.guLevel,p.setup.apertureCount,p.setup.engraveLevel],[0,0,0])
  const run=evalCore[b.primitiveId], [debits,value]=run(p.inputFacts)
  assert.equal(debits,1); assert.ok(value!==null && Math.abs(value-p.expected.after)<1e-8)
  const [negativeDebits,negativeValue]=run({...p.inputFacts,...p.negativeControl.replaceFacts})
  assert.equal(negativeValue,null); assert.equal(negativeDebits,p.negativeControl.expectedRootDebits)
}
for(const t of d.rootArbitration.fixtures) for(const reverse of [false,true]){
  const eligible=(reverse?[...t.candidates].reverse():t.candidates).filter(k=>!t.ineligible?.includes(k))
  let winner=eligible.find(k=>k===t.explicitIntent)
  if(!winner) winner=(d.rootArbitration.kitPreferences[t.kit]??[]).find(r=>t.trueFlags.includes(r.requires) && eligible.includes(r.prefer))?.prefer
  if(!winner && eligible.every(k=>k==='C2_FINISH') && t.previousDistinctRootArmed) winner='C2_FINISH'
  assert.equal(winner,t.winner)
}
console.log('C1: 18 same-root arbitration checks (9 fixtures × both registration orders).')
console.log('C1: 15 G0 + 105 profiles; 15 numeric positives / 15 matched negatives; QH post-commit expiry debits 1. SPEC ONLY.')
```
