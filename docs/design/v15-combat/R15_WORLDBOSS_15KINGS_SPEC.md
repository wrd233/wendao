# 镇世五王双态与十五关主：答对了什么，何时才算击败

[机读表](r15-worldboss-15kings.json)给战斗端四张联表：`worldModes`（5 王 × 2 模式）、`mechanicWindows`（4 种机制 × 2 套交互窗）、`chaosPairs`（6 个不重复双相）、`kings`（12 正席 + 3 客座）。**目的不是全员多领一档伤害，而是让同一场出现两条真能比较的走法。** 红圈是待实现的抢拍机会，不是新资源或计时伤害；打空、错相、已耗票不能靠字幕补成成功。

## 局部答题、存活和真杀分开记

- 日常 `daily_raid`：75 秒、9000 刻；碎管门槛是累积的 `barBaseHp × 1.13^i`，上限 30 管。活到时限可以 **0 管获胜**。早破壳、打断或高管数可各自记为成绩，但没有附加日奖。
- 真身 `true_kill`：120 秒、14400 刻；本体血量进入 65%/30% 切入二、三相，原相窗不能跨代应答。仅主角活且王 HP=0 算真杀。终局顺序先判主角死，再判王死，最后判时限；超时存活与双亡都不是击杀。日期、落点和 UI 不能替代 `finalizeWorldBossOutcome`。
- 世界王画面为 `1680×1050`、50 像素/世界单位、中心 (840,525)；**不能借用**主塔 `800×480`、40×镜头缩放的投影做碰撞。动作判定用世界距离、朝向、真实形状与视线；触控钉 48 CSS px，键盘 T，与走位互不抢焦。静音和减动效以字形、方向和分格倒数代替声色。

## 八个窗：抢同一个本来就会发生的结果

以下是提案的**相对战斗刻**，并非强迫 AI 留到某刻才出手。t0 是权威威胁候选被清楚预告之刻，之前 120 刻开场不占前摇。预告 [0,o)，接触 [o,c)，末刻 c 已过。普通攻击、原生拾取、走位和真杀均不因没参加加分窗而变弱。Auto 在合理配置下使用现有动作和同窗，及时优于手动也应保留。

|局部里程碑|日常：应答区间；示例净抢刻|真身：应答区间；示例净抢刻|必须看见的后件|
|---|---|---|---|
|赤炉：挑壳边一只残血冥炉妖，杀后等火到盾|[72,192)；86|[84,180)；83|本根的煞火实到、盾正→0 且破壳计数 +1；不是击杀妖便自动破壳|
|骨皇：第五枚魂火，近侧收金骨再收珠|[64,208)；54|[72,180)；55|该枚真实收取对应第 5 魂；魂数 4→0、齐射计数 +1。王伤另验|
|朱雀：先斩最近真柱，余一柱时留拍收尾|[72,192)；86|[84,180)；76|同一读条三柱全灭、读条归零、中断计数 +1；只拆一柱不能领全答|
|鲲：留一次可见原生弹的贴线擦弹|[60,168)；65|[72,156)；68|活弹被本次合法冲刺实际消除、14 点跨满核、核爆计数 +1；不是主塔反射弹命中核|

每窗 JSON 给出机会生成条件、Auto 常规路线、手动动作代价、可能失败的反例及同态夹具。比较式 `Δ=A−(m+F)`：A 是相同布置下 Auto 到同一里程碑的参考刻，m 是合法接触刻，F 是夹具固定的飞行/磁吸余程。**不奖励提前按键**。例如骨皇日常最后一刻 m=207，F=10、A=176，反比稳走慢 41 刻；若第五魂被另一枚珠先占，比较作废。时差是可证伪的配对靶，不是全场胜率，也不能按成功次数外推多发经验。

**混沌不另造第五机制。** 阵列执行 `(seed >>> 0)%6`：炉+骨、火+核、炉+火、骨+核、炉+核、骨+火；种子来自调用方，不以 UI 日期换题。同一幕可有两种原生威胁，只显示一个完整可读的主钉；取先到硬截止的合格威胁、再按稳定的施术 UID 破同刻并列。不篡改另一种的正常生产节奏；同一根最多一次额外行动，不能在双相上重复挂返核。强迫必须同时打两道的局面无效。

