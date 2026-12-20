# 论道不必领匣，追材不必再爬塔

本线改正式论道和旧式单挑构造器，不碰前端。普通首胜直接结入原本的钱、魄与固定物；原有特殊选择、其他玩法法定奖、老档已滚出的三项和排队权益不变。主动交换是待界面接入的正式动作，不是所有玩家新添的掉落。

## 接入

- 原正式入口 `startArenaEncounter(masterId,{receipts:true},pacts)` 与兼容 `createMasterDuel` 使用同一个真实 DuelEngine 和落盘裁决。面向旧报表的独立 `recordMasterVictory` 保留旧满额规则；**不是**新路的开战/发钱接口，正式单挑不再调用它。五轮擂的神赐及老匣法定领取均未动。
- `src/engine/hunt27/arenaRoutes.ts`：`readArenaRoutes27(s,material?)`、`readArenaMaterial27(s,id)` 只读对手、本场真实招式、首胜、契约、完整胜钱、可选扣款、库存和破境预算。只比较既有有界首胜或实打契约胜：不签约的重复胜没有换材资格。不读未来选项、不消耗随机数。库存已有两株（一本定向炉）即不再招徕。不规定必须把钱留给破境。
- `src/store/hunt27/arenaRoute.ts` 在论道/追猎场景按需加载。展示时留住原票；点击当下直接接受也可用 `startArenaMaterial27(id,material,{receipts:true})`。保留一株不是凭草价自由兑换：死亡、取消、换档、旧战继续补帧、不能落盘均不给。若玩家在战中已取得该材料或原来不会挤占的破境款现在会被挤占，则照常得完整胜钱，不再收旧报价。
- `readArenaRelicChance27(s,master,species,pacts)` 读取实际固定奖和正式加权池。概率仅指**已经打赢、具备本次权益以后**；固定奖的旧权兑换/重复折算未必生成新物；可能上候选且还要由人自选的结果概率为 `null`。不会预示这个存档将掷中谁。

```ts
const ticket = inspectArenaMaterial27('gu_yinpo')      // 无资源缺口则 null
if (ticket) {
  // 同屏给出 ticket.material / cost / gross / pacts / displacesBreakthrough，玩家同意后：
  const bout = confirmArenaMaterial27(ticket, {receipts:true})
  if (bout) {
    // 交给既有战台 bout.duel；离开时 bout.close()。战后先看已落盘回执：
    const result = bout.read()
    if (result.state === 'credited') consume(result.receipt.ledger, result.receipt.exchange)
    // 看到 victory 或新回合不是支付凭证。exchange 为 null 就没有扣款/交草。
  }
}
```

## 实测

在固定共同基点 `4bf127b3cf09f86664a554ac1fdfc987b624c88b` 同输入比较。受控容量/资源短缺病例与自然玩家分开，120Hz 步数不是人类反应或真实通关概率。

|对手 / 已有招式特征|头胜选得一株 / 扣石|完整头胜钱|受控实战步数|
|---|---:|---:|---:|
|顾银婆，腐毒地带 / 毒潮|蚀骨毒藤 / 90|2,400|238|
|唐落衣，游走地火 / 赤砂弹幕|赤血参 / 140|780|220|
|石无垒，金钟反伤 / 砸地|幽蝎草 / 108|1,200|499|
|宁寄真，阵眼 / 造傀 / 十字阵|碧玉凝露兰 / 440|23,000|898|

四个缺材受控档都停在第零层。主动选材与不选的同局伤血、步数、固定权益完全相同；只是用胜钱换了一株。旧构造器基点四次普通首胜各追排一匣，本候选四次均不追加；原档的同一已滚头匣及其排队仍可原样回读、亲手领取。明确契约有原规则的额外风险；不必为第一次领取签约。精确扣款为现有种子基础价与草基础价两者取高再乘二，不把配置价格说成实际可随时回售的渠道。

自然 26B 传统 17 号金丹截面（第 54 层、42,377 石、9 藤）。先在原有锻炉合法消耗 9 炉各 40 石与 1 藤，再选择擂台；不是改库存制造卡点。从 0 藤打顾 347 步得 1 藤并净收 2,310 石，再封禁神通 792 步得第 2 藤并净收 1,350 石。一直是第 54 层。花旧价 80 石和 2 藤定向打出真实丝剑原物 `r19`（`smith:directed:10`），草重新归零。顾的普通复战不发第二株或新抽取。这是该种子的主动选择，不是定向刷善本的成功率。

**同一开局换条路：**保持原托管、印记及其他产出，分叉只改变是否派驻第 5 层。两个分支各真实 tick 600 秒；与无派驻对照，300 秒多 1 藤、7 石，600 秒多 2 藤、14 石，均无额外手打。两臂的普通扫荡计数各增 2、皆未给毒藤（当时印记 54，距下一次概率草还差 3 次）；不能把每巡逻都写成扫荡保底。市场同一初盘无上述四种货，第 1 次免费换摊出现赤血参种，实购 203 石得种 1、成草增 0；还需 2700 单位生长工时，不能写成即买即得。旧柜可售参种与兰种，不售毒藤种与幽蝎草种；不等于整个世界无其他供应。没有用特定演算的秒数保证普通玩家速度。

## 复跑与样本

```sh
node docs/development/V8-27A/arena/audit.mjs
node docs/development/V8-27A/arena/audit.mjs --full /tmp/new-arena-evidence
node docs/development/V8-27A/arena/audit.mjs --check /tmp/new-arena-evidence
node docs/development/V8-27A/arena/audit.mjs --check /tmp/new-arena-evidence --negative # 必须以非零拒绝
node docs/development/V8-27A/arena/audit.mjs --baseline /absolute/base --full /tmp/new-arena-base
npm run test -- src/engine/hunt27/arena.test.ts src/engine/battleRewards/encounter23.test.ts src/engine/journeyGuidance/lessonSession.test.ts src/engine/v54GearAlchemy.test.ts
```

默认从小型冻结输入独立复算。压缩夹具由同机基点 V8-26B routes.mjs 从新档生成；加 `--regenerate` 可重新生成再验。已有基点输出可传 `--route17 /absolute/checkpoint-realm-4.json`。校验原件字节摘要，读原存档自己的保存时刻，不替时间差领取另一段离线。证据目录必须新建于仓外，含逐战旧账和新账、真实 V21 字节与 SHA-256、失败情况和自然改走锻炉的原件。`--check` 重新实打并复算每笔并逐文件验字节；`--negative` 给首行已付余额多加 1，由同一校验器拒绝字段 `arena.cases[0].after.stones`。本模块验证 41 项（原有 29 + 新 12，通过），共用整仓门禁见上级交付报告。一个 512 件封顶原档的真实固定奖会导致第 513 件：候选整单不扣/不获、不写头胜；511→512 实付、回读有效。替换存档、写满、篡改票、旧页停战和不操作真败均有负例。

原始材料为合成/自然测试档，无真实用户档。此处是实际引擎与 Store 的证据，不把无头测试写成浏览器试玩；整体双端界面审计另交。未显示材料选择的正式 UI 归另一线；没有接触主线、部署、抽签概率签名或跨设备服务。
