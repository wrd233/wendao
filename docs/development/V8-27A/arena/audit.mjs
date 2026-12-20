// Node 24. Read real V21s, fight genuine 120 Hz DuelEngine bouts, pay only via Store.
// Synthetic disk with actual saveSession fencing; not a networked or human arena.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {mkdtemp,mkdir,readFile,realpath,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {dirname,isAbsolute,join,relative,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const repo=fileURLToPath(new URL('../../../../',import.meta.url))
const a=process.argv.slice(2), opt=k=>a.includes(k)?a[a.indexOf(k)+1]:undefined
const full=opt('--full'),check=opt('--check'),baseline=opt('--baseline'),reference=opt('--route17')
assert(!(full&&check),'pick --full or --check')
for(const p of [full,check,baseline,reference].filter(Boolean))assert(isAbsolute(p),'absolute paths required')
if(full){
  const parent=await realpath(dirname(full)), dst=join(parent,full.slice(dirname(full).length+1))
  const r=relative(await realpath(repo),dst);assert(r==='..'||r.startsWith('..'+sep),'evidence must be outside checkout')
  await mkdir(full)
}
const root=baseline??repo, {engine}=await import(pathToFileURL(join(root,'docs/development/V8-22B/combat/api.mjs')))
const G=await engine(`
  export {useGameStore as store} from './src/store/useGameStore'
  export {saveSession} from './src/store/saveSession'
  export {SAVE_KEY} from './src/engine/saveEngine'
  export {ARENA_MASTER_MAP} from './src/data/arena'
  export {REALMS} from './src/data/realms'
  export {BAZAAR_PRODUCTS} from './src/data/bazaar'
  export {HERB_MAP} from './src/data/herbs'
  export {readMaterialRoutes25} from './src/engine/battleRewards/sources25'
  export {suppressionYield} from './src/engine/towerSuppression'
  export {queueCuratedPick} from './src/engine/curatedPickEngine'
  export * from './src/store/firstJourney/arena'
  export * from './src/store/natalCraft'
  `+(baseline?'':`export * from './src/store/hunt27/arenaRoute';export * from './src/engine/hunt27/arenaRoutes'`))