## 关主：正席考一件事，客座不加首杀

`kings` 以 `(floor,bossId)` 对齐 [C4](c4-48-exams-and-fixes.json)，以 `(questionId,windowId)` 对齐 [C3](c3-interactive-windows.json)，沿用真实 `TOWER_BOSS_SPECS` 身份。每一行含首次绝对区间、循环/截止、几何或部件参数、Auto 的来源判据、手操样例/上下界、精通与战败 key，绝不只凭王名套一条断招。例：
- F100 两道虎印独立锁向、独立判交；每印最多一次有效命中，正常脱线不扣抢拍券。第二锁点半径 1.0wu 加主角 .28wu，安全净撤取 1.5wu；自己离线并不能替被点的后排离线。
- F150、F350、F595：第 148 刻闭交互，只能得知活灯是否被切断；第 300 刻才核实本轮未兑现。F200、F395、F500 真的关掉次要柱不自动把主王判死。
- F50/F400 等返核关须有同源实弹、仍活部位和有限返程；穿过安全缺口是过线，不是 `exam.return.contact`。F195/395/595 的客座复用本关旧结算，零新首杀/塔层/物权。

## 接战斗与战报的门槛

只接受真正的 `NativeEvent`，费用/活体/窗口/实际命中核验后，同一 `rootEventID` 与队级族券原子核销。炉/骨/柱/核分别借用 [C1](c1-guardians-105-nodes.json) 已有 breach/conversion/interrupt/intercept，全球上限 3/3/2/3，族硬锁 360/480/720/240 刻，跨人跨波不重置、不吃普通减 CD；**封顶的是可选抢拍，不是已有破壳、齐射、打断、核爆或普通伤害的次数**。不同根的正常物件后果按真实物理运行，已付接触的后续落空不退票。禁止本行二次发珠、补蓝、造根、加永久乘区；旧火柱掉六颗怒珠的边界须单独审计，不得把原生收珠写成新联动的回灌奖励。

|层|本轮看得见的实物|不能代替什么|
|---|---|---|
|冻结源 `75d20056…`|`src/data/playerLoopContract.ts:WORLD_BOSS_SPECS`、`worldBossArena.ts:createWorldBossArena/stepWorldBossArena/finalizeWorldBossOutcome`；塔侧已有 C3/C4 设计键|没有以上 V15 红圈成功消费者|
|Codex 2 `4a612569ba40081e0611ea85f02bc8b771068287`|`ticketLedger.ts:consumeTicket`、`observation.ts:observationWriter/observeImpact/finishAttempt`。命中行可读前后 HP，ticket 回执可看是否真扣。此版本调整的是世界王 counter 对已有 frenzy 的上限关系|不能凭 HP 下降、`type:'ticket'`、普通 `win` 推断哪根柱/哪枚珠/哪一核完成|
|待实装后件|`wb.shell.shattered / wb.souls.volley / wb.pillars.interrupted / wb.core.discharged` 记录在 §3.2 的 `Observation.type`，生产环境与对局上下文由实际引擎赋值|这四个类型当前不是四个已发布回调。无合法根时只记不可归因，不给假成功|

集成时先为真实射手/弹体/部位/施术代建立稳定来源，不用数组下标或画面顺序当身份。M4 的 `arenaPhase` 用 enraged 布尔项，不能单靠它区分真身 2→3 或同相重铸。原生命中要在目标尚活的权威时点捕获；不要在炉妖死亡后以尸体发根。世界王终局须取 `worldBossArena.progress` 已完成的结果，不得从普通 tower tick 的暂态倒推。每个后件携带来源、模式、attempt、cast、phase、target/part 与可复核的 before/after/unit，按原根产生只读派生记录。世界王战报与塔层 `diagnosisKey` 分流；未装备插件或缺任一身份时只可报“证据不足”。

## 实测与可复跑边界

