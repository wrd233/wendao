// W1-D: frozen V13 files are imported, not mirrored. This observer never mutates a live arena.
import {writeFileSync, mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {strict as assert} from 'node:assert'
import {createInitialState} from '../../../src/engine/saveEngine'
import {readLifetime, projectLifetime} from '../../../src/engine/natalCraft/lifetime/core'
import {STAR_GUARDIAN_MAP, type GuardianId} from '../../../src/data/starGuardians'
import {createStarGuardiansState, grantGuardianCopy, promoteGuardianRank, upgradeGuardianGu, craftGuardianAperture, setActiveGuardians} from '../../../src/engine/starGuardians/engine'
import {GRAND_DOMAINS} from '../../../src/data/grandTower'
import {toGrandStageRef} from '../../../src/data/grandTowerContract'
import {WORLD_BOSS_MAP} from '../../../src/data/playerLoopContract'
import {makeHordeSetup, makeWorldBossSetup, type TowerPlan} from '../../../src/engine/towerFusion'
import {createArena,stepArena,inkResult,ARENA_HZ} from '../../../src/engine/towerInk'
import {createWorldBossArena,stepWorldBossArena,finalizeWorldBossOutcome,type WorldBossArena} from '../../../src/engine/towerInk/worldBossArena'
import {MERIDIAN_NODES} from '../../../src/data/meridians'
import type {GameState} from '../../../src/types/game'

const pressure=process.argv.find(a=>a.startsWith('--pressure='))?.split('=')[1]??'frontier'
assert(['frontier','trained'].includes(pressure))
const base='14891402409462bacffde61cc5507634e59dd128'
const packages=[[0,0],[10,0],[20,0],[30,0],[20,3],[20,9]] as const
const kitDefs=[
 ['T1','引雷截阵','thunder','wu_yong','feng_jiuge'],
 ['T2','重刃斩首','blade','bo_qing','bai_ningbing'],
 ['T3','御剑护后','sword','long_gong','dongfang_changfan'],
 ['T4','瘟域荒林','gu','chen_yi','zi_shan'],
 ['T5','周天壁垒','star','lu_weiyin','qihai_laozu'],
 ['T6','斩岳血战','blade','hei_loulan','chu_du'],
] as const
const allIds=kitDefs.flatMap(k=>[k[3],k[4]]) as GuardianId[]
assert.equal(new Set(allIds).size,12)
assert(allIds.every(id=>STAR_GUARDIAN_MAP[id].rarity!=='venerable'))
const scenes=[
 {id:'H',title:'环形密集群体',floor:276},{id:'R',title:'前排盾阵与分散远程',floor:277},
 {id:'W',title:'破定硬墙／前排承压',floor:280},{id:'K',title:'单王持久／域王',floor:300},
 {id:'F',title:'赤炉冥渊主',boss:'red_furnace_lord'},{id:'N',title:'九幽万骨皇',boss:'nether_bone_emperor'},
 {id:'P',title:'焚天朱雀残灵',boss:'vermilion_phoenix'},{id:'A',title:'太古噬界鲲',boss:'abyss_kun'},
] as const
const q4Case={id:'X',title:'原生影刺精英反例',floor:293} as const
type Scene=typeof scenes[number]|typeof q4Case
const guBanner=new Set(['三气归来','命运歌','因果神树','五指拳心剑','北冥冰潮','智海镇魂','再见友人风','三世轮回幻境','力道虚影','星火流星雨','无量气海','莽牛奔潮'])
const round=(v:number)=>Number(v.toPrecision(9))
const weapon='relic_wooden_sword'
type Pack=readonly (readonly [number,number])[]
const ledgers=new Set<string>(), controlWallets=new Map<string,string>()
function paid(state:GameState, ids:GuardianId[], tier:number, pk:Pack){
 const ordered=[...ids,...allIds.filter(id=>!ids.includes(id))]
 const remaining=[tier,...pk.map((_,i)=>i).filter(i=>i!==tier)]
 const selected=ordered.map((id,i)=>({id,pack:pk[remaining[Math.floor(i/2)]]}))
 let sg=createStarGuardiansState()
 const m=sg.materials
 m.guMortal=m.guImmortal=m.guVenerable=m.apertureMat=1000000
 for(const k of Object.keys(m.traces) as (keyof typeof m.traces)[])m.traces[k]=100000
 for(const id of allIds)for(let n=0;n<5;n++)sg=grantGuardianCopy(sg,id).sg
 state.starGuardians=sg
 const pay=(patch:Partial<GameState>|null)=>{assert(patch?.starGuardians);Object.assign(state,patch)}
 for(const id of allIds){for(let p=0;p<6;p++)pay(promoteGuardianRank(state,id));assert.equal(state.starGuardians!.owned[id]!.rank,6)}
 for(const {id,pack:[gu,ap]} of selected){
   if(gu)pay(upgradeGuardianGu(state,id,gu))
   for(let p=0;p<ap;p++)pay(craftGuardianAperture(state,id))
   const o=state.starGuardians!.owned[id]!;assert.deepEqual([o.natalGuLevel,o.apertureCount],[gu,ap])
 }
 pay(setActiveGuardians(state,ids));assert.deepEqual(state.starGuardians!.activeSquad,ids)
 const wallet=state.starGuardians!.materials
 const hash=JSON.stringify({copiesGranted:allIds.length*5,copiesLeft:Object.values(state.starGuardians!.owned).reduce((n,v)=>n+v!.copies,0),traces:Object.fromEntries(Object.entries(wallet.traces).map(([k,v])=>[k,100000-v])),guMortal:1e6-wallet.guMortal,guImmortal:1e6-wallet.guImmortal,guVenerable:1e6-wallet.guVenerable,apertureMat:1e6-wallet.apertureMat,earnedSelectScrolls:wallet.apertureSelectScrolls});const key=JSON.stringify(pk);if(controlWallets.has(key))assert.equal(controlWallets.get(key),hash);controlWallets.set(key,hash);if(pk===packages){ledgers.add(hash);assert.equal(ledgers.size,1)}
}
function fixture(scene:Scene, ki:number, tier:number, form:TowerPlan['form'],stance:TowerPlan['stance'],pk:Pack){
 const fightFloor='floor'in scene?scene.floor:WORLD_BOSS_MAP[scene.boss].killUnlockStage
 const stage=toGrandStageRef(fightFloor), d=GRAND_DOMAINS[stage.domain-1]
 const s=createInitialState(14050001)
 Object.assign(s,{grandTowerScale:600, bestTowerWave:fightFloor-1,towerPeakWave:fightFloor-1,
  realmIndex:d.realmIndex,domainSegment:d.domainSegment,realmSubStage:pressure==='frontier'?0:1,minorSubStage:pressure==='frontier'?0:2,
  heartDemonGauge:0,unlockedMeridians:MERIDIAN_NODES.map(n=>n.id),meridianFlowFocus:'sword',
  ownedRelics:[weapon],equippedRelics:[weapon],starterReplicaIds:[],relicLifetime:undefined,
  equippedBySlot:{weapon,artifact:null,armor:null,ornament:null,natal:null},relicStars:{[weapon]:d.stars},
  equippedTechniques:['tech_qingyun_sword'],unlockedTechniques:['tech_qingyun_sword']})
 // Fixed controlled frontier: the first-life barrier is absent on the explicitly later life.
 // This does not claim natural acquisition or issue a kill/sweep receipt.
 s.reincarnationCount=3
 // Red furnace is a domain-4 fight; a returning specialist uses an existing star-7 seal to
 // expose the same owned rank/Gu/apertures. No speculation that a new R4 can naturally do it.
 if(scene.id==='F'){s.daoTiers={...s.daoTiers,talent_sovereign:7};s.daoMastery=undefined}
 const book=readLifetime(s), item=book.items.find(x=>x.id===book.slots.weapon)!
 item.enhance=d.startLevel+(pressure==='frontier'?0:Math.floor((d.endLevel-d.startLevel)/2))
 Object.assign(s,projectLifetime(s,book))
 const kit=kitDefs[ki];paid(s,[kit[3],kit[4]],tier,pk)
 s.towerInk={...s.towerInk,form,stance,auto:true,ecology:true,attachedDao:null}
 return s
}
function battle(scene:Scene,ki:number,tier:number,form:TowerPlan['form'],stance:TowerPlan['stance'],seed:number,pk:Pack=packages,mask?:readonly [number,number]){
 const s=fixture(scene,ki,tier,form,stance,pk), w='boss'in scene
 let setup=w?makeWorldBossSetup(s,scene.boss,'true_kill'):makeHordeSetup(s,s.towerInk,scene.floor)
 const [gu,ap]=pk[tier]
 assert.equal(setup.starSquad?.members.length,2);assert(setup.starSquad!.members.every(m=>m.effectiveRank===6&&m.guLevel===gu&&m.apertureCount===ap))
 // Isolated counterfactual ONLY when mask explicitly provided in controls: disable qualitative
 // flags after pricing; preserves exact post-progression HP, attack, composition and frozen X.
 if(mask)setup={...setup,starSquad:{...setup.starSquad!,members:setup.starSquad!.members.map(m=>({...m,guLevel:mask[0],apertureCount:mask[1]}))}}
 const a=w?createWorldBossArena(setup as ReturnType<typeof makeWorldBossSetup>,seed):createArena(setup)
 const rd=w?(a as WorldBossArena).raid:undefined
 const origEnemy=rd?.boss.maxHp??a.enemies.reduce((n,e)=>n+e.maxHp,0)
 const to=Array.from(new Set(a.enemies.map(e=>e.archetype??e.bossId??e.raidKind??'王'))).join('+')
 let firstArt=-1,firstGuard=-1,firstGuardName='',firstRed=-1,firstBreak=-1,firstDeath=-1,firstShield=-1,shieldCount=0,seen=0,maxTickTargets=0
 const q4Hazards=new Set<string>();let q4RedHits=0,q4RedPeak=0;
 const targets=new Set<number>();let maxSet=new Set<number>(),targetTick=-1
 while(a.status==='running'){
  if(w)stepWorldBossArena(a as WorldBossArena);else stepArena(a)
  if(scene.id==='X')for(const h of a.hazards)if(h.name==='鬼影背刺')q4Hazards.add(h.source+'@'+h.sequence)
  if(a.tally.casts&&firstArt<0)firstArt=a.tick
  if(firstGuard<0){const b=a.guardianBanners?.find(v=>guBanner.has(v.move));if(b){firstGuard=b.start;firstGuardName=b.move}}
  if(firstBreak<0&&a.tally.breaks>0)firstBreak=a.tick
  if(firstDeath<0&&a.guardians?.some(g=>!g.alive))firstDeath=a.tick
  if(rd&&rd.shieldBreaks>shieldCount){shieldCount=rd.shieldBreaks;if(firstShield<0)firstShield=a.tick}
  for(;seen<a.log.length;seen++){const h=a.log[seen];if(scene.id==='X'&&h.kind==='来'&&h.description==='鬼影背刺'&&h.actual>0){q4RedHits++;q4RedPeak=Math.max(q4RedPeak,h.actual/a.player.maxHp)}if(h.target>0&&h.actual>0){targets.add(h.target);if(targetTick!==h.tick){maxSet.clear();targetTick=h.tick}maxSet.add(h.target);maxTickTargets=Math.max(maxTickTargets,maxSet.size)}if(h.kind==='来'&&h.actual>0&&firstRed<0)firstRed=h.tick}
 }
 const result=w?finalizeWorldBossOutcome(a as WorldBossArena):inkResult(a)
 assert.equal('victory'in result?result.victory:result.won,a.status==='win');assert.equal(a.mode,'auto')
 const rawRemaining=rd?rd.boss.hp/origEnemy:a.enemies.reduce((n,e)=>n+e.hp,0)/origEnemy
 const p=a.player, kit=kitDefs[ki]
 return {pressure,scene:scene.id,stage:setup.floor,kit:kit[0],form,stance,gu,ap,seed:w?seed:(setup.eventSeed??-1),
  result:a.status,ticks:a.tick,remaining:round(rawRemaining),hpFrac:round(p.hp/p.maxHp),firstArt,firstGuard,firstGuardName,firstRed,firstBreak,firstDeath,firstBossShieldBreak:firstShield,
  interrupts:a.tally.interrupts,breaks:a.tally.breaks,casts:a.tally.casts,targets:targets.size,maxTickTargets,blocked:a.guardians!.reduce((n,g)=>n+g.blockedShots,0),execHits:a.log.filter(h=>h.kind==='一剑斩首'&&h.actual>0).length,
  shieldBreaks:rd?.shieldBreaks??0,pillars:rd?.pillarsBroken??0,nirvanaStops:rd?.interrupts??0,starCoreBlasts:rd?.starCoreBlasts??0,volleys:rd?.volleys??0,
  targetDps:round(setup.budget!.targetDps),attack:round(setup.player.attack),targetEhp:round(setup.budget!.targetEhp),foes:to,...(scene.id==='X'?{warnBackstabs:q4Hazards.size,realRedBackstabs:q4RedHits,largestBackstabFrac:round(q4RedPeak)}:{})}
}
type Row=ReturnType<typeof battle>
function controls(out:string){
 const rows:Record<string,unknown>[]=[]
 const forms:TowerPlan['form'][]=['sword','blade','thunder','gu','star']
 for(const scene of scenes.filter(s=>['R','W','F'].includes(s.id))){
   for(let ki=0;ki<kitDefs.length;ki++)for(const form of forms)rows.push({family:'cross',group:scene.id,condition:'native',...battle(scene,ki,4,form,'A',17)})
   console.error('W1-D crossed',scene.id)
 }
 const guStep:Pack=[[9,0],[10,0],[19,0],[20,0],[29,0],[30,0]]
 const apStep:Pack=[[20,2],[20,3],[20,8],[20,9],[20,0],[20,1]]
 // Five thresholds x six double-guardian teams x two arenas. A before/after assignment
 // uses the same paid endowment; the third arm has the POST quote but PRE gate flags.
 for(const scene of scenes.filter(s=>['W','P'].includes(s.id))){
 for(let ki=0;ki<kitDefs.length;ki++)for(const [pk,ix] of [[guStep,0],[guStep,2],[guStep,4],[apStep,0],[apStep,2]] as const){
   const kit=kitDefs[ki],group=[scene.id,kit[0],pk[ix].join('/'),pk[ix+1].join('/')].join('|')
   for(const [condition,idx,mask] of [['before',ix,undefined],['after',ix+1,undefined],['after_price_prior_flags',ix+1,pk[ix]]] as const){
     const r=battle(scene,ki,idx,kit[2],'A',17,pk,mask);rows.push({family:'boundary',group,condition,...r})
   }
 }
 console.error('W1-D boundaries',scene.id)
 }
 assert.equal(rows.length,270);const cols=Object.keys(rows[0]);mkdirSync(out,{recursive:true})
 writeFileSync(join(out,'w1-d-controls.csv'),[cols.join(','),...rows.map(r=>cols.map(c=>r[c]).join(','))].join('\n')+'\n')
 const cross=rows.filter(r=>r.family==='cross'), boundary=rows.filter(r=>r.family==='boundary')
 const singleFactor=scenes.filter(sc=>['R','W','F'].includes(sc.id)).map(sc=>{
 const rr=cross.filter(r=>r.scene===sc.id),best=(v:typeof rr)=>[...v].sort((a,b)=>Number(b.result==='win')-Number(a.result==='win')||(a.result==='win'?Number(a.ticks)-Number(b.ticks):Number(a.remaining)-Number(b.remaining)))[0]
 return{scene:sc.id,bestByFixedTeam:kitDefs.map(k=>{const r=best(rr.filter(x=>x.kit===k[0]));return{kit:k[0],form:r.form,result:r.result,ticks:r.ticks}}),
 bestByFixedForm:forms.map(f=>{const r=best(rr.filter(x=>x.form===f));return{form:f,kit:r.kit,result:r.result,ticks:r.ticks}})}
 })
 const cases=[...new Set(boundary.map(r=>String(r.group)))].map(g=>{
 const [b,a,m]=boundary.filter(r=>r.group===g);assert.equal(m.attack,a.attack);assert.equal(m.targetDps,a.targetDps);assert.equal(m.targetEhp,a.targetEhp)
 return{g,before:b.result,after:a.result,masked:m.result,nativeTickDelta:Number(a.ticks)-Number(b.ticks),flagTickDelta:Number(a.ticks)-Number(m.ticks),firstArt:[b.firstArt,a.firstArt,m.firstArt],firstGuard:[b.firstGuard,a.firstGuard,m.firstGuard],execHits:[b.execHits,a.execHits,m.execHits]}
 })
 writeFileSync(join(out,'w1-d-controls.json'),JSON.stringify({base,hz:ARENA_HZ,pressure,rows:rows.length,cross:cross.length,boundaryRows:boundary.length,matchedTriples:cases.length,
 walletByLevelMultiset:Object.fromEntries([...controlWallets].map(([k,v])=>[k,JSON.parse(v)])),qualitativeMask:'post-priced attack/HP/budget untouched; replace both active member gu/slots flags with pre tier, no inventory edit. Diagnostic not playable.',
 singleFactor,nativeOutcomeFlips:cases.filter(c=>(c.before==='win')!==(c.after==='win')).length,maskOutcomeFlips:cases.filter(c=>(c.masked==='win')!==(c.after==='win')).length,cases},null,2)+'\n')
}
const main=async()=>{
 const pilot=process.argv.includes('--pilot'),pick=(arg:string)=>process.argv.find(a=>a.startsWith(arg+'='))?.split('=')[1]
 if(process.argv.includes('--q4')){
  const out=pick('--out');assert(out);const rr:Row[]=[]
  for(let ki=0;ki<kitDefs.length;ki++)for(const tier of [0,4])for(const stance of ['A','B'] as const)rr.push(battle(q4Case,ki,tier,kitDefs[ki][2],stance,17))
  assert.equal(rr.length,24);assert(rr.every(r=>r.foes.includes('blink_assassin')));assert(rr.some(r=>r.warnBackstabs!>0));mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'w1-d-q4.json'),JSON.stringify({base,hz:ARENA_HZ,scene:q4Case,question:'Q4 突袭真实实体与出手，不推断必秒',cost:JSON.parse([...ledgers][0]),rows:rr},null,2)+'\n');return
 }
 if(process.argv.includes('--controls')){const out=pick('--out');assert(out);controls(out);return}
 let rows:Row[]=[];const limit=pick('--scene'), kit=pick('--kit'),level=pick('--level')
 // Each worker owns only transient simulation state. Canonical result ordering is restored.
 const parallel=isMainThread&&!pilot&&!limit&&!kit&&!level&&!process.argv.includes('--serial')
 if(parallel){
   const batches=[['N'],['A'],['F','P'],['H','R','W','K']]
   const outputs=await Promise.all(batches.map(ids=>new Promise<{rows:Row[],cost:string}>((resolve,reject)=>{
      const wk=new Worker(__filename,{workerData:{ids}});let got=false
      wk.on('message',v=>{got=true;resolve(v)});wk.on('error',reject);wk.on('exit',c=>{if(c||!got)reject(Error('worker exit '+c))})
   })))
   rows=outputs.flatMap(o=>o.rows);for(const o of outputs)ledgers.add(o.cost);assert.equal(ledgers.size,1)
   rows.sort((a,b)=>scenes.findIndex(s=>s.id===a.scene)-scenes.findIndex(s=>s.id===b.scene)||a.kit.localeCompare(b.kit)||packages.findIndex(p=>p[0]===a.gu&&p[1]===a.ap)-packages.findIndex(p=>p[0]===b.gu&&p[1]===b.ap)||a.stance.localeCompare(b.stance)||a.seed-b.seed)
 }else {
 for(const scene of scenes){
 if((limit&&scene.id!==limit)||(!isMainThread&&!workerData.ids.includes(scene.id)))continue
 for(let ki=0;ki<kitDefs.length;ki++){
 if(kit&&ki!==Number(kit))continue
 for(let tier=0;tier<packages.length;tier++){
 if((pilot&&tier!==4)||(level&&tier!==Number(level)))continue
 for(const stance of (pilot?['A']:['A','B']) as ('A'|'B')[])for(const seed of ('floor'in scene||pilot?[17]:[17,42])){
 const row=battle(scene,ki,tier,kitDefs[ki][2],stance,seed);rows.push(row)
 if(pilot)console.log(JSON.stringify(row))
 }}}
 console.error('W1-D',scene.id,rows.length)
 }
 }
 if(!isMainThread){parentPort!.postMessage({rows,cost:[...ledgers][0]});return}
 if(pilot)return
 const out=pick('--out');assert(out,'--out=<dir> required')
 mkdirSync(out,{recursive:true})
 const cols=Object.keys(rows[0]) as (keyof Row)[]
 writeFileSync(join(out,'w1-d-battles.csv'),[cols.join(','),...rows.map(r=>cols.map(c=>r[c]).join(','))].join('\n')+'\n')
 const by=(xs:Row[],key:keyof Row)=>Object.fromEntries([...new Set(xs.map(r=>String(r[key])))].map(v=>[v,xs.filter(r=>String(r[key])===v).length]))
 const heat=scenes.flatMap(scene=>kitDefs.map(kit=>{const r=rows.filter(r=>r.scene===scene.id&&r.kit===kit[0]);return {scene:scene.id,kit:kit[0],n:r.length,wins:r.filter(r=>r.result==='win').length,loss:r.filter(r=>r.result==='lose').length,timeouts:r.filter(r=>r.result==='timeout').length}}))
 const pairKey=(r:Row)=>[r.scene,r.kit,r.stance,r.seed].join('|')
 const flips=[[0,1],[1,2],[2,3],[2,4],[4,5]].map(([from,to])=>{const p=packages[from],q=packages[to],aa=rows.filter(r=>r.gu===p[0]&&r.ap===p[1]),bb=new Map(rows.filter(r=>r.gu===q[0]&&r.ap===q[1]).map(r=>[pairKey(r),r]));let paired=0,gain=0,loss=0,bothWin=0,bothFail=0;const contrasts=[];for(const a of aa){const b=bb.get(pairKey(a));if(!b)continue;paired++;if(a.result==='win'&&b.result==='win')bothWin++;else if(a.result!=='win'&&b.result!=='win')bothFail++;else{if(b.result==='win')gain++;else loss++;contrasts.push({key:pairKey(a),from:a.result,to:b.result,ticks:[a.ticks,b.ticks]})}}return{from:p,to:q,paired,gain,loss,bothWin,bothFail,contrasts}})

 // Success is lexicographic: can clear, then fewer ticks on ties in clear status; failures
 // compare remaining boss/tower HP rather than pretending death/timeout is a quick win.
 const ranking=(a:Row,b:Row)=>Number(b.result==='win')-Number(a.result==='win')||(a.result==='win'?a.ticks-b.ticks:a.remaining-b.remaining)
 const domains=new Map<string,Row[]>()
 for(const r of rows){const k=[r.scene,r.gu,r.ap,r.stance,r.seed].join('|');domains.set(k,[...domains.get(k)??[],r])}
 const bestCounts:Record<string,number>={},strict:Record<string,number>={},soleWin:Record<string,number>={},tied={n:0}
 for(const v of domains.values()){
  v.sort(ranking);const tops=v.filter(r=>!ranking(r,v[0]))
  if(tops.length>1)tied.n++
  for(const t of tops)bestCounts[t.kit]=(bestCounts[t.kit]??0)+1
  if(tops.length===1)strict[tops[0].kit]=(strict[tops[0].kit]??0)+1
  const wins=v.filter(r=>r.result==='win');if(wins.length===1)soleWin[wins[0].kit]=(soleWin[wins[0].kit]??0)+1
 }
 const summary={base,pressure,hz:ARENA_HZ,entry:'V13 makeHordeSetup or makeWorldBossSetup(true_kill); native auto only',seedPolicy:'tower native stage seed once; raid seeds 17/42 separately',cost:JSON.parse([...ledgers][0]),kits:kitDefs,scenes,packages,rows:rows.length,byStatus:by(rows,'result'),heat,flips,dominance:{matchedBlocks:domains.size,bestIncludingTies:bestCounts,strictBest:strict,tiedBlocks:tied.n,onlyWinningKit:soleWin}}
 writeFileSync(join(out,'w1-d-summary.json'),JSON.stringify(summary,null,2)+'\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
