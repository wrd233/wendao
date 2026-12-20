// Read the immutable natural-world runner; all substitutions below are host policy, observation, and recording.
// No game module, draw, income, enemy, readiness threshold or save is patched.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,access} from 'node:fs/promises'
import {resolve,relative,join,isAbsolute,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const args=process.argv.slice(2),option=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d
const seed=Number(option('--seed','17')),route=option('--route','traditional'),out=option('--out')
assert(Number.isInteger(seed)&&seed>=0&&['traditional','free','adaptive'].includes(route)&&isAbsolute(out??''))
const root=resolve(option('--source',fileURLToPath(new URL('../../../',import.meta.url)))),base=join(root,'docs/development/V8-23A/life'),host=join(base,'runner.mjs')
assert(relative(root,out).startsWith('..'+sep),'external absolute evidence directory required')
await mkdir(out,{recursive:true})
const label=option('--phase','extension'),studyPath=option('--study-module','./src/engine/natalCraft/research/fitted26')
let text=await readFile(host,'utf8')
assert.equal(createHash('sha256').update(text).digest('hex'),'2ddc24bf5e731d25096d5fe62f9b9d29c86e28f9da46b4af5fa58ba515e18936')
const subst=(a,b)=>{assert.equal(text.split(a).length,2,'frozen host anchor '+a);text=text.replace(a,b)}
subst("from 'esbuild'",'from '+JSON.stringify(new URL('./node_modules/esbuild/lib/main.js',pathToFileURL(root+'/')).href))
subst("from './policy.mjs'",'from '+JSON.stringify(pathToFileURL(join(base,'policy.mjs')).href))
subst('import.meta.url',JSON.stringify(pathToFileURL(host).href))
const nativeStudy=route==='free'&&label!=='baseline'
subst("export {useGameStore as store}",`export {readTraditionalProgress25} from './src/engine/natalCraft/growth/economy';
export {readLifetime} from './src/engine/natalCraft/lifetime/core';
export {previewOriginalAction23,commitOriginalAction23,cancelOriginalAction23,beginOriginalTrial23,readOriginalDebit24} from './src/store/natalCraft';
export {settledResourceChanges24} from './src/store/natalCraft/debits';
export {createArena,queueInput,stepArena,inkResult} from './src/engine/towerInk';
${nativeStudy?`export {readFittedStudy26} from '${studyPath}';\nexport const hasStudy26=true;`:'export const hasStudy26=false;'}
export {useGameStore as store}`)
subst("let now=1790000000000",`import {campaign26} from ${JSON.stringify(new URL('./growth/route-policy.mjs',import.meta.url).href)};\nlet now=1790000000000`)
subst("function record(action,data={}){",`
const lane=${JSON.stringify(route)},world26=[],sources26=new Map(),realFights26=[];let tries26=0,observeMode26=true
function compact26(s=get()){const ledger=g.readLifetime(s);return {id:ledger.slots.weapon??null,realm:s.realmIndex,floor:s.bestTowerWave,life:s.reincarnationCount+1,contract:ledger.contract,phase:ledger.items.find(v=>v.id===ledger.slots.weapon)?.phase??null,wallet:{stones:s.spiritStones,essence:s.relicEssence,spirit:s.spirit},body:s.ownedRelics.slice()}}
function row26(event,data={},s=get()){const x=compact26(s);const changes=Array.isArray(data.changes)?data.changes:[];world26.push({seed,route:lane,life:x.life,stage:x.realm,worldMs:now-epoch,activeMs:Math.round((foregroundSeconds+fightSeconds)*1000),floor:x.floor,objectId:data.objectId??x.id,event,cost:data.cost??Object.fromEntries(changes.filter(c=>c.change<0).map(c=>[c.resource,-c.change])),delta:changes.length?Object.fromEntries(changes.map(c=>[c.resource,c.change])):(typeof data.delta==='number'?{stones:data.delta}:(data.delta??{})),source:data.source??'native-store',data:{...data,visible:x}})}
function snap26(label){if(sources26.has(label))return;const state=get(),bytes=g.serializeSave(state,now);const projectRandom=Math.random,preRng=rng;let loaded;try{Math.random=()=>.5;loaded=g.parseSave(bytes,now)}finally{Math.random=projectRandom}assert.equal(rng,preRng,'snapshot changed game draw stream');assert(loaded,'V21 readback lost: '+label);const ob=g.readLifetime(state),reloaded=g.readLifetime(loaded),objectId=growth26.subject(),object=ob.items.find(x=>x.id===objectId)??null,round=reloaded.items.find(x=>x.id===objectId)??null;assert.deepEqual(object&&[object.id,object.phase,object.owner,object.holder,object.used,object.scars,object.stars,object.refine,object.quality,object.enhance,object.installed??null],round&&[round.id,round.phase,round.owner,round.holder,round.used,round.scars,round.stars,round.refine,round.quality,round.enhance,round.installed??null],label+' physical V21 readback');const fitted=g.hasStudy26?g.readFittedStudy26(state,objectId):null;if(g.hasStudy26)assert.deepEqual(g.readFittedStudy26(loaded,objectId),fitted,label+' research V21 readback');sources26.set(label,{label,atMs:now-epoch,rngBeforeAudit:preRng,rngAfterAudit:rng,bytes,digest:h(bytes),participant:compact26(state),objectId,object,fitted,readback:true});row26('checkpoint',{label,sha:h(bytes)})}
const growth26=campaign26({g,get,route:lane,clock:t,spend:x=>pass(x,'ritual'),record:row26,snapshot:snap26})
function manual26(setup){const a=g.createArena(setup);while(a.status==='running'){if(a.tick%16===0){const foes=a.enemies.filter(e=>e.hp>0),p=a.player,enemy=foes.sort((x,y)=>Math.hypot(x.x-p.x,x.y-p.y)-Math.hypot(y.x-p.x,y.y-p.y))[0];if(enemy){g.queueInput(a,{type:'aim',x:enemy.x,y:enemy.y});g.queueInput(a,{type:'point',x:enemy.x-.75,y:enemy.y});}if(a.tick%48===0)g.queueInput(a,{type:'guard'});if(a.tick%32===0)g.queueInput(a,{type:'q'});if(a.tick%64===0)g.queueInput(a,{type:'art'})}g.stepArena(a)}return g.inkResult(a)}
function record(action,data={}){if(observeMode26)row26(action,data);`)
subst("function sample(label){","function sample(label){if(['new','first-drop','first-defeat','first-comparable','first-major','golden-core','realm-6','realm-8','realm-10','ascension'].includes(label))snap26(label);")
subst("const wantsEquip=role==='revert'||role==='explore'||role==='active'", "const wantsEquip=false")
subst("if(!won&&floor===100&&(policy==='material'||improved)", "if(false&&!won&&floor===100&&(policy==='material'||improved)")
subst("closeRites();if(s.bestTowerWave", "closeRites();growth26.run();if(s.bestTowerWave")
subst("closeRites();fixed();nodes();", "closeRites();growth26.run();fixed();nodes();")
subst("const a=get(),run=new g.TowerRun(get),step=run.enter", "const bits=++tries26;auto=kind==='adjusted-retry'?auto:(lane==='adaptive'&&bits%2===0?false:auto);const a=get(),run=new g.TowerRun(get),step=run.enter")
subst("const setup=step.setup,result=g.runInkDuel(setup);","const setup=step.setup,result=auto?g.runInkDuel(setup):manual26(setup);")
subst("record(name,{...args,...cost});","record(name,{...args,...cost,changes:g.settledResourceChanges24(s,b)});")
subst("hasSummary:saw,netStones:", "hasSummary:saw,changes:g.settledResourceChanges24(prev,get()),netStones:")
subst("delta:c.spiritStones-b.spiritStones,newIds","delta:c.spiritStones-b.spiritStones,changes:g.settledResourceChanges24(b,c),newIds")
subst("if(newIds.length)first('first-drop');", `realFights26.push({life:a.reincarnationCount+1,floor,manual:!auto,gear:compact26(a),opponent:setup.enemy.name,inputs:result.tape,result:{won:result.won,hp:result.hp,enemyHp:result.enemyHp,ticks:result.ticks,why:result.reason},setup:setup.fingerprint,opening:setup,outcomeDigest:h(JSON.stringify(result)),usedBefore:g.readLifetime(a).items.find(x=>x.id===compact26(a).id)?.used,usedAfter:g.readLifetime(c).items.find(x=>x.id===compact26(a).id)?.used});if(newIds.length)first('first-drop');`)
subst("if(!result.won)first('first-defeat');", "if(!result.won){const firstLoss=!earliest.has('first-defeat');first('first-defeat');if(firstLoss){growth26.afterLoss(floor,auto);fight(floor,'adjusted-retry',!auto)}}")
subst("for(const lifeBranch of ['reincarnate','return'])", "for(const lifeBranch of ['return'])")
subst("await write('branch-'+lifeBranch+'-save.json',JSON.parse(bytes));",`await write('branch-'+lifeBranch+'-save.json',JSON.parse(bytes));snap26('reentry');move('second-meditation',v=>v.manualMeditate());nodes();fight(1,'first-fight-of-new-life');snap26('next-life-started');
  const sought=growth26.subject(),read=()=>g.readLifetime(get()).items.find(x=>x.id===sought),species=read()?.species,rights=read()?.scars.length??null,atEntry=read()?.phase??'not-present';
  let visits=0,paidDraws=0;const maxVisits=12;
  if(species){while(visits<maxVisits&&read()?.phase!=='body'){
    visits++;pass(7200,'away');nodes();for(let n=0;n<4;n++){if(!fight(get().bestTowerWave+1,'second-life-progression'))break}
    get().imprintBestWave();if(get().pendingCuratedPick)get().resolveCuratedPick(get().pendingCuratedPick.optionIds[0]);
    fixed();for(let n=0;n<3;n++){if(!breakthrough())break}
    if(get().unlockedSystems.includes('market')&&get().spiritStones>=6000){
      get().setTreasureUp('relic',species);const old=get(),draw=get().drawTreasurePool(10,'stones');
      if(draw.length){paidDraws++;record('seek-original',{objectId:sought,changes:g.settledResourceChanges24(old,get()),wanted:species,realDraw:draw.map(x=>x.itemId),result:read()?.phase??null})}
    }
   }}
  const returned=read()?.phase==='body',rightsNow=read()?.scars.length??null;
  record('reunion-result',{objectId:sought,atEntry,returned,visits,budget:maxVisits,paidDraws,rights,rightsNow,reason:returned?'same-owned-uid':species?'not-recovered-within-24h':'not-present-by-uid'});
  snap26(returned?'reunited-same-original':'reunion-censored');`)
subst("console.log(JSON.stringify({policy,role,seed",`
// A lawful side expedition only if the main pilot never lost. It neither substitutes a death
// into the life nor alters a later draw. Replay detached earned saves using their own clock/RNG.
if(!earliest.has('first-defeat')){
 const tries=[]; const hold={bytes:g.serializeSave(get(),now),now,rng};
 for(const label of ['first-comparable','first-major','golden-core','realm-6','realm-8']){
  const source=sources26.get(label);if(!source)continue;
  now=epoch+source.atMs;assert(get().importSaveBase64(g.encodeSave(source.bytes)));rng=source.rngBeforeAudit;
  if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult();
  const floor=Math.min(100,get().bestTowerWave+1),trial=new g.TowerRun(get),entry=trial.enter({form:'sword',stance:'A',auto:false},floor);
  if(!entry||!trial.launch(entry)){trial.leave();tries.push({label,floor,legal:false});continue}
  const r=manual26(entry.setup),receipt=trial.settle(entry,r,{auto:false,hold:false});assert(receipt&&receipt.phase!=='blocked');assert(trial.leave(receipt));
  tries.push({label,source:source.digest,floor,legal:true,activeDefense:true,opening:entry.setup,inputs:r.tape,digest:h(JSON.stringify(r)),won:r.won,ticks:r.ticks});
  if(!r.won){const second=new g.TowerRun(get),turn=second.enter({form:'sword',stance:'A',auto:true},floor);
   if(turn&&second.launch(turn)){const replay=g.runInkDuel(turn.setup),settled=second.settle(turn,replay,{auto:true,hold:false});assert(settled&&second.leave(settled));
    tries.at(-1).retry={opening:turn.setup,inputs:replay.tape,digest:h(JSON.stringify(replay)),won:replay.won,ticks:replay.ticks}}
   break
  }
 } now=hold.now;assert(get().importSaveBase64(g.encodeSave(hold.bytes)));rng=hold.rng;
 await write('reachable-challenge.json',{status:'separate-branch-not-counted-in-life',tries});
}
`+`await write('route-saves.json',Object.fromEntries(sources26));await write('route-battles.json',realFights26);await write('route-summary.json',{seed,route:lane,phase:${JSON.stringify(label)},original:'old:relic_wooden_sword',receipts:growth26.receiptCount(),learned:growth26.learned(),end,stages:[...sources26.keys()],firstLifeSeconds:end.time,censored:!sources26.has('first-defeat'),forgone:lane==='traditional'?'all study and all takes':lane==='adaptive'?'always keeping starter equipped':'installing another method in the occupied seat',singleLifeChecks:branchChecks,uncertainty:'synthetic actor, not human completion time or preference'});await writeFile(dir+'/route.jsonl',world26.map(x=>JSON.stringify(x)).join('\\n')+'\\n',{flag:'wx'});console.log(JSON.stringify({policy,role,seed`)
const generated=join(out,'native-route-host.mjs');await writeFile(generated,text,{flag:'wx'})
Object.assign(process.env,{JOURNEY_SOURCE:root,JOURNEY_POLICY:'recommended',JOURNEY_SEED:String(seed),JOURNEY_RETURN_HOURS:'2',JOURNEY_BLUEPRINT_ROUTE:'fixed',JOURNEY_MARKET_STREAM:'shared',JOURNEY_WAIT_PROBE:'0',JOURNEY_OUTPUT:out})
process.argv=[process.execPath,generated,'active','--life'];await import(pathToFileURL(generated).href)