基线实跑固定初态种子/战斗种子均为 7，真实 `createInitialState → makeWorldBossSetup → create/step → finalize`，Auto，零手操。使用高主角生命、低敌攻与高真身血量的受控长钟（参数见代码），**不模拟自然开锁/培养或结算钱包**。十局共 117,000 刻；五日常均在 9000 刻存活，依出场序碎 7/11/6/4/6 管；相同顺序五真杀在 14400 刻仍存活，均为超时。朱雀真身实断 5 次仍未斩杀；骨皇日常 57 次齐射不等于拆了 57 管。四个注入边界另列：0 管存活赢、真身 0 击破超时、同刻双亡输、王先归零且主角活获胜；后两项是直接设置 HP 的终态测试，不称自然击杀。完整输出在 JSON.evidence。正式判断还要在合拢版匹配同源预算实际打 Auto/Manual/晚一刻/空目标，盲测双端可见度。下方命令在仓库根 Node 24 运行，不安装依赖、不接触任何存档：

```sh
node --no-warnings --experimental-transform-types --input-type=module <<'JS'
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
registerHooks({resolve(id,ctx,next){try{return next(id,ctx)}catch(e){
  if(id.startsWith('.')&&ctx.parentURL)for(const ext of ['.ts','/index.ts']){
    const u=new URL(id+ext,ctx.parentURL);if(existsSync(fileURLToPath(u)))return next(u.href,ctx)
  }throw e
}}});
const mod=path=>import(pathToFileURL(process.cwd()+'/src/'+path+'.ts').href);
const {WORLD_BOSS_SPECS:specs}=await mod('data/playerLoopContract');
const {createInitialState}=await mod('engine/saveEngine');
const {makeWorldBossSetup}=await mod('engine/towerFusion');
const {createWorldBossArena:create,stepWorldBossArena:step,
  readWorldBossLiveHud:hud,finalizeWorldBossOutcome:end}=await mod('engine/towerInk/worldBossArena');
const make=(id,mode,seed=7)=>{
  const state=createInitialState(7);state.realmIndex=4;const setup=makeWorldBossSetup(state,id,mode);
  Object.assign(setup.player,{hp:1e6,attack:100});Object.assign(setup.enemy,{attack:1});
  Object.assign(setup,{barBaseHp:3000,trueKillHp:1e7,auto:true});return create(setup,seed)
};
const rows=[];
for(const {id} of specs)for(const mode of ['daily_raid','true_kill']){
  const a=make(id,mode);while(a.status==='running'&&a.tick<14401)step(a);
  assert.equal(a.tick,mode==='daily_raid'?9000:14400);assert.equal(a.status,mode==='daily_raid'?'win':'timeout');
  const out=end(a);assert.equal(out.victory,mode==='daily_raid');
  const before=JSON.stringify(out);step(a,{type:'dash'});assert.equal(before,JSON.stringify(end(a)));
  rows.push({bossId:id,mode,tick:a.tick,status:a.status,barsBroken:out.barsBroken,shieldBreaks:a.raid.shieldBreaks,
    volleys:a.raid.volleys,interrupts:a.raid.interrupts,starCoreBlasts:a.raid.starCoreBlasts,remainingHpRatio:+hud(a).bossHpRatio.toFixed(6)});
}
const boundary=[],which=specs[0].id;
for(const [mode,scenario] of [['daily_raid','idle_boundary'],['true_kill','idle_boundary'],
  ['true_kill','same_tick_death'],['true_kill','boss_dead']]){
  const a=make(which,mode);
  if(scenario==='idle_boundary'){a.tick=a.raid.limit-1;}
  else{a.raid.boss.hp=0;if(scenario==='same_tick_death'){a.player.hp=0;a.blueShield=0;a.player.shield=0}}
  step(a);boundary.push({mode,scenario,tick:a.tick,status:a.status,barsBroken:end(a).barsBroken})
}
const pairs=Array.from({length:6},(_,seed)=>make('chaos_sovereign','daily_raid',seed).raid.mechanics);
const evidence=JSON.parse(readFileSync('docs/design/v15-combat/r15-worldboss-15kings.json','utf8')).evidence;
assert.deepEqual(rows,evidence.fullRuns);assert.deepEqual(boundary,evidence.boundaryCases);
assert.deepEqual(pairs,evidence.chaosPairsObserved);assert.equal(new Set(pairs.map(x=>x.join(','))).size,6);
console.log('PASS frozen world-boss baseline: '+rows.length+' full trajectories / '+rows.reduce((a,x)=>a+x.tick,0)+' ticks; '+boundary.length+' injected boundaries; '+pairs.length+' chaos pairs')
JS
```
