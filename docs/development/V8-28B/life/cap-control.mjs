/** Prespecified rescue of a policy mistake, separate from the 90-day denominator.
 * Select the first long world, all four policies and both builds regardless of their outcome. */
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {gzipSync,gunzipSync} from 'node:zlib';import {long,policies,wood} from './design.mjs';import {native} from './audit.mjs';
const [mode,rootRaw,v]=process.argv.slice(2),root=resolve(rootRaw),seed=long[0];assert(['--ready','--full','--check'].includes(mode)&&['base','candidate'].includes(v));
const hash=x=>createHash('sha256').update(x).digest('hex'),out=join(root,'cap-control',v);mkdirSync(out,{recursive:true});
let clock=0,rng=seed;const db=new Map(),store={getItem:k=>db.get(k)??null,setItem:(k,x)=>db.set(k,x),removeItem:k=>db.delete(k)};Date.now=()=>clock;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
const g=await native(root,v);globalThis.localStorage=store;globalThis.window.localStorage=store;const get=g.store.getState,plan={form:'sword',stance:'A',auto:true};
const clean=()=>{const s=get();if(s.tribulationResult)s.dismissTribulationResult();if(s.realmCelebration)get().dismissRealmCelebration();if(s.ascensionResult)get().dismissAscensionResult();};
function load(bytes){const state=JSON.parse(bytes);clock=state.lastSavedAt;rng=seed;db.clear();db.set(g.SAVE_KEY,bytes);const q=g.saveSession.load();assert.equal(q.saveStatus,'ready');g.store.setState({...q.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready'});clean();rng=seed;return get();}
function play(floor){const run=new g.TowerRun(get),ticket=run.enter(plan,floor);
 if(!ticket){run.leave();return {floor,accepted:false};}assert(run.launch(ticket));const r=g.runInkDuel(ticket.setup);
 let dt=Math.round(r.ticks*1000/120);while(dt>0){const m=Math.min(dt,1000);dt-=m;clock+=m;get().tick(m/1000);}
 const done=run.settle(ticket,r,{auto:true,hold:false});assert(done&&done.phase!=='blocked'&&run.leave(done));
 return {floor,accepted:true,won:!!r.won,ticks:r.ticks,left:r.hp,enemyHp:r.enemyHp,after:g.readLifetime(get()).slots.weapon??null};}
for(const policy of policies){const scenario=seed+'-'+policy,ev=join(root,v,scenario,'events.json.gz'),destination=join(out,scenario+'.json.gz');
 if(mode==='--ready'&&!existsSync(ev))continue;const origin=gunzipSync(readFileSync(join(root,v,scenario,'terminal.v21.json.gz'))),r=JSON.parse(gunzipSync(readFileSync(ev)));
 assert(r.seed===seed&&r.policy===policy&&r.days===90&&r.version===v);
 const actual=hash(origin),e=r.snapshots.find(s=>s.label==='terminal');assert.equal(actual,e.sha);const p=JSON.parse(origin),source=p.lastSavedAt;
 const canFork=p.realmIndex===11&&p.reincarnationCount+1<3&&p.bestTowerWave>=101;
 if(mode!=='--check'&&!existsSync(destination)){const info={classification:'day90-first-long-world-policy-horizon-control',v,seed,policy,source:actual,eligible:canFork,realm:p.realmIndex,life:p.reincarnationCount+1,highest:p.bestTowerWave,refusedEvents:r.ledger.filter(x=>x[2]==='fight-refused').length,choices:[]};
  if(canFork){load(origin.toString());const ledge=get().bestTowerWave;
   const initial=hash(g.serializeSave(get(),clock)),high=play(ledge+1);info.next=high;info.rejectedUnchanged=!high.accepted&&initial===hash(g.serializeSave(get(),clock));
   for(const arm of ['real-highest-then-return','direct-rebirth']){load(origin.toString());const before=get(),prior=g.readLifetime(before).items.find(z=>z.id===wood);
    const battle=arm==='real-highest-then-return'?play(ledge):null;clean();
    const chosen=arm==='direct-rebirth'||(battle?.accepted&&battle.won);
    const accepted=chosen?get().beginMortalEpoch():false;const row={arm,battle,chosen,accepted,oldBefore:prior?.phase??null};
    if(accepted){assert.equal(get().reincarnationCount,before.reincarnationCount+1);const pick=get().pendingDestinyChoices[0];assert(pick);const pending=get();const selected=get().chooseDestiny(pick);assert(selected!==false&&get()!==pending&&get().pendingDestinyChoices.length===0);const f1=play(1);assert(f1.accepted);
     const save=g.serializeSave(get(),clock),read=g.parseSave(save,clock);assert(read&&read.reincarnationCount===before.reincarnationCount+1);
     const reloaded=g.saveSession.load();assert.equal(reloaded.saveStatus,'ready');assert.equal(reloaded.state.reincarnationCount,read.reincarnationCount);
     Object.assign(row,{nextLife:read.reincarnationCount+1,choice:pick,f1,archive:hash(save),oldAfter:g.readLifetime(read).items.find(z=>z.id===wood)?.phase??null});
     writeFileSync(join(out,scenario+'-'+arm+'.v21.json.gz'),gzipSync(save,{level:4}));
    }info.choices.push(row);
   }
  }writeFileSync(destination,gzipSync(JSON.stringify(info),{level:6}));
 }
 const z=JSON.parse(gunzipSync(readFileSync(destination)));assert(z.source===actual&&z.seed===seed&&z.policy===policy&&z.v===v&&z.eligible===canFork);
 if(z.eligible){assert(z.choices.length===2);assert(z.next.floor===p.bestTowerWave+1);if(!z.next.accepted)assert(z.rejectedUnchanged);for(const a of z.choices){
   assert(a.arm==='direct-rebirth'?a.battle===null:a.battle.floor===p.bestTowerWave);if(a.accepted){const b=gunzipSync(readFileSync(join(out,scenario+'-'+a.arm+'.v21.json.gz'))),s=JSON.parse(b);assert.equal(hash(b),a.archive);assert(g.parseSave(b.toString(),s.lastSavedAt));assert(a.chosen&&a.nextLife===s.reincarnationCount+1&&a.nextLife===z.life+1&&a.f1.accepted&&a.f1.floor===1);}
  }} console.log(JSON.stringify({v,seed,policy,eligible:z.eligible,refusals:z.refusedEvents,requested:z.next?.floor,real:z.choices.map(a=>[a.arm,a.battle?.won??null,a.nextLife??null,a.f1?.won??null])}));
}
