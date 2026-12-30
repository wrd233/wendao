# W3-A｜交付前的迁移与账本复核

**证据边界**：冻结版真实V21源码、现有测试，以及 W2-D 离线候选的纯函数检查；没有创建真实 V15 存档迁移服务。这里的版本13/15是研究夹具标记，不是新的生产 schema 号。旧存档按旧表完整验证后，新表、原数、映射、活跃权、历史峰值及证据键在明确授权的版本迁移中一起切换；不能直接把旧经验丢进新表、利用新校验器拒绝一份本来合法的旧档。V20转换、稀疏V21等的现有回归见 [HANDOFF](HANDOFF.md)；未知或缺少证据时采用其中三态处置，不以低余额、图鉴或胜数代替支付证明。

## 独立复跑

源表及当前有效阶直接 import 生产 `src/data/playerLoopContract`、`src/engine/daoMasteryEngine`，候选 import W2-D 的 `policy`。不读玩家存档，不额外装依赖，不修改生产文件。此前首次 esbuild stdin 未声明 TS loader 导致语法错误；下列已改为 `--loader=ts` 且遇错停止，命令真实完成后才记录结果。临时 bundle 仅在新建临时目录。

```sh
set -e
tmp=$(mktemp -d)
./node_modules/.bin/esbuild --loader=ts --bundle --platform=node --format=esm --log-level=error --outfile="$tmp/verify.mjs" <<'TS'
import assert from 'node:assert/strict';
import {translateXp,thresholds,account,migrateDiary} from './scripts/research/14g4/w2-d/policy';
import {DAO_MASTERY_EXP_THRESHOLDS as old} from './src/data/playerLoopContract';
import {daoExpToTier,daoNaturalTierCapForRealm,effectiveDaoTier} from './src/engine/daoMasteryEngine';

const tier=(xp:number)=>thresholds.filter(t=>xp>=t).length-1;
let inputs=0,pairs=0,last=-1,maxRounding=0;
for (const oldXp of [...Array(old.at(-1)!+1).keys(),old.at(-1)!+1,90250,Number.MAX_SAFE_INTEGER]) {
  const m=translateXp(oldXp), t=daoExpToTier(oldXp);
  assert.equal(m.oldXp,oldXp);
  assert.equal(tier(m.xp),t);
  assert.ok(m.xp>=last); last=m.xp;
  if(t<7){
    const oldFraction=(oldXp-old[t])/(old[t+1]-old[t]);
    const newFraction=(m.xp-thresholds[t])/(thresholds[t+1]-thresholds[t]);
    const drift=(oldFraction-newFraction)*(thresholds[t+1]-thresholds[t]);
    assert.ok(drift>=-1e-9&&drift<1+1e-9);
    maxRounding=Math.max(maxRounding,drift);
  }else assert.equal(m.extraArchived,oldXp-old[7]);
  inputs++;
  for(let realmIndex=0;realmIndex<12;realmIndex++) for(let examTier=0;examTier<8;examTier++){
    const before=effectiveDaoTier({
      realmIndex, daoTiers:{gear_soul:examTier},
      daoMastery:{exp:{gear_soul:oldXp},naturalTier:{gear_soul:t}}
    },'gear_soul');
    assert.equal(Math.max(examTier,Math.min(tier(m.xp),daoNaturalTierCapForRealm(realmIndex))),before);
    pairs++;
  }
}
const invalid=[NaN,Infinity,-1,1.5,Number.MAX_SAFE_INTEGER+1];
for(const x of invalid) assert.throws(()=>translateXp(x));
let repeat=0;
for(const xp of [0,119,120,4800,89999,90000,90250,Number.MAX_SAFE_INTEGER]){
  const v13={version:13,xp,evidenceTier:5,everTier:6,firstKeys:['cave_world:defense:chapter1']} as const;
  const before=JSON.stringify(v13),v15=migrateDiary(v13);
  assert.deepEqual(migrateDiary(JSON.parse(JSON.stringify(v15))),v15);
  assert.equal(JSON.stringify(v13),before);
  assert.equal(v15.oldXp,xp);
  assert.equal(v15.evidenceTier,5);assert.equal(v15.everTier,6);
  assert.deepEqual(v15.firstKeys,v13.firstKeys);repeat++;
}
const stage={dao:'gear_soul',kind:'stage',count:500,passive:false} as const;
const ctx=(day:number,realm=5)=>({day,realm,passive:false});
const prior=account(),control=account();
for(const l of [prior,control]) assert.ok(l.prepare(1,5,[stage]));
assert.equal(prior.grant('gear_soul','stage',1,12,ctx(1)),0);
assert.equal(prior.grant('gear_soul','stage',500,12,ctx(1,4)),0);
assert.equal(prior.grant('gear_soul','stage',500,12,ctx(1)),control.grant('gear_soul','stage',500,12,ctx(1)));
assert.equal(prior.grant('gear_soul','stage',500,12,ctx(1)),0);
assert.equal(prior.prepare(1,5,[stage]),false);
assert.equal(prior.prepare(2,5,[stage,stage]),false);
assert.equal(prior.prepare(0,5,[stage]),false);
for(const l of [prior,control]) assert.ok(l.prepare(2,5,[stage]));
const retry=prior.grant('gear_soul','stage',500,12,ctx(2));
assert.equal(retry,control.grant('gear_soul','stage',500,12,ctx(2)));
assert.equal(prior.grant('gear_soul','stage',500,12,ctx(1)),0);

const milestone={dao:'cave_world',kind:'defense',count:2,passive:false,evidenceIds:['chapter1','boss1']} as const;
const l=account(480,['cave_world:defense:chapter1']);
assert.equal(l.prepare(1,5,[{...milestone,evidenceIds:['boss1','boss1']}]),false);
assert.equal(l.prepare(1,5,[{...milestone,evidenceIds:['boss1','bad-id']}]),false);
assert.ok(l.prepare(1,5,[milestone]));
const newOnly=l.grant('cave_world','defense',2,450,ctx(1));
assert.equal(newOnly,620);assert.equal(l.grant('cave_world','defense',2,450,ctx(1)),0);
assert.ok(l.prepare(2,5,[milestone]));
assert.equal(l.grant('cave_world','defense',2,450,ctx(2)),0);
const reborn=account(480,JSON.parse(JSON.stringify(l.confirmedEvidence())));
assert.ok(reborn.prepare(1,5,[milestone]));
assert.equal(reborn.grant('cave_world','defense',2,450,ctx(1)),0);
console.log(JSON.stringify({
 oldXpInputs:inputs,effectiveStatePairs:pairs,maxRoundingNewXp:maxRounding,
 invalidXpRejected:invalid.length,migratedDiaryReentry:repeat,
 upperExamples:[translateXp(90001),translateXp(90250),translateXp(Number.MAX_SAFE_INTEGER)],
 atomicBatchProbe:{validDay2GainAfterRejectedDuplicateAndDay1Replay:retry,wrongRealmCountOldDayReplayYield:0,day2MatchesControl:true},
 limitedClaimProbe:{migratedChapterReward:0,newBossReward:newOnly,duplicateSubmission:0,nextDayRepeat:0,restoredNextLifeRepeat:0}
},null,2));
TS
node "$tmp/verify.mjs"
sha256sum scripts/research/14g4/w2-d/policy.ts docs/design/14g4/w2-d/{proposal,bridges}.json
```

