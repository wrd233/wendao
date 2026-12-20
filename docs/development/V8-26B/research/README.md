# 观器悟法：接入与复核

**学的是一手，不是第二件器物。** 真身、持有、已学、当前选择、本场实际启用和实际命中是六件不同的事。普通养成无需进入此流程。研究不会改任何已有开局步骤、掉率或前端文字。

|手段键|真实来源（本样本）|何时值得用；何时无效|
|---|---|---|
|silk-recall|流莹丝剑 r1，第四层首通|借来一段归路，折返时看持剑人此刻的位置；不复制丝剑自己的身段与攻速。|
|iron-set|玄铁重刀 r2，第五层首通|站定后以较窄、较慢的一击换真实架势压力；不断移动会放弃蓄势。|
|gourd-cache|幽冥万毒葫芦 r7，第二十三层首通|不同刻度的真实接触蓄起有限一份弹量；分到邻近目标，不把每一份再乘一轮。|
|seal-pin|坤元玉印 r10，第二十六层首通|在原地看见起手才能留印，施术者移开、窗口消失时不能追认命中。|
|robe-answer|紫霄雷甲 r13，第二十九层首通|真实盾面吃下一次来袭才有回击；无受击或无承伤不凭空开火。|
|mirror-turn|玄水鉴 r15，第三十一层首通|有意守在有效时段可挡住一个本会命中的来袭并回引；按早、原本闪过、打不到来源，都不能算功劳。|

表里的简称不是新增玩家文字。直接持用来源的品阶、常规属性、成套/先天组合、独立来历、器历及九雷权益仍只归原物。不同手段共用**一个**有效位置；可按实际对手自由换，不叠六席。已成型器改造同一条形制通道；没有正式形制的合格器才获得一条有限借助手段的通道。

## 资格、收费、退路

- 来源是本人持有且形体相符的实体，按 **UID** 选择。真身未用过仍可供观察；已赠、受托、遗失、虚影、改形、待赠、待洗练及无法归属的借物均不冒认。稀有、命名、锁定或已有投入的来源不会被吞。受益器必须实际用过、结契、合法占战斗槽，考虑试炼有效槽位；目前只有已有七种可消费器形。已有同形不凭另一同款额外解一手。
- 学一手 **48 灵石＋4 器魄**，来源保留。每个受益 UID 至多记下六个不同来源手段，每手只学一次。同种第二个来源不能再扣，也不替换第一笔真实出处。未选中不影响实战；选装/换装/卸下都免费，不退钱、不改所有权。若极大旧余额的浮点刻度已无法准确扣去 48／4，拒绝交易，绝不把零扣或多扣报成成功。学与装可以分开，只有显式 `fit:true` 才同时替换原手段。
- 来源离手之后，先前付费学习仍属于原受益器；档案保留来源 UID、器种、原始证据串和学习时的世/纪元，来历未知就保存 `unknown`。本人失去受益器的物权或合法出战资格后，选择可以还在，但 `active` 必为 `null`。能不能跨世带回真身，沿原有传承规则，没有“学会就永远随身”的福利。
- V21 没有新顶层库、没有格式升级。只在真实受益原物上附可选 `study26`，旧档不补猜测。冻结共同基点旧程序连续两次回存，另用旧程序真的给同器付费强化后回存；新版重读仍有同一笔学习、同一选择及精确的独立扣款。旧程序本身不会运行未来战斗动作。结构校验拒绝串物、错种、假来历、未来时点、重复条目和未学装入；离线可编辑的普通档不是防作弊签名：两把同种、出生均未知的物品若被外部同时篡改，无法从备份反推出真实的付款意图；正式流程以确认时封存的那一个 UID 为准。

## 接入

按需导入 `src/engine/natalCraft/research/study26.ts` 的 `readStudy26(state,recipientUid,sourceUid?)`、`listStudySources26(state,recipientUid)`。前者返回 `learned`（有来源）、`fitted`（已选择）、`active`（当前实际有效）、`source`（应付成本、能否学习、精确阻因）。`src/engine/natalCraft/research/fitted26.ts:readFittedStudy26` 仅开战封存时读取，不搜每一个动作每一帧。没有 UID/证据不要自己从种类推断。

