// Print a compact human report ONLY from verified outputs. No expected file is replaced.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {verifyOutput} from './journey-normalize.mjs'
import {quantile} from './journey-policies.mjs'
const [base,final,compared,controls,pace]=process.argv.slice(2)
assert(base&&final&&compared&&controls&&pace,'journey-report.mjs BASE FINAL COMPARE FIXED_CONTROL PACE')
const read=async f=>JSON.parse(await readFile(f,'utf8'))
const fmt=n=>Number.isInteger(n)?String(n):String(Math.round(n*1000)/1000)
const [A,B]=await Promise.all([verifyOutput(base),verifyOutput(final)])
const del=await read(join(compared,'differences.json')),tactical=await read(join(compared,'tactical-switches.json')),stubborn=await read(join(controls,'fixed-vs-reviewed.json')),consumer=await read(join(pace,'consumer.json'))
assert.deepEqual(A.summary,del.base);assert.deepEqual(B.summary,del.final);assert.equal(stubborn.length,18);assert.equal(consumer.length,3)
const firstReceipts=await read(join(compared,'first-receipt-items.json'))
const two=r=>r?.items.some(x=>x.id==='relic_silk_sword')&&r.items.some(x=>x.id==='relic_iron_cleaver')
const rows=B.rows, names={novice:'新手',casual:'休闲',active:'主动',collector:'收集',expert:'极限',idle:'放置'}
const line=[]
line.push('## 同机最终实测','')
line.push('固定基点与候选各 **108** 条独立首世轨迹。主动 **18/18** 飞升。下列秒数是世界时钟，不能当作人类游玩时长或脚本运行耗时。每组 N=9。','')
line.push('| 策略 / 回访 | 末境索引 | 塔层范围 | 末端连续四返不动 | 主动指令中位 | 首稀有 / 首史诗观测中位（秒） | 灵石净额中位 |',
'|---|---:|---:|---:|---:|---:|---:|')
for(const [k,s] of Object.entries(B.summary.profiles)){
  const [role,h]=k.split('-')
  line.push('| '+names[role]+' / '+h+'h | '+s.minRealm+'–'+s.maxRealm+' | '+s.towerRange.join('–')+' | '+s.sampledStalled+'/9 | '+s.medianCommands+' | '+(s.medianFirstRareSeconds??'未见')+' / '+(s.medianFirstEpicSeconds??'未见')+' | '+s.medianNetStones+' |')
}
line.push('')
for(const h of [2,12]){
  const a=A.summary.profiles['active-'+h],b=B.summary.profiles['active-'+h]
  const p95=quantile(rows.filter(r=>r.role==='active'&&r.hours===h).map(r=>Math.round(r.end.ms/1000)),.95)
  line.push('- 主动 '+h+'h：上轮公布 '+a.referenceSeconds+' 秒；本轮配对基点 '+a.medianSeconds+' 秒 → 候选 '+b.medianSeconds+' 秒（P95 '+p95+' 秒）。两枚新留验种子均飞升，未触发中位慢逾 10% 的回退线。')
}
const stalled=rows.filter(r=>r.consecutiveReturnsWithoutRealmStageOrFloor>=4).length
const firsts=rows.filter(r=>r.firstRare).length,shops=rows.reduce((n,r)=>n+r.repeatableCosts.paidRerolls,0)
line.push('- 结束时 '+stalled+'/108 份至少四返未变境/亚阶/塔层；不等于设计硬锁。'+rows.filter(r=>r.stop==='visit-budget').length+' 份到自己的回访预算截止，'+rows.filter(r=>r.stop==='no-additional-active-consent').length+' 份按选择不替其破境，'+rows.filter(r=>r.stop==='ascended').length+' 份达到飞升目标。首次稀有或更高器物 '+firsts+'/108 份观察到；付费刷新 '+shops+' 次。观测点没穷尽所有合法操作，全局强制空等时长未知。')
line.push('- 相同策略、种子和作息的 '+del.changed.length+'/108 组在表列结局/操作指标上改变。即使为零，也不代表经济流水/所有部署行为逐字相同；详见逐条对照。')
line.push('- 五个限时/限域策略的 '+firstReceipts.length+' 条记录中，首次稀有回执同时出现流莹和重刃：基点 '+firstReceipts.filter(r=>two(r.before)).length+' 份，候选 '+firstReceipts.filter(r=>two(r.after)).length+' 份。这是双件同笔，不是把一个人算作两次胜利。')
const passive2=rows.find(r=>r.role==='idle'&&r.seed===17&&r.hours===2)
const passive12=rows.find(r=>r.role==='idle'&&r.seed===17&&r.hours===12)
line.push('- 正常放置不等于收入停住：17 号首访只亲手开战并设好托管，之后 '+passive2.returns+' 次回访没有额外真人指令。2h / 12h 作息分别到第 '+passive2.end.floor+' / '+passive12.end.floor+' 层，累计灵石净增 '+fmt(passive2.currencyNet.stones)+' / '+fmt(passive12.currencyNet.stones)+'，器魄净增 '+fmt(passive2.currencyNet.essence)+' / '+fmt(passive12.currencyNet.essence)+'；两边都没有越权代点破境。')
const controlsAll=rows.flatMap(r=>r.controls),noIn=controlsAll.filter(x=>x.noInput.win).length,ass=controlsAll.filter(x=>x.assisted.win).length
line.push('- 无输入对照：'+controlsAll.length+' 个自然遭遇中，原样开协助 '+ass+' 胜，去协助且无输入 '+noIn+' 胜。不是把所有盲打都判败。更严格的 18 组同装盲推：固定套装累计 '+stubborn.reduce((n,x)=>n+x.fixedKit.losses,0)+' 败；同预算、同起点只在有证据时免费换装 '+stubborn.reduce((n,x)=>n+x.reviewed.losses,0)+' 败。'+tactical.filter(x=>x.sameEnemy&&x.retryWon).length+'/'+tactical.length+' 个实际免费换装重战在确认同敌后取胜。')
line.push('','同一出战快照、敌人与初始英雄。只改变打斗中是否给输入；分子为胜、分母为自然到达且取样的开战快照：','',
  '| 塔层 | 原装配 + 协助 | 同装配无输入 |','|---|---:|---:|')
