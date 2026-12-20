# 败后的一次试手

## 这次正式改变什么

战后见证现在留存**结算之后**的本体修为、兵装指纹和器物账版本。旧格式、旧同步诊断、原塔物理规则、胜负和发奖接口不变。新诊断及短练习从原战后模块按需加载，已通过真实 Store、真实 120 Hz 引擎和已接受的票据验证；正式界面怎样唤起与呈现留给 C。见 [总验收](ACCEPTANCE.md) 区分正式页面与消费样台。不是把“开过指导”写成“已经学会”。

V24 以“整场是否翻盘”为主，130 次真败中 63 次建议托管、2 次格挡、3 次换装、62 次没有证据。本轮保留原组和 20 个未冒充败局的胜利开局，加 18 次未参与调参的真败（6 种子 × 3 层）。手动玩家现在可以只练一件亲手办得到的事。辅助路线仍由玩家明确选择，不是把手动输入悄悄删掉再报“手法进步”。

### 第五层：留住这一招是什么差别？

17 号原始新档真打前四层、穿流萤，敌手最大气血 731。原录像 710 拍倒下，敌余 247.9574。原样再战不作胜利承诺。在同敌同装、保留原输入的兄弟分支里：

|唯一改变：手动释放已满神通的拍子|截招|正式完整再战|
|---|---:|---|
|348，刚满就放|0|711 拍败，敌余 110.7478|
|512、521 或 530，在原录像第二个扇形预警中放|各 1|三次均 858 拍胜，自身余 30.2144|
|546，落点之后一拍|0|710 拍败，敌余 108.1806|

短练截取原局 413–641 拍，而非重建一个更弱的敌人。521 拍成功输入后，片段末 1 次受击、86.4533 血；不操作或 546 拍才按都是 2 次受击、38.7933 血。后者仍真的放出了神通，而且该片段敌血比早放更低；不能拿一个漂亮的伤害数掩盖它没截住、整场仍败。这是同一个实验角色的三组对照，不是玩家胜率。固定 4 个已存在的真实败档 × 2 类动作 × 26 个输入时点，208 次正式重战中有 79 次近胜落败（敌剩余不高于 20% 上限）；不与 148 个病例相加。

## 全组按层复算

“新”栏按原录像的操作偏好，手动不主动推托管；已有托管的角色保留其选择。有证据的“改善”可以是一次少挨打、晚倒下或实质降低同敌剩余生命，**不是**“一定能赢”。原组与新增分开：

|层|旧 130 场主建议|相同 130 场新主建议|另加冻结种子|
|---|---|---|---|
|5|托管 33、化解 2|留招 16、侧移 17、化解 2|侧移 6|
|10|托管 30|侧移 20、化解 10|未另加|
|20|无 27、换装 3|侧移 12、化解 3、换装 3、无 12|侧移 6|
|60|无 35|侧移 13、化解 3、留招 1、换装 3、无 15|无 6|

共 148 场真败，其中原操作模式手动 109、辅助 39；58 场结束时妖王仍有至少 80% 气血。建议共 115：侧移 74、化解 18、留招 17、真正当世自持原件换装 6。115 次中间拍都重新出票、正式发起、实际打完整场并由 Store 接受；11 场实胜、104 场只获改善；33 场不承诺。本轮 28 个旧留验中 1 次实胜、20 次改善、7 次无；全新冻结 18 场为 12 次改善、6 次无。主动询问托管的独立配对中，旧 63 个辅助主建议 **63/63** 仍实胜，全 148 场里 71 次证明辅助可以获胜。明确托管是改变**整套操作策略**（返回被替代的原录输入数量），不是“一次按键”的因果实验。

八件以内合法库存原件按真实物理 ID 和槽位比较；单次强化用 B 原有物权及报价函数，不虚报可负担。148 例含 113 个可付强化对照和 35 个材料不足记录。独立 30 层付费边界：原局 3077 拍阵亡，原物竹剑获正式报价，玩家另行确认付 12 石，再战 3138 拍胜、余血 100.6826。先测费再开打；不要把首胜进账混入强化价。付费不翻盘不作主推。

## 接口与退出

```ts
import {loadTowerCoach25} from './src/engine/journeyGuidance/recovery';
import {witnessTowerDefeat} from './src/engine/firstJourney/diagnosis';
import {useGameStore} from './src/store/useGameStore';

// 宿主在结算回调里做一次：不要在两处重复 settleInk。
const get = useGameStore.getState;
const accepted = get().settleInk(setup, result);
const saveEpoch = get().saveEpoch;
const witness = witnessTowerDefeat(get(), saveEpoch, setup, result, accepted);
const episode = {setup, result, witness, saveEpoch};

// 明确点开败后查看，再加载。若真实占场/当前所选敌人变化，host 回调必须反映。
const coach = await loadTowerCoach25(get, () => ({canStartBattle: !busy(), floor: selectedFloor()}));
const ctl = new AbortController();
const review = await coach.inspect(episode, {preference: 'manual', signal: ctl.signal});
if (review.ok) {
  // primary 至多一条。'win' / 'terminal-improvement' / 'segment-improvement' / null 不可并作胜利。
  // rows 给原件、替换对象、成本、手势、三个独立时点、末段与终局数字；blocked 给具体不可行原因。
  const exercise = review.practice;
  if (exercise) {
    exercise.view();              // 原录受击之前的位置、身体、预警与气血的脱离副本
    exercise.step(1);             // 按真实时间或调测步进，不碰 Store
    // 只有用户实际敲键或触控才能进 input；不应自动注入 review.primary 的手势。
    exercise.input({type:'guard'});
    exercise.replay();            // 清掉练习输入，恢复同一拍和原录像的后续输入
    exercise.close();             // 不产生 InkSetup、InkResult、正式票据或奖励凭据
  }
}
ctl.abort(); coach.close();       // 页面销毁/换敌，未完成的检查可取消
```

