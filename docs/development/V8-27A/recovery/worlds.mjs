// A real rebirth with a specifically selected UID. Compare a generation that forgets the
// ephemeral receipt with a genuine promised projection. Neither case reads a player's files.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve,isAbsolute} from 'node:path'
import {createHash} from 'node:crypto'
import {E,get,mount,plan,tx} from '../../V8-26B/research/fixture.mjs'
import {engine} from '../../V8-22B/combat/api.mjs'
const R=await engine("export * from './src/engine/battleRewards/recovery27';export {resumeCultivation} from './src/engine/saveEngine';export {affordableMeridians} from './src/engine/meridianEngine';export {setBattleActive} from './src/engine/combat/battleActivity'")
const [route,out]=process.argv.slice(2);assert(isAbsolute(out)&&!out.startsWith(resolve('.')+'/'));await mkdir(out,{recursive:false})
const g='relic_venom_gourd',fp='checkpoint-realm-10.json',source=JSON.parse(await readFile(join(route,fp),'utf8')).bytes
let now=JSON.parse(source).lastSavedAt;Date.now=()=>now;Math.random=E.seededRandom(17)
let disk=mount(source)
const digest=x=>createHash('sha256').update(x).digest('hex'),log=[]
const save=async(name,d)=>{const raw=d.raw();await writeFile(join(out,name),raw,{flag:'wx'});return digest(raw)}
function fight(floor){
 const q=get().beginInk(plan,floor);assert(q&&get().launchInk(q),'fight '+floor)
 const r=E.runInkDuel(q);assert(get().settleInk(q,r));return {floor,won:r.won,reason:r.reason,ticks:r.ticks}
}
const originBy=uid=>E.readLifetime(get()).items.find(x=>x.id===uid)
assert(fight(23).won)
const origin=E.readLifetime(get()).items.find(x=>x.species===g&&x.phase==='body');assert(origin)
for(const id of [...get().inheritedRelicIds])get().toggleInheritedRelic(id)
tx({type:'life',action:{kind:'carry',id:origin.id}})
assert(get().inheritedRelicIds.includes(g));const before=await save('before-rebirth.json',disk)
assert(get().performReincarnation());assert(get().pendingDestinyChoices.length);get().chooseDestiny(get().pendingDestinyChoices[0])
const startLife=get().reincarnationCount;assert(originBy(origin.id)?.carryWitness)
log.push({event:'rebirth',before,life:startLife,original:origin.id,phase:originBy(origin.id).phase})
get().manualMeditate();const witness5=[]
function scene(){if(get().realmCelebration)get().dismissRealmCelebration();if(get().pendingOfflineSummary)get().dismissOfflineSummary()}
function prepare(){scene();for(const m of R.affordableMeridians(get()))if(m.id!=='mingmen'||get().realmIndex>=2)get().unlockMeridian(m.id);
 for(let i=0;i<3;i++){get().attemptBreakthrough();scene()}}
for(let i=0;i<32&&get().bestTowerWave<23;i++){
 const a=get(),end=now+7200000;const z=R.resumeCultivation(a,end);now=end;disk=mount(E.serializeSave(z,end));prepare()
 if(!get().towerAuto.enabled)get().toggleTowerAuto()
 if(!get().unlockedSystems.includes('combat'))continue
 // Only personally clear doors at or below 22. Crossing 23 is the idle path.
 if(get().bestTowerWave<22){const floor=get().bestTowerWave+1;const outcome=fight(floor);witness5.push(outcome)}
}
const reached=get().bestTowerWave;log.push({event:'earned-second-life',realm:get().realmIndex,reached,days:(now-JSON.parse(source).lastSavedAt)/864e5,hands:witness5})
if(reached<23){
 await writeFile(join(out,'diagnostic.json'),JSON.stringify(log,null,2));throw Error('natural second life did not cross 23 within time budget')
}
const carry=originBy(origin.id);assert.equal(carry.phase,'projection');const pre=await save('awaiting-23.json',disk)
assert.equal(R.readRecovery27(get(),23,g).status,'recoverable')
const carriedBytes=disk.raw(),full=JSON.parse(carriedBytes),ledger=full.relicLifetime;
while(ledger.items.length<512)ledger.items.push({...ledger.items[0],id:'capacity-'+ledger.items.length,holder:null,phase:'absent',journal:undefined,carryWitness:undefined})
const fullBytes=JSON.stringify(full);assert(E.parseSave(fullBytes));const limited=mount(fullBytes);
const capacity=R.readHuntCapacity27(get(),23);assert.deepEqual(capacity,{used:512,required:0,free:0,reserved:0,canAccept:true});
const atLimit=fight(23);assert(atLimit.won);assert.equal(originBy(origin.id).phase,'body');assert.equal(get().relicLifetime.items.length,512);
log.push({event:'redeemed-at-full-capacity',capacity,original:origin.id,row:atLimit,after:await save('full-redeemed-23.json',limited)});
disk=mount(carriedBytes);
const row=fight(23);assert(row.won);assert.equal(originBy(origin.id).phase,'body')
assert.equal(E.readLifetime(get()).items.filter(x=>x.species===g).length,1)
assert(originBy(origin.id).journal.some(r=>r[0]==='redeem'&&r[1]===startLife+1))
log.push({event:'redeemed-same-id',before:pre,after:await save('redeemed-23.json',disk),original:origin.id,origin:originBy(origin.id).source,row})
const paid=disk.raw(),legacy=JSON.parse(paid),body=legacy.relicLifetime.items.find(x=>x.id===origin.id)
body.phase='absent';body.holder=null;body.journal=body.journal.filter(x=>x[0]!=='redeem')
legacy.relicLifetime.awardReceipts=Array.from({length:256},(_,i)=>'later:'+i)
legacy.ownedRelics=legacy.ownedRelics.filter(x=>x!==g);if(legacy.lives?.finds)delete legacy.lives.finds[g]
for(const [slot,id] of Object.entries(legacy.relicLifetime.slots))if(id===body.id){delete legacy.relicLifetime.slots[slot];legacy.equippedBySlot[slot]=null}
legacy.equippedRelics=legacy.equippedRelics.filter(x=>x!==g)
disk=mount(JSON.stringify(legacy));const status=R.readRecovery27(get(),23,g).status;assert(['paid','unproven'].includes(status))
assert(fight(23).won);assert(!get().ownedRelics.includes(g));log.push({event:'evicted-redemption-and-disposed',status,original:origin.id,reissue:0})
await writeFile(join(out,'result.json'),JSON.stringify({source:digest(source),log},null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify(log.map(x=>[x.event,x.reached??x.phase??x.status??x.original])))