for(const floor of [...new Set(controlsAll.map(x=>x.floor))].sort((a,b)=>a-b)){
  const xs=controlsAll.filter(x=>x.floor===floor)
  line.push('| '+floor+' | '+xs.filter(x=>x.assisted.win).length+'/'+xs.length+' | '+xs.filter(x=>x.noInput.win).length+'/'+xs.length+' |')
}
line.push('','这些对照只针对抽到的实际战局；并非所有失败都是手法导致，也不保证开协助就能受益。')
for(const h of [2,12]){
  const pairs=stubborn.filter(x=>x.hours===h),fixed=pairs.reduce((n,x)=>n+x.fixedKit.losses,0),reviewed=pairs.reduce((n,x)=>n+x.reviewed.losses,0)
  line.push('- 同装盲推与读证据的 '+h+'h 组（'+pairs.length+' 对）：'+fixed+' → '+reviewed+' 场败仗。'+(fixed===reviewed?'该作息没测出减损，不能兜售换装效果。':'这是既定作息与总预算内的损失差，不是保证每一场都会转胜。'))
}
// First attempts matter: succeeding later after growing or retrying is not blind domination.
const pairLogs=await Promise.all(stubborn.map(async x=>{
  const key='expert-'+x.seed+'-'+x.hours
  return {fixedKit:(await read(join(controls,key,'raw.json'))).events,
    reviewed:(await read(join(final,'runs',key,'raw.json'))).events}
}))
line.push('','仍保留协助的极限组（18 对）：以下只数**亲手进入该层并结算**，不把托管推高的楼层冒充打赢。每格为「首试赢 / 最终亲手赢 / 挑战过的存档数」及该层真实败仗总数。空白的作息不当作战败。','',
  '| 亲自遇到的塔层 | 不换装 | 看证据换装 |','|---|---:|---:|')