const clock=1798471800000;let activeClock=clock
const rand=(seed=17)=>{Math.random=G.seededRandom(seed);Date.now=()=>activeClock}
const digest=b=>createHash('sha256').update(b).digest('hex'), get=G.store.getState
const merchants=[['gu_yinpo','corrosive_vine',90],['tang_luoyi','crimson_ginseng',140],['shi_wulei','scorpion_grass',108],['ning_jizhen','jade_dew_orchid',440]]
const evidence={schema:1,mode:baseline?'base':'candidate',clock,seed:17,cases:[],failures:[],natural:null}
function mount(raw){
  activeClock=JSON.parse(raw).lastSavedAt;rand();const m=new Map([[G.SAVE_KEY,raw]])
  let broken=false
  const storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(broken&&k===G.SAVE_KEY)throw Error('injected primary quota');m.set(k,v)}}
  globalThis.localStorage=storage;globalThis.window={localStorage:storage}
  const loaded=G.saveSession.load();assert.equal(loaded.saveStatus,'ready','V21 refused')
  G.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false})
  return {raw:()=>m.get(G.SAVE_KEY),fail:()=>{broken=true}}
}
function controlled(){
  rand();const fresh=G.createInitialState(clock,G.seededRandom(73));
  // Scarcity and realm are declared test conditions, never counted as a natural life.
  let s={...fresh,realmIndex:10,unlockedSystems:[...G.REALMS[10].unlocksSystems],herbs:{}}
  s={...s,...G.queueCuratedPick(s,'sword',G.seededRandom(42))}
  return G.serializeSave({...s,...G.queueCuratedPick(s,'poison',G.seededRandom(43))},clock)
}
function snapshot(id,m){
  const s=get()
  return {stones:s.spiritStones,herb:s.herbs[m]??0,essence:s.relicEssence,tokens:s.immortalSeekTokens,
    reforges:s.reforgeStones,defeated:s.lifeDefeatedMasters.includes(id),rank:s.arenaPactClears[id]??0,
    tower:s.bestTowerWave,head:s.pendingCuratedPick?.optionIds??null,queue:s.queuedCuratedPicks.slice()}
}
function rounds(duel,assist=true){
  rand();const start=duel.getHud(),casts=new Set();let ticks=0
  duel.setAssist(assist)
  for(;ticks<48000&&!duel.getHud().result;ticks++){
    const h=duel.getHud();if(h.charging)casts.add(h.charging);duel.step()
  }
  const h=duel.getHud();assert(h.result,'true duel did not finish')
  return {outcome:h.result,ticks,seconds:ticks/120,hp:h.playerHp,hpMax:start.playerMaxHp,opponentMax:start.opponentMaxHp,seenCasts:[...casts]}
}
async function play(raw,id,m,mode,seq=0){
  const d=mount(raw), before=snapshot(id,m), saveBefore=d.raw()
  const h=mode==='bare'?{duel:get().createMasterDuel(id),read:()=>null}:
    mode==='trade'?G.confirmArenaMaterial27(G.inspectArenaMaterial27(id)):
    G.startArenaEncounter(id,{receipts:true},[])
  assert(h?.duel,'failed to open '+id+'/'+mode)
  const fight=rounds(h.duel), res=h.read(), after=snapshot(id,m), out=d.raw()
  const x={id,material:m,mode,seq,source:'controlled',before,after,fight,
    hashBefore:digest(saveBefore),hashAfter:digest(out),exchange:res?.receipt?.exchange??null,
    settled:res?.state??null,extra:res?.receipt?.detail?.extra??null,boxDelta:res?.receipt?.newBoxes??null}
  assert.equal(fight.outcome,'victory',id+' '+mode)
  assert.equal(after.tower,before.tower)
  if(mode!=='bare'){assert.equal(res.state,'credited',id);assert.deepEqual(after.head,before.head);assert.deepEqual(after.queue,before.queue)}
  const reread=mount(out);assert.deepEqual(snapshot(id,m),after);assert.equal(reread.raw(),out)
  if(full)await writeFile(join(full,id+'-'+mode+'-'+seq+'.json'),out)
  return {x,out}
}
const raw=controlled()
if(full)await writeFile(join(full,'controlled.json'),raw)
for(const [id,m,price] of merchants){
  const plain=await play(raw,id,m,'native')
  assert.equal(plain.x.after.herb,0);assert.equal(plain.x.after.stones-plain.x.before.stones,G.ARENA_MASTER_MAP[id].reward.stones);
  const bare=await play(raw,id,m,'bare');
  assert.equal(bare.x.after.queue.length-bare.x.before.queue.length,baseline?1:0,'bare ordinary victory must no longer force/defer a box')
  evidence.cases.push(plain.x,bare.x)
  if(baseline)continue
  const first=await play(raw,id,m,'trade')
  assert.equal(first.x.after.herb,1);assert.equal(first.x.exchange.stones,price)
  assert.deepEqual(plain.x.fight,first.x.fight);assert.equal(first.x.after.stones+price,plain.x.after.stones)
  for(const k of ['tokens','essence','reforges','defeated','head','queue'])assert.deepEqual(first.x.after[k],plain.x.after[k],id+'/'+k)
  const repeat=await play(first.out,id,m,'native',1)
  assert.equal(repeat.x.after.herb,1);assert.equal(repeat.x.after.stones,first.x.after.stones);assert.equal(repeat.x.extra,'none')
  evidence.cases.push(first.x,repeat.x)
  if(id==='gu_yinpo'){
    const signed=await play(first.out,id,m,'trade',1)
    assert.equal(signed.x.after.herb,2);assert.deepEqual(signed.x.exchange.pacts,['no_ultimate'])
    assert.equal(G.inspectArenaMaterial27(id),null);evidence.cases.push(signed.x)
  }
}
if(!baseline){
  const [id,m]=merchants[0]
  let d=mount(raw), h=G.startArenaMaterial27(id,m);assert(h)
  h.duel.stop()
  const afterStop=rounds(h.duel);assert.equal(h.read().state,'closed')
  assert.equal(get().herbs[m]??0,0);assert.equal(d.raw(),raw)
  evidence.failures.push({name:'abandon-then-delayed-frames',fight:afterStop,receipt:h.read().state,end:digest(d.raw())})
  d=mount(raw);h=G.startArenaMaterial27(id,m);d.fail()
  const failFight=rounds(h.duel);assert.equal(h.read().state,'cannot-save');assert.equal(get().herbs[m]??0,0);assert.equal(d.raw(),raw)
  evidence.failures.push({name:'failed-primary',fight:failFight,receipt:h.read().state,end:digest(d.raw())})
  d=mount(raw)
  const stale=G.inspectArenaMaterial27(id), cloned={...stale}
  assert.equal(G.confirmArenaMaterial27(cloned),null);mount(raw);assert.equal(G.confirmArenaMaterial27(stale),null)
  evidence.failures.push({name:'copied-ticket-and-replaced-save',grants:0})
}
if(!baseline){
  let ref, temp
  if(reference)ref=reference
  else if(check)ref=join(check,'natural-origin.json')
  else if(!a.includes('--regenerate'))ref=fileURLToPath(new URL('seed17-golden-core.json.gz',import.meta.url))
  else{
    temp=await mkdtemp(join(tmpdir(),'wendao-arena27-'))
    const dir=join(temp,'route');const run=spawnSync(process.execPath,['docs/development/V8-26B/routes.mjs','--seed','17','--route','traditional','--out',dir],{cwd:root,encoding:'utf8',maxBuffer:20e6})
    assert.equal(run.status,0,run.stderr?.slice(-1000));ref=join(dir,'checkpoint-realm-4.json')
  }
  try{
    const bytes=await readFile(ref);const original=(ref.endsWith('.gz')?gunzipSync(bytes):bytes).toString('utf8'), route=JSON.parse(original);assert.equal(route.seed,17)
    assert.equal(digest(route.bytes),'7875b18005520eae2f58f2e62adcd684bc1d98802d3ba60d25b62d2500a5b0cf','not the fixed 26B traditional realm4 opening')
    if(full)await writeFile(join(full,'natural-origin.json'),original)
    const d=mount(route.bytes),start=snapshot('gu_yinpo','corrosive_vine'),discard=[]
    assert.equal(get().realmIndex,4);assert.equal(start.herb,9);assert.equal(start.tower,54)
    // A real natural player can use their already-earned silk pattern, rather than
    // deleting stock to fake a deficit. Every unit is accounted for by the smith.
    function smith(method,target){
      const q=G.previewOriginalAction23({type:'growth',action:{kind:'smith',species:'relic_silk_sword',method,keep:'all',...(target?{target}:{})}})
      assert(q.ok,JSON.stringify(q));const done=G.commitOriginalAction23(q.ticket,{deliberate:true});assert(done.ok,JSON.stringify(done))
      const tx=G.readOriginalDebit24(q.ticket);assert(tx,'missing smith debit');return tx
    }
    while((get().herbs.corrosive_vine??0)>0){
      const n=get().herbs.corrosive_vine, old=get().spiritStones;smith('field')
      assert.equal(get().herbs.corrosive_vine,n-1);discard.push({cost:old-get().spiritStones,stock:get().herbs.corrosive_vine})
    }
    const opener=d.raw(), first=await play(opener,'gu_yinpo','corrosive_vine','trade',2)
    const second=await play(first.out,'gu_yinpo','corrosive_vine','trade',3)
    const ready=mount(second.out),old=snapshot('gu_yinpo','corrosive_vine'),cnt=get().relicLifetime.items.length
    smith('directed','reach');const final=snapshot('gu_yinpo','corrosive_vine')
    assert.equal(final.tower,start.tower);assert.equal(old.herb-final.herb,2);assert.equal(old.stones-final.stones,80)
    assert.equal(get().relicLifetime.items.length,cnt+1)
    evidence.natural={origin:'26B/traditional/17/realm4',sha:digest(route.bytes),start,paidForges:discard,
      first:{...first.x,source:'natural-after-paid-smith'},signed:{...second.x,source:'natural-after-paid-smith'},
      forge:{old,final,source:get().relicLifetime.items.at(-1).source,originalId:get().relicLifetime.items.at(-1).id},end:digest(ready.raw())}
    if(full)await writeFile(join(full,'natural-final.json'),ready.raw())
    // Compare the exact same payer, spent stock and two 300s spans. Count the
    // difference from an ordinary no-patrol control, not every vine in a mixed tick.
    const passive=[]
    for(const patrol of [false,true]){
      mount(opener);if(patrol)assert(get().setSuppression(5))
      const before=snapshot('gu_yinpo','corrosive_vine'),beforeSerial=get().sweepSerial,route=G.readMaterialRoutes25(get(),'corrosive_vine')
      const periods=[]
      for(let i=0;i<2;i++){
        for(let k=0;k<300;k++){activeClock+=1000;get().tick(1)}
        periods.push({s:snapshot('gu_yinpo','corrosive_vine'),elapsed:get().towerInk.suppressionSeconds,
          sweeps:get().sweepSerial-beforeSerial})
      }
      passive.push({patrol,before,sweep:route.sweep,periods})
    }
    const system=G.suppressionYield(5)
    assert.equal(system.count,1);assert.equal(system.seconds,300)
    const netPatrol=passive[1].periods.map((p,i)=>({through:(i+1)*300,
      herb:p.s.herb-passive[0].periods[i].s.herb,stones:p.s.stones-passive[0].periods[i].s.stones}))
    assert.deepEqual(netPatrol.map(x=>x.herb),[1,2])
    const search=['corrosive_vine','crimson_ginseng','scorpion_grass','jade_dew_orchid']
    mount(opener);const shop=[], started=get().spiritStones, inventory={}
    for(const m of search)inventory[m]=get().herbs[m]??0
    let purchase=null
    for(let roll=0;roll<=6;roll++){
      const state=get(), slots=state.bazaar.slots
      const n=slots.findIndex(slot=>!slot.sold&&slot.category==='seed'&&search.some(m=>slot.productId==='seed:'+m))
      shop.push({roll,stones:state.spiritStones,visible:slots.map(x=>x.productId)})
      if(n>=0){
        const slot=slots[n],m=slot.productId.slice(5), stock=state.bazaar.seeds[m]??0
        assert(state.buyBazaarSlot(n));assert.equal(get().spiritStones,state.spiritStones-slot.price)
        purchase={material:m,price:slot.price,seeds:(get().bazaar.seeds[m]??0)-stock,rawHerbChange:(get().herbs[m]??0)-inventory[m],growthWork:G.HERB_MAP[m].growthSec}
        assert(purchase.seeds>0);assert.equal(purchase.rawHerbChange,0)
        break
      }
      if(roll===6||!get().rerollBazaar('stones'))break
    }
    evidence.natural.alternatives={sameInput:digest(opener),passive,netPatrol,system,
      market:{targetCatalog:search.map(m=>({m,legalSeedProducts:G.BAZAAR_PRODUCTS.filter(p=>p.category==='seed'&&p.targetId===m).map(p=>p.id)})),
        search:shop,purchase,allStoneCost:started-get().spiritStones}}

  }finally{if(temp)await rm(temp,{recursive:true,force:true})}
}
const stored=full&&join(full,'ledger.json')
if(stored)await writeFile(stored,JSON.stringify(evidence,null,2)+'\n')
function compareLedger(supplied){
  assert.equal(supplied.cases?.length,evidence.cases.length,'arena.cases.length')
  for(const [i,row] of evidence.cases.entries()){
    assert.equal(supplied.cases[i].after.stones,row.after.stones,'arena.cases['+i+'].after.stones')
    assert.equal(supplied.cases[i].after.herb,row.after.herb,'arena.cases['+i+'].after.herb')
  }
  assert.deepEqual(supplied,evidence,'recomputed combat/economy rows differ')
}
if(check){
  const supplied=JSON.parse(await readFile(join(check,'ledger.json'),'utf8'))
  compareLedger(supplied)
  assert.equal(await readFile(join(check,'controlled.json'),'utf8'),raw,'changed controlled input')
  for(const row of [...evidence.cases,...(evidence.natural?[evidence.natural.first,evidence.natural.signed]:[])]){
    const f=join(check,row.id+'-'+row.mode+'-'+row.seq+'.json')
    assert.equal(digest(await readFile(f)),row.hashAfter,'raw credited bytes '+f)
  }
  if(evidence.natural)assert.equal(digest(await readFile(join(check,'natural-final.json'))),evidence.natural.end,'natural final bytes')
}
if(a.includes('--negative')){
  const tampered=structuredClone(evidence);tampered.cases[0].after.stones++;compareLedger(tampered)
}
console.log(JSON.stringify({mode:evidence.mode,cases:evidence.cases.length,realWins:evidence.cases.filter(r=>r.fight.outcome==='victory').length,
  first:evidence.cases.filter(r=>r.mode==='trade'&&r.seq===0).map(r=>({id:r.id,price:r.exchange.stones,ticks:r.fight.ticks,seen:r.fight.seenCasts})),
  natural:evidence.natural?{sha:evidence.natural.sha,tower:evidence.natural.start.tower,firstTicks:evidence.natural.first.fight.ticks,signedTicks:evidence.natural.signed.fight.ticks,
    source:evidence.natural.forge.source,end:evidence.natural.end}:null,failures:evidence.failures.map(f=>f.name),matrixSHA256:digest(JSON.stringify(evidence))}))