正式动作在 **`src/store/natalCraft/index.ts` 的已绑定导出**，不是在 `worldStore` 增加同名按钮。下面的调用由 `verify.mjs` 实际执行；不要求正式 UI 已接线：

```ts
const ctx = {floor:30, plan:{form:'sword',stance:'A',auto:true}, recordEvents25:true} as const
const sourceId = 'r1', objectId = 'old:relic_wooden_sword' // 此样本两个真实 UID，不要写死任意玩家的 r1
const unpaid = forecastOriginalStudyTrial26(objectId,sourceId,ctx)
// 有真实物权、但尚付不起时仍可试演；没有可提交的票、实时收益或待写补丁。
const q = previewOriginalAction23({type:'study',action:{kind:'learn',objectId,sourceId,fit:true}})
if (q.ok) {
  const rehearsal = beginOriginalTrial23(ctx,q.ticket) // 只读、可反复
  // 玩家可在确认前直接 cancelOriginalAction23(q.ticket)
  if (rehearsal.ok) {
    const paid = commitOriginalAction23(q.ticket,{deliberate:true})
    if (paid.ok) {
      const debit = readOriginalDebit24(q.ticket) // 非报价，只有耐久写入才有
      const live = prepareOriginalRematch24(rehearsal.trial,'after')
      // 真实渲染方调用 live.launch()；用实际输入结算 live.settle(actual)。
      // 已接受的回合才有 readAcceptedTurn25()，试演结果不授予同行经过。
    }
  }
}
// 撤下/重新装配仍走同一 preview→confirm，而不是直接改档：
// {type:'study',action:{kind:'unfit',objectId}}
// {type:'study',action:{kind:'fit',objectId,key:'silk-recall'}}
```

## 独立实验

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
node docs/development/V8-26B/research/verify.mjs
node docs/development/V8-26B/research/verify.mjs --full /absolute/external/research
node docs/development/V8-26B/research/verify.mjs --check /absolute/external/research
node docs/development/V8-26B/research/verify.mjs --negative # 故意串换 r1/r2；预期退出 1
npx --no-install vitest run src/store/natalCraft/study26.test.ts
```

无参数不写文件。冻结读写器只读指定基点的 Git 对象，不换工作树。输出含开局/F31 V21、31 场实际首通序列、每条手段的两个完整盘面、输入、命中、弹道、真实结算及旧版回存。检查模式对原始 V21 和输入重新预测、重新报价/收费、发起/结算对战，再与原始逐项比对；不是校验一张自报统计表。故意错样应以 `research-source-identity-mismatch` 失败。运行时间取决于并发和磁盘。

**条件**：种子 17，受控初始筑基、开放战斗、2000 石/100 器魄；没有直接给物品、注入 UID、改楼层或拿预测当实战。青竹全程未换，通过真实 F1→31 获取全部六件。七个 F30 对照共享这一个前缀，不能当作七个独立人群或胜率估计。

|F30、同一青竹与对手|退出刻（无研究 1023）|具名弹道记录／具名命中|
|---|---:|---:|
|归路|994|42／7|
|定足|994|24／6|
|葫藏|994|28／7|
|钉施术窗口|1545|26／6|
|盾面反击|1023|4／1|
|镜守，原盲按序列|1023|0／0|
|镜守，同序列仅加第 539 刻防御|1322|4／1|

这七场最终**均败**。有命中不保证活得更久；不同动作也可能产生相同结局。镜守盲按即便付费实装也无半点贡献；单加一次适时防御，545 刻实际拦下本会扣除的 65.9509 生命（当时生命 162.0491，护盾 0），所以不是“救主”。对手阵容、公平预算、留验及操作手法的更广比较另见 `../matrix/`、`../combat/`。真实用户是否更喜欢这一手、擂台是否支持塔内逐帧手法都不由该样本推断。