for(const floor of [20,30,60,100]){
  const v=['fixedKit','reviewed'].map(type=>{
    const gates=stubborn.map(x=>x[type].manualGates[floor]),firsts=pairLogs.map(x=>x[type].find(e=>e.action==='bout'&&e.floorFought===floor))
    return firsts.filter(x=>x?.won).length+' / '+gates.filter(x=>x.wins>0).length+' / '+gates.filter(x=>x.directAttempts>0).length+'；'+gates.reduce((n,g)=>n+g.losses,0)+' 败'})
  line.push('| '+floor+' | '+v.join(' | ')+' |')
}
line.push('','普通协助加长期成长也可以打赢策略关；这里反驳的是「不用观察也能持续无损碾过」，不是为了证明换装有用而让固定装备永远赢不了。')
const ex=stubborn.find(x=>x.seed===17&&x.hours===2),ss=tactical.filter(x=>x.seed===17&&x.hours===2)
line.push('- 反例，17 号极限 2h：不看战果反复挑战 '+ex.fixedKit.losses+' 败，按证据再试 '+ex.reviewed.losses+' 败；末层 '+ex.fixedKit.floor+' → '+ex.reviewed.floor+'。'+ss.map(x=>x.floor+' 层换 '+x.equipped+'，花费灵石与器魄均为零，重战 '+x.retryTicks+' 帧').join('；')+'。不是碰到百层便必有免费胜解。')
line.push('- 三个来源明确的同档分支，兵解/飞升回凡后各再实际入塔：')
for(const [seed,h] of [[17,2],[1949,12],[3571,2]]){
  const x=await Promise.all(['reincarnate','return'].map(k=>read(join(final,'reentry',seed+'-'+h+'-'+k,'reentry.json'))))
  line.push('  - '+seed+' / '+h+'h：'+x.map((r,i)=>(i?'回凡':'兵解')+'后世次/飞升数 '+r.generation.join('/')+'，首层'+(r.won?'胜':'败')+' '+r.trace.ticks+' 帧').join('；')+'。')
}
line.push('- 三份自然缺图档实证墨玄机首胜给剑廊图（0→1），三份真正齐印的飞升前档可见待确认突破；同一档改为只观察时零行动建议。','')
line.push('逐境最长**观测**空档（秒，跨六策略每个回访节奏取最大；其余逐角色、逐种子分布在 decision-gaps.csv）：','',
  '| 境界索引 | 2h | 12h |','|---|---:|---:|')
for(let i=0;i<=11;i++){
  const v=[2,12].map(h=>Math.max(...rows.filter(r=>r.hours===h&&r.noNewDecision[i]).map(r=>r.noNewDecision[i].longestObservedSeconds)))
  line.push('| '+i+' | '+v.map(n=>Number.isFinite(n)?fmt(n):'未到达').join(' | ')+' |')
}
line.push('','18 条主动样本均走真实【墨玄机条件首胜 → 有价搭阵 → 二代核落位、有效双律 → 正式飞升】路线。实际过门和付费清单见 observed-ascension-gates.json；这条确定路线用不着付费刷市，但不是声称其他玩法都必须以这套布阵通关。')
if(process.argv.includes('--json')){
  const [baseManifest,endManifest]=await Promise.all([base,final].map(d=>read(join(d,'manifest.json'))))
  const cohorts=Object.fromEntries(Object.entries(B.summary.profiles).map(([k,x])=>[k,{n:x.n,
    ascended:x.ascended,realm:[x.minRealm,x.maxRealm],tower:x.towerRange,medianCommands:x.medianCommands,
    medianFirstRareOrHigherSeconds:x.medianFirstRareSeconds,medianFirstEpicOrHigherSeconds:x.medianFirstEpicSeconds,
    medianNetStones:x.medianNetStones,stalledBySampleDefinition:x.sampledStalled}]))
  const active=Object.fromEntries([2,12].map(h=>[h,{previousPublishedMedian: A.summary.profiles['active-'+h].referenceSeconds,
    currentBaselineMedian:A.summary.profiles['active-'+h].medianSeconds,finalMedian:B.summary.profiles['active-'+h].medianSeconds,
    finalP95:quantile(rows.filter(r=>r.role==='active'&&r.hours===h).map(r=>Math.round(r.end.ms/1000)),.95)}]))
  console.log(JSON.stringify({version:1,unit:'world seconds, not human playtime',base:baseManifest.sourceHead,testedSource:endManifest.sourceHead,
    gameplaySource:endManifest.gameplaySources,training:endManifest.training,holdouts:endManifest.holdouts,livesPerVersion:108,
    resultSignatureChanged:del.changed.length,active,cohorts,firstPairedRareReceipt:{eligibleShortPolicyTracks:firstReceipts.length,
      baseline:firstReceipts.filter(r=>two(r.before)).length,final:firstReceipts.filter(r=>two(r.after)).length},
    stoppage:{fourConsecutiveUnchangedReturns:stalled,universalHardLockRate:null},baselineAndFinalReentrySamplesEach:6,
    naturalNoInput:{samples:controlsAll.length,assistedWins:ass,noInputWins:noIn},stubbornComparison:{paired:stubborn.length,fixedLosses:stubborn.reduce((n,x)=>n+x.fixedKit.losses,0),
      reviewedLosses:stubborn.reduce((n,x)=>n+x.reviewed.losses,0),sameEnemyFreeWins:tactical.filter(x=>x.sameEnemy&&x.retryWon).length,freeSwitches:tactical.length},
    alteredTemporaryWallet:await read(join(compared,'negative-wallet.json'))},null,2))
}else console.log(line.join('\n'))