所有练习都不消费药、钱或装备，也不推进任务、练度、器历或教学凭据。窗口仍加载、实战在途、存档异常、所选入场药会消费、战后装备改过、存档/世代/对手变化等场景拒绝或失效。旧的 V24 见证没有新印记时，只有当前负载与原录像相符才可打开新练习；不能证明则回旧接口，不改旧档。制作新的取证应在同一真实结算回调里捕获。复查不能证明往昔浏览器界面出现过，样台不是正式 C 页面。只有标记结束的短片段，不可送正式领奖；正式试用仍需重新报价并重新签发开战票。会话可被更新请求取代，不允许读一个过期胜算继续收费。

每个手动候选都用**看得见的预警**和该录像真正被击中的落点。侧移是一点场地、化解是一次防格、留招是保留满蓄力后手动发出。平台完整重放原输入，只加入这一项；每案在提早 9 拍、中央、推迟 9 拍分别独立验证，早档也至少看见预警 150 ms。只证明这三个取样点，不声称中间每一帧或每位真人都可完成。105 次真正领到手动练习的录像，刻意等到落点之后再按，无法去掉已吃的一击。对原录混合或全辅助，不凭伪造的手操怪玩家。模式按真实引擎每拍观察，默认意图取结尾的实际操作模式：勾选辅助起手、中途手动接管的真败会标作混合，不偷换为全场辅助。默认只在明确败后检视运行，不能放入 render、tick、轮询。

## 预算、性能和精修

- 每份报告限一场。原录最多 4096 个输入；控制、三个手势的三组时点、最多八件现物、一次强化等全部共享上限 316800 个引擎拍，不做逐帧搜索最优策略。每 120 拍检查取消，约 4 ms 活动或累计 720 拍后把执行权还给宿主；不是期限保证。前后录像不同的费用、对手和主动输入不会“归一化”成虚假改善。
- 同机 12 份合成败档（5/10/20/60 层 × 17/42/73）使用正式默认计时器，观测 222 个切片，P95 20.96 ms、最慢 79.84 ms；整项最慢 437.12 ms。另一次与全仓仿真并行的全组测量，替代让步队列下出现 244.39 ms 的壁钟长片段。不是手机硬件计时，也不是屏幕一定不丢帧的承诺；可在独立 Worker 使用冻结状态，并于结果回主线程时重验世代与负载。
- 独立真正跑满 14400 拍的百层防守超时：自身还有 858.3997 血，不是被击杀。130013 个比较/前缀拍，306 条最长单回放事件，完整检查 2099.55 ms，只有一次片段改善，不承诺翻盘。首个让步取消 20.07 ms；360 拍预算确实返回预算不足。可观测让步点的进程堆最大增量约 15.6 MB，关闭并 GC 后与检查前相差 361464 B；依赖宿主/GC 和并行作业，非引擎分配量或普遍上界。
- 首轮出现 60 层换装多打约千分之一血、反而多吃一击，也被列为主建议。终版完整或片段改善禁止更早阵亡，更高敌血不算改善；仅按降敌血推改善需达到敌总血的 1%（至少 1）且接触数不增，延命至少 60 拍；少挨一击另列。费用只在可负担且实证转胜时主推。展示逐项代价，不兑换成“战力百分比”。
- 精修还补了换装早于首次检视的拒绝、取消后短练句柄不复活、同名原件替换检查、手动意图与整套托管策略分开、低价值换装不压过稳健手势。所有重要数值来自真实对照而非章表；不能把模拟结论当人群胜率或学习效果。真实双端记录见总交付。

## 复跑与反证

Node 24 原锁。新目录须在仓外且不存在；在基点重建完成后执行：

```sh
# $BASE_TREE 是已安装原锁依赖的精确组合基点，$OUT 是新建的仓外总目录。
(cd "$BASE_TREE" && node docs/development/V8-24A/battle-audit.mjs --recovery-only --out "$OUT/originals")
npm run test -- src/engine/firstJourney/battleCoach25.test.ts
node docs/development/V8-25A/battle-audit.mjs --originals "$OUT/originals" --out "$OUT/review"
node --expose-gc docs/development/V8-25A/battle-audit.mjs --originals "$OUT/originals" --edges-only --out "$OUT/edges"
node docs/development/V8-25A/battle-audit.mjs --originals "$OUT/originals" --assist-paired --out "$OUT/assisted"
node docs/development/V8-25A/battle-audit.mjs --originals "$OUT/originals" --timing-sweep --out "$OUT/timing"
node docs/development/V8-25A/battle-audit.mjs --originals "$OUT/originals" --default-latency --out "$OUT/latency"
node docs/development/V8-25A/battle-verify.mjs --raw "$OUT/review" --edges "$OUT/edges"
node docs/development/V8-25A/battle-controls.mjs --paired "$OUT/assisted" --sweep "$OUT/timing"
node docs/development/V8-25A/battle-verify.mjs            # 默认只读仓内固定观测
node docs/development/V8-25A/battle-verify.mjs --negative # 故改提前拍，必须非零：battle25.tolerance.early.won
```

仓内的 `battle-observations.json` 及 `battle-controls.json` 均为精简、可复算读数，不含图片或 V21 整档。包内完整 `originals/loss-层-种子.json` 形态保留真实开局、败档、见证与输入；`cases.json` 保留所有候选、旧与新、中心拍原敌实战以及过早/过晚/未干预片段；`edges.json`、`timing-sweep.json` 和 `default-latency.json` 保存未四舍五入的原始实验与时间。实跑与固定观测对比排除机器时间和堆读数。负例故意只改早拍胜负，不能让中心实胜掩过错误。