**终审实际退出码0（Node v24.24.0 / esbuild 0.25.12）**。W2-D 作者冻结后再执行上述完整命令，原数与初次复核一致：

|独立断言|实际读数|
|---|---|
|旧 XP 所有整数 0..90,000，再加 90,001、90,250、安全整数最大|90,004 条；未降档；映射单调；最大整数取整余差 0.9655172413795543 新XP|
|每条分别代入 r0..r11 与原证阶 0..7，用生产有效阶作对照|8,640,384 对全部相等；原有权利不因刻度变小而降|
|非数、无穷、负数、小数、越安全整数|5/5 拒绝|
|研究日记的原始输入、副本迁移、再序列化重入|8/8 原数、证阶、历世峰、既有首证键不变；新副本重入与首迁字段相等|
|最高阶示例|90,001→40,000/留档1；90,250→40,000/留档250；9,007,199,254,740,991→40,000/留档9,007,199,254,650,991|
|同日重复批、错数量/境界、旧日重放；随后有效次日对照|错误请求增量0；有效次日皆1,740XP（最终乙36XP/分、按日活动上限1,260），未耗掉正常资格|
|保留旧已付章，另取一新的王证|旧章0、新王620；当次重复、次日重放、仅恢复已知证据集模拟换世再交均0|

冻结 SHA-256：

|源或结果|SHA-256|
|---|---|
|W2-D policy.ts|89cad369d1393aec32988f98e6f4155912f832f03adf3b0783597ee1ef532d10|
|W2-D rebalance.ts|eed7aba972400b113ca7222af6a90f062d28d7fcd1856fec55c9da8fadef36c3|
|W2-D proposal.json（研究总表，1077项内置断言）|04ae699e387f73bbf506e0624d0c8bb2664ee7255504d443306d533ae186f22b|
|W2-D bridges.json|1ad44b90f1220d25dd7feed45a3d1ed6e7146f70bdc8b2e3c48272c04bd1be57|
|W2-D days.csv|c495e197d8ceb167a88ac97c43fe7388df37cc7fdfa4f9d62a577fb4fcd1a798|
|W2-B stone-pool.json|b818216e17c963059e96292197b9e83ebdc17fdd955e77332a2d8ba1064802eb|

上述 8,640,384 是相同纯规则在 12个境界和8种证阶的数学投影数量，不是额外新增的百万 Vitest 用例或真实成长模拟；W2-D 的 1077 为其自身脚本的断言数，独立复核另跑上面的入口，不合称全仓测试数。

## 必须留给正式实现的验收

- 研究候选的 `prepare` 按单个有效日从上游接收已认证的完整事实批，不是可直接暴露的生产奖励接口；当日分配和领取的权利在正式接入必须同事务；最后一项在读档中断前还未入主账，不可因为换日而消失。重启、切时区、日末两次写入、重复原始事件挪到另一天、手工改结果对象均需独立保护；迁移三态未知键不能愚蠢地当成空见证集。
- 研究 `migrateDiary` 只接收合法类型的模型记录，拒绝非法旧 XP 及不合格原始阶位；未证明对于伪造的“已迁”版本、来源冲突及真实稀疏V21有效。不能用这个函数代替真实来源验证和原子持久化。
- 同档迁移全时钟停止，零补偿货币，保旧已领、旧原始XP和旧掌权权益；有效证阶不得低于既有值，历世峰值按原记录守恒，当世原有境界帽不撤，超满阶的剩余额仅留档。新阈值映射的整数余差不足1新XP，原比例可复算，不以第二个余额再次奖励。
- 新的有穷实证按同谱系＋玩法＋不变事实 ID 去重，不将其曾领历史简单清空或重算；确为过去已消耗的一份权益不能从现在空背包反推未付款。对不明历史的待领一袋暂缓核实，合法新增仍可玩并结算。跨世只修账，不没收已合法获得的实物。
- B18 的经济守恒与存量保护参看 [原始分布](../w2-b/stone-pool.json) 与 [HANDOFF](HANDOFF.md) 第二类第5项。两处数字一律是合成档内真实生产函数产出，非真实玩家行为、真实操作秒数或已批准限价。
