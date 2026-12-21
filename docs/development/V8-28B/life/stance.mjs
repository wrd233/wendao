// Matched, real-store day-seven branches; a response to the natural commuter's A-only input bias.
// Choose opponent from the unmodified save before inspecting any items. No failed branch is discarded.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {gunzipSync,gzipSync} from 'node:zlib';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';
import {short,long} from './design.mjs';
const [binary,root,where,v,...wanted]=process.argv.slice(2),seeds=wanted.length?wanted.map(Number):[...short,...long];
assert(['base','candidate'].includes(v)&&new Set(seeds).size===seeds.length&&seeds.every(n=>short.includes(n)||long.includes(n)));const out=resolve(where);mkdirSync(out,{recursive:true});
const h=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
let now=0,rng=17;Date.now=()=>now;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
const db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
globalThis.localStorage=storage;globalThis.window={localStorage:storage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
const g=await import(pathToFileURL(resolve(binary)));g.inkSynth.enabled=false;const get=g.store.getState;
const held=o=>o.phase==='body'&&o.owner==='self'&&o.holder==='self';
const metric=x=>[!!x.won,x.ticks,x.hp,x.enemyHp,x.reason];
function load(raw,seed,time){now=time;rng=seed;db.clear();db.set(g.SAVE_KEY,raw);
 const data=g.saveSession.load();assert.equal(data.saveStatus,'ready');
 g.store.setState({...data.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready'});
 if(get().tribulationResult)get().dismissTribulationResult();if(get().realmCelebration)get().dismissRealmCelebration();if(get().ascensionResult)get().dismissAscensionResult();rng=seed;
 return get();}
for(const seed of seeds)for(const policy of ['balance','hunt']){
 const raw=gunzipSync(readFileSync(join(root,seed+'-'+policy,'day-7.v21.json.gz'))).toString(),s0=JSON.parse(raw),source=h(raw),start=s0.lastSavedAt;
 const s=load(raw,seed,start),floor=Math.min(100,s.bestTowerWave+1),b=g.readLifetime(s),keeper=b.slots.weapon,seats=new Set(Object.values(b.slots)),seen=new Set();
 // All actual marked species/aspect types represented by their first self-held, unworn UID in native acquisition order. No best-of reroll.
 const eligible=b.items.filter(o=>{if(!held(o)||!o.aspect27||seats.has(o.id))return false;const k=o.species+'/'+o.aspect27;if(seen.has(k))return false;seen.add(k);return true;});
 const rows=[],freshHost=()=>load(raw,seed,start);
 for(const o of eligible){
  const pick={sourceId:o.id,keeperId:keeper};for(const stance of ['A','B']){
   const s=freshHost(),plan={form:'sword',stance,auto:true},p={id:o.id,species:o.species,origin:o.source,aspect:o.aspect27,stance};const prep=g.tryTreasureChoice27(s,pick,'equip',{floor,plan,tape:[]});
   assert.equal(h(g.serializeSave(get(),start)),h(g.serializeSave(s,start)),'preview changed native state');if(!prep.ok){rows.push({...p,blocked:prep.reason});continue;}
   const a=prep.trial,before=metric(a.before.result),after=metric(a.after.result),enemy=h([a.encounter.enemy,a.encounter.roster]);
   const live=[];for(const use of [false,true]){
    freshHost();const original=g.createOriginalApi23(get);
    if(use){const q=original.previewOriginalAction23({type:'life',action:{kind:'equip',id:o.id}});assert(q.ok);
      const cost=original.commitOriginalAction23(q.ticket,{deliberate:true});assert(cost.ok&&Object.values(g.readLifetime(get()).slots).includes(o.id));}
    const run=new g.TowerRun(get),ticket=run.enter(plan,floor);assert(ticket&&run.launch(ticket));
    const result=g.runInkDuel(ticket.setup),selected=use?after:before;
    assert.deepEqual(metric(result),selected,'accepted encounter must agree with unrewarded trial');
    // Mirror the battle clock used by the formal Store host, post exactly one ending and release the controller.
    let ms=Math.round(result.ticks*1000/120);while(ms>0){const dt=Math.min(1000,ms);ms-=dt;now+=dt;get().tick(dt/1000);}
    const settle=run.settle(ticket,result,{auto:true,hold:false});assert(settle&&settle.phase!=='blocked'&&run.leave(settle),'official settlement required');
    live.push({gear:use?'drop':'existing',uid:use?o.id:keeper,won:selected[0],ticks:selected[1],remainingHp:selected[2],enemyHp:selected[3],accepted:!['blocked'].includes(settle.phase),end:h(g.serializeSave(get(),now))});
   }
   rows.push({...p,enemy,before,after,live});
  }
 }
 const data={protocol:'day7-preregistered-all-marked-types:AB-independent-offshoots',v,seed,policy,source,realm:s.realmIndex,floor,eligible:eligible.map(o=>o.id),rows};
 writeFileSync(join(out,seed+'-'+policy+'.json.gz'),gzipSync(JSON.stringify(data),{level:5}));
}
