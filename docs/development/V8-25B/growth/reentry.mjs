// Start at the PROVEN mortal re-entry, not a max-wallet/destiny fixture. Bring one specific projection
// back by a real paid treasure wish. A missed draw is a paid miss, never treated as reunion.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join,relative,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
import {e,s,now,mount,save,inventory,clone,book,get,tx,grow,tower,strikes,duel,write} from '../../V8-24B/economy/runtime.mjs'
const out=process.argv[2],root=fileURLToPath(new URL('../../../../',import.meta.url))
assert(isAbsolute(out)&&relative(root,out).startsWith('..'))
for(const mode of ['traditional','deep']){
 const life=JSON.parse(await readFile(join(out,mode+'-2/actual-growth.json'))),snap=life.checkpoints.find(x=>x.label==='reentry')
 const raw=JSON.parse(snap.bytes),when=raw.lastSavedAt,seed=251722,r=e.seededRandom(seed),old=life.id
 Math.random=r;now(when);mount(e.parseSave(snap.bytes,when))
 const atStart=get(old);assert(atStart.phase==='projection'&&atStart.carryWitness)
 const ninth=atStart.scars.at(-1).id,req={type:'life',action:{kind:'take',id:old,rite:ninth}}
 const invalid=tx(req);assert(!invalid.ok,'a projected image cannot decide for its owner')
 const beforeRights=atStart.scars.length;assert.equal(beforeRights,9)
 const receipts=[]
 for(let turn=0;turn<=32&&get(old).phase!=='body';turn++){
  if(turn){now(when+turn*2*3600e3);const income=e.calculateOfflineProgress(clone(s()),2*3600,r,false);e.useGameStore.setState(income.nextState)
   receipts.push({turn,via:'return',stones:income.summary.spiritStonesBreakdown,essence:income.summary.relicEssenceGained})}
  if(!turn)for(let n=0;n<24;n++)s().manualMeditate()
  for(const node of e.MERIDIAN_NODES.slice(0,e.MERIDIAN_NODES.findIndex(x=>x.id==='small_cycle')+1))s().unlockMeridian(node.id)
  for(let n=0;n<6;n++){const d=tower(s().bestTowerWave+1);receipts.push({turn,via:'tower',floor:d.floor,won:d.won,ticks:d.ticks});if(!d.open||!d.won)break}
  s().imprintBestWave()
  if(s().pendingCuratedPick)s().resolveCuratedPick(s().pendingCuratedPick.optionIds[0])
  for(let n=0;n<3;n++){const q=e.fixedRewardReady(s());if(q)s().claimMainQuest(q.id);else break}
  for(let n=0;n<3;n++){const v=s().attemptBreakthrough();if(v==='mirror')duel();if(s().tribulation)strikes('tribulation')
   if(s().tribulationResult)s().dismissTribulationResult();if(s().realmCelebration)s().dismissRealmCelebration()}
  if(s().unlockedSystems.includes('market')){
   s().setTreasureUp('relic','relic_wooden_sword') // express a preference, not a guaranteed outcome
   for(let k=0;k<2&&s().spiritStones>=6000&&get(old).phase!=='body';k++){
    const before=inventory(),draw=s().drawTreasurePool(10,'stones');if(!draw.length)break
    const after=inventory();receipts.push({turn,via:'paid-draw',before:before.stones,after:after.stones,
     ids:draw.map(x=>x.itemId),phase:get(old).phase,rights:get(old).scars.length})
   }
  }
 }
 const reunited=get(old);assert(reunited.phase==='body'&&reunited.id===old)
 assert.equal(beforeRights,reunited.scars.length,'no extra ninth or tenth from the draw')
 const beforeChoice=reunited.scars.map(x=>x.choice)
 const held=mode==='deep'?tx(req):tx({type:'life',action:{kind:'defer',id:old,rite:ninth}})
 assert(held.ok,mode+': '+JSON.stringify(held))
 let install=null
 if(mode==='deep'){
  const q=get(old);if(!Object.values(book().slots).includes(old))assert(tx({type:'life',action:{kind:'equip',id:old}}).ok)
  if(book().contract!==old)assert(tx({type:'life',action:{kind:'bind',id:old}}).ok)
  install=tx({type:'forge',id:old,shape:{payload:'thunder',trigger:'return',aim:'origin',branches:1,hold:0,tether:false},sourceIds:q.scars.map(v=>v.id)})
  assert(install.ok,JSON.stringify(install));assert.equal(get(old).installed.sources.length,9)
 }else assert(!get(old).installed&&get(old).scars.every(x=>x.choice!=='taken'))
 const owned=get(old),loaded=e.parseSave(save(),Date.now());assert(loaded)
 assert.deepEqual(e.readLifetime(loaded).items.find(x=>x.id===old).scars,owned.scars)
 await write(out,'natural-return-'+mode+'.json',{seed,mode,startingRealm:raw.realmIndex,original:old,ninth,invalid,atStart,receipts,beforeChoice,held,install,final:owned,after:JSON.parse(save()),elapsedHours:(Date.now()-when)/3600000})
 console.log(mode,owned.phase,owned.scars.filter(x=>x.choice==='taken').length,receipts.filter(r=>r.via==='paid-draw').length)
}
