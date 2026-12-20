// npm ci under the exact source being tested. NODE_SOURCE is never imported from a save.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join,isAbsolute} from 'node:path'
import {pathToFileURL} from 'node:url'
const args=process.argv.slice(2), opt=k=>args.includes(k)?args[args.indexOf(k)+1]:null
const source=resolve(opt('--source')??'.'), fixture=opt('--route'), out=opt('--out'), baseline=args.includes('--baseline')
assert(fixture&&isAbsolute(fixture)&&out&&isAbsolute(out)&&!out.startsWith(source+'/'),'use fresh absolute --route and --out')
await mkdir(out,{recursive:false})
const load=k=>import(pathToFileURL(join(source,k)))
const {E,get,mount,plan,wood,tx,learn,specimen26}=await load('docs/development/V8-26B/research/fixture.mjs')
const {engine}=await load('docs/development/V8-22B/combat/api.mjs')
const extra=baseline?null:await engine("export * from './src/store/hunt27/track'; export * from './src/engine/battleRewards/recovery27';")
const read=async key=>JSON.parse(await readFile(join(fixture,'checkpoint-'+key+'.json'),'utf8')).bytes
const start=await read('realm-10'),species='relic_venom_gourd', floor=23
const hash=s=>createHash('sha256').update(s).digest('hex'),rows=[]
const now=JSON.parse(start).lastSavedAt;Date.now=()=>now;Math.random=E.seededRandom(17)
const check=(v,msg)=>assert(v,msg)
function fight(f=floor,style=plan,tape=[]){
 const setup=get().beginInk(style,f,'chosen');check(setup,'legal preview');check(get().launchInk(setup),'paid opening')
 const result=E.runInkDuel(setup,tape),accepted=get().settleInk(setup,result)
 return {setup,result,accepted}
}
function held(s,id=species){return E.readLifetime(s).items.filter(o=>o.species===id&&o.phase==='body'&&o.holder==='self')}
function snap(){
 const s=get();return {stones:s.spiritStones,essence:s.relicEssence,dao:s.daoEssence,herbs:s.herbs,best:s.bestTowerWave,
   floorRewards:s.towerRewardWave,main:s.mainQuest,collected:s.collectedTowerMilestones??null,tokens:s.immortalSeekTokens,
   owned:s.ownedRelics,pills:s.pills,originals:held(s).map(o=>[o.id,o.source]),bouts:s.towerInk.bouts}
}
async function save(name,bytes){await writeFile(join(out,name),bytes,{flag:'wx'});return {path:name,sha256:hash(bytes)}}
async function done(){
 if(args.includes('--negative')){
   const first=rows.find(r=>r.id==='first');assert(first,'negative requires candidate');
   const file=JSON.parse(await readFile(join(out,first.save.path),'utf8'));
   const received=file.relicLifetime.items.find(x=>x.id===first.object);
   assert.equal(received?.source,first.origin+':substitution','first.origin mismatch');
 }
 await writeFile(join(out,'first.json'),JSON.stringify({baseline,seed:17,source:hash(start),rows},null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(rows.map(x=>x.id)))}
if(baseline){
 for(const [f,id] of [[23,species],[26,'relic_earth_seal'],[29,'relic_jiuxiao_armor'],[31,'relic_water_mirror']]){
   const d=mount(start),n=held(get(),id).length,{result,accepted}=fight(f);check(accepted&&result.won,'baseline true win');assert.equal(held(get(),id).length,n)
   rows.push({id:'miss-'+f,ticks:result.ticks,reason:result.reason,objects:n,save:await save('base-'+f+'.json',d.raw())})
 }
 await done()
}else{
 let disk=mount(start),ac=new AbortController(),track=extra.createHuntTracker27(get,{signal:ac.signal,subscribe:E.store.subscribe})
 assert.equal(extra.readRecovery27(get(),floor,species).status,'recoverable');assert(track.track(species));assert.equal(track.read().primary.floor,23)
 const visit=track.begin(plan);check(visit&&visit.launch(),'tracking to real battle')
 const opening=snap(),result=E.runInkDuel(visit.setup);assert(result.won)
 const settled=visit.settle(result);check(settled,'accepted');assert.equal(visit.settle(result),null)
 const [o]=held(get());assert(o&&o.source==='tower:23:0:0:tower:23:recover27-relic_venom_gourd:0')
 const post=snap();for(const field of ['stones','essence','dao','herbs','best','floorRewards','main','tokens','pills'])assert.deepEqual(post[field],opening[field],field+' was improperly paid twice')
 const paidBytes=disk.raw();ac.abort();disk=mount(paidBytes);assert.deepEqual(held(get()).map(q=>q.id),[o.id]);assert.equal(extra.readRecovery27(get(),23,species).status,'held')
 rows.push({id:'first',floor,before:opening,after:post,ticks:result.ticks,object:o.id,origin:o.source,receipt:settled.receipt,save:await save('first-v21.json',paidBytes)})
 const study=E.readStudy26(get(),wood,o.id);assert.equal(study.source.canLearn,true);const balance=[get().spiritStones,get().relicEssence]
 tx(learn(o.id));assert.deepEqual([balance[0]-get().spiritStones,balance[1]-get().relicEssence],[48,4])
 const slot=E.RELIC_MAP[species].slot;assert(get().equipRelicSlot(slot,species));assert.equal(get().relicLifetime.slots[slot],o.id)
 assert(get().equipRelicSlot(slot,null));assert.notEqual(get().relicLifetime.slots[slot],o.id)
 const repeat=fight();assert(repeat.accepted&&repeat.result.won);assert.equal(held(get()).length,1)
 disk=mount(disk.raw());assert.equal(held(get())[0].id,o.id)
 rows.push({id:'study-equip-repeat',paid:[48,4],slot,ticks:repeat.result.ticks,save:await save('rematch-v21.json',disk.raw())})
 disk=mount(start);let s=get().beginInk(plan,floor);assert(s&&get().launchInk(s));const legal=E.runInkDuel(s);get().leaveInk(s);assert(!get().settleInk(s,legal));assert.equal(held(get()).length,0)
 rows.push({id:'left',bouts:get().towerInk.bouts})
 disk=mount(start);s=get().beginInk(plan,floor);assert(s&&get().launchInk(s));const old=E.runInkDuel(s);disk=mount(start);assert(!get().settleInk(s,old));assert.equal(held(get()).length,0);rows.push({id:'stale-epoch'})
 disk=mount(start);s=get().beginInk(plan,floor);assert(s&&get().launchInk(s));const authorized=E.runInkDuel(s),saved=disk.raw();const observed=[]
 const unsub=E.store.subscribe(x=>observed.push(x.ownedRelics.includes(species)));disk.breakDisk();assert(!get().settleInk(s,authorized));unsub()
 assert.equal(held(get()).length,0);assert.equal(disk.raw(),saved);assert(!observed.includes(true),'transient unwritten original')
 rows.push({id:'write-failure',published:false,saved:hash(saved),bouts:get().towerInk.bouts})
 // Capacity fixtures add unrelated absent originals; they do not invent the target, history, stat or win.
 for(const n of [511,512]){
   const z=JSON.parse(start),book=z.relicLifetime,stock=book.items[0];while(book.items.length<n){book.items.push({...stock,id:'probe-'+book.items.length,holder:null,phase:'absent',scars:[],journal:undefined});}
   const v=JSON.stringify(z);assert(E.parseSave(v),'capacity fixture invalid');disk=mount(v);s=get().beginInk(plan,floor);assert(s&&get().launchInk(s));const before=disk.raw(),r=E.runInkDuel(s);assert(r.won)
   assert.equal(get().settleInk(s,r),n===511);assert.equal(get().relicLifetime.items.length,512);assert.equal(held(get()).length,n===511?1:0)
   if(n===512)assert.equal(disk.raw(),before);rows.push({id:'capacity-'+n,actual:get().relicLifetime.items.length,originals:held(get()).length})
 }
 // The old exact extra from the 23rd vault cannot finance another original.
 const path=specimen26();disk=mount(path.all);const previous=held(get())[0];
 assert(previous&&previous.source.startsWith('tower:23:'));assert(fight().accepted);assert.equal(held(get())[0].id,previous.id);assert.equal(held(get()).length,1)
 rows.push({id:'received-original-frontier',object:previous.id,origin:previous.source,reissue:0})
 const legacy=JSON.parse(path.all);delete legacy.relicLifetime;legacy.ownedRelics=legacy.ownedRelics.filter(x=>x!==species);delete legacy.lives.finds?.[species];disk=mount(JSON.stringify(legacy));
 assert.equal(extra.readRecovery27(get(),23,species).status,'unproven');assert(fight().accepted);assert.equal(held(get()).length,0);rows.push({id:'legacy-ambiguous-sold',reissue:0})
 const same=JSON.parse(paidBytes);same.relicLifetime.awardReceipts=Array.from({length:256},(_,i)=>'other:'+i)
 const gone=same.relicLifetime.items.find(x=>x.id===o.id);gone.phase='absent';gone.holder=null;same.ownedRelics=same.ownedRelics.filter(x=>x!==species)
 disk=mount(JSON.stringify(same));assert.equal(extra.readRecovery27(get(),23,species).status,'paid');assert(fight().accepted);assert.equal(held(get()).length,0);rows.push({id:'256-evicted-sold',retainedObject:o.id})
 await done()
}
