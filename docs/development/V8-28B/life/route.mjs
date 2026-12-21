import assert from 'node:assert/strict';import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';import {join,resolve} from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';import {gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {short,long,policies,daysFor,D,H,born,wood,floors} from './design.mjs';
import {makePolicy} from '../../V8-26A/lives/journey-policy.mjs';
const [binary,output,seedText,policy,version]=process.argv.slice(2),seed=Number(seedText),days=daysFor(seed),end=days*D,dir=resolve(output),bin=resolve(binary);
assert((short.includes(seed)||long.includes(seed))&&policies.includes(policy)&&['base','candidate'].includes(version));mkdirSync(dir,{recursive:true});const repo=fileURLToPath(new URL('../../../../',import.meta.url));
const sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const {openWorld}=await import(pathToFileURL(bin+'.world.mjs'));
const w=await openWorld({source:repo,binary:bin,route:policy,seed,out:dir});const {get,g}=w;
const selected=policy==='swap'?'adaptive':'traditional', oldPolicy=makePolicy(w,{route:selected,manual:false,retain:false,aim:policy==='swap'?'try-several':'old-weapon'},{arm:'ignore',phase:'tuned'});
const t=()=>w.clock().world, pages=[],drops=[],manual=[],smiths=[],trials=[],transfers=[],stages=[],war=[],oldUses=[],kept=[],history=[],snapshots=[];
const book=(s=get())=>s.relicLifetime??g.readLifetime(s),held=o=>o?.phase==='body'&&o.owner==='self'&&o.holder==='self',species=k=>Object.hasOwn(g.stocks,k);
const as=o=>o?.aspect27??0,historical=new Set(),considered=new Set(),chosen=new Set(),oldAtRisk=new Set();let initial=true,water=0,hadOldOff=false,oldWas=wood,afterRetire=false,lastPhase=null,serial=0,lastSampleDay=-1;
const wallet=s=>({stones:s.spiritStones,essence:s.relicEssence,herbs:{...s.herbs}});
function observe(s,p){
 if(s.relicLifetime===p.relicLifetime&&s.ownedRelics===p.ownedRelics&&s.equippedBySlot===p.equippedBySlot&&s.realmIndex===p.realmIndex&&s.realmSubStage===p.realmSubStage&&s.reincarnationCount===p.reincarnationCount)return;
 const b=book(s),a=book(p);water=Math.max(water,b.items.length);const phase=[s.reincarnationCount+1,s.realmIndex,s.realmSubStage].join('/');
 if(phase!==lastPhase){lastPhase=phase;stages.push([t(),...phase.split('/').map(Number)])}
 if(s.relicLifetime!==p.relicLifetime||s.ownedRelics!==p.ownedRelics){
  const prior=new Map(a.items.map(o=>[o.id,o]));for(const o of b.items){const prev=prior.get(o.id);if(!held(o)||held(prev)||!species(o.species))continue;
   const id=o.id,source=o.source,ownedBefore=!!prev;const d={at:t(),life:s.reincarnationCount+1,id,species:o.species,source,aspect:as(o),innate:o.innate,seenBefore:ownedBefore,prior:prev?.phase??null};drops.push(d);
   if(ownedBefore&&prev.phase==='projection')transfers.push({at:t(),life:d.life,kind:'recovered-same-uid',id,species:o.species,source,from:prev.phase,to:o.phase});
  }
  const before=a.items.find(o=>o.id===wood),now=b.items.find(o=>o.id===wood);
  if(now&&now.used>(before?.used??0))oldUses.push([t(),s.reincarnationCount+1,now.used,afterRetire]);
  if(before?.phase!==now?.phase)transfers.push({at:t(),life:s.reincarnationCount+1,kind:'old-phase',id:wood,from:before?.phase??null,to:now?.phase??null});
 }
 const next=b.slots.weapon??null;if(next!==oldWas){if(oldWas===wood&&next!==wood)hadOldOff=true;
   if(next===wood&&hadOldOff)afterRetire=true;transfers.push({at:t(),life:s.reincarnationCount+1,kind:'weapon-seat',from:oldWas,to:next});oldWas=next}
}
const cancelWatch=g.store.subscribe(observe);const origin=get(),terrain=origin.caveLeylines.slice(0,3).map(x=>[x.row,x.col,x.kind]),key=g.worldSeed27(origin);
stages.push([0,1,origin.realmIndex,origin.realmSubStage]);lastPhase=[1,origin.realmIndex,origin.realmSubStage].join('/');
function snapshot(label){const s=get(),b=g.readLifetime(s),o=b.items.find(x=>x.id===wood),raw=g.serializeSave(s,born(seed)+t()),seen=w.snap(label);assert.equal(sha(raw),seen.sha);const suffix=label+'.v21.json.gz';
 writeFileSync(join(dir,suffix),gzipSync(raw,{level:3}));snapshots.push({label,sha:seen.sha,file:suffix,at:t(),bytes:Buffer.byteLength(raw),ledgerBytes:Buffer.byteLength(JSON.stringify(s.relicLifetime??{})),inventory:b.items.length,held:b.items.filter(held).length,hash:sha(b.items.map(o=>[o.id,o.species,o.source,o.phase,o.holder,as(o)])),stones:s.spiritStones,essence:s.relicEssence,herbs:s.herbs,old:o&&[o.id,o.phase,o.holder,o.used,o.stars,o.enhance??0,o.quality??0],life:s.reincarnationCount+1,realm:s.realmIndex,frontier:s.bestTowerWave})}
const O=()=>get(),currentChoice=()=>book().slots.weapon;function tryEquip(id,why){
 const s=get(),o=book().items.find(x=>x.id===id),keeper=currentChoice();if(!held(o)||!keeper||keeper===id)return false;
 const floor=Math.max(1,Math.min(100,s.bestTowerWave+1)),plan={form:'sword',stance:'A',auto:true},pick={sourceId:id,keeperId:keeper};
 const native=g.readTreasureChoices27(s,pick);if(!native.equip.ok){trials.push({at:t(),id,keeper,floor,why,blocked:native.equip.reason});return false}
 const a=g.tryTreasureChoice27(s,pick,'equip',{floor,plan,tape:[]});if(!a.ok){trials.push({at:t(),id,keeper,floor,why,blocked:a.reason});return false}
 const before=a.trial.before.result,after=a.trial.after.result;
 const metric=x=>[x.won,x.ticks,x.hp,x.enemyHp,x.reason],gain=(!before.won&&after.won)||(before.won===after.won&&(after.won?after.ticks+24<before.ticks:after.enemyHp+1<before.enemyHp));
 const r={at:t(),id,keeper,floor,why,source:o.source,aspect:as(o),before:metric(before),after:metric(after),gain,equipped:false,real:false};
 trials.push(r);if(!gain)return false;
 if(!w.confirm({type:'life',action:{kind:'equip',id}}))return false;r.equipped=true;
 const idx=w.history.length;w.fight(floor,'assisted','confirmed-inventory-comparison');const actual=w.history[idx];r.real=!!actual&&actual.won===after.won&&actual.ticks===after.ticks&&actual.left===after.hp&&actual.enemyHp===after.enemyHp;assert(r.real,'confirmed same opening mismatch '+JSON.stringify({r,actual}));return true
}
function smith(method){
 const s=get(),b=book(),known=['relic_water_mirror','relic_jiuxiao_armor','relic_venom_gourd','relic_earth_seal','relic_iron_cleaver','relic_silk_sword','relic_wooden_sword'];
 // Alternate between stocked known recipes rather than always self-selecting a winning roll.
 const offset=Math.floor(t()/D)%known.length;const choices=[...known.slice(offset),...known.slice(0,offset)];
 const id=choices.find(k=>(k==='relic_wooden_sword'||s.ownedRelics.includes(k)||s.historicalRelics.includes(k))&&(s.herbs[g.ore[k]]??0)>=(method==='directed'?2:1));
 if(!id)return;const ore=g.ore[id],quoted=method==='directed'?80:40,units=method==='directed'?2:1;
 const reserve=policy==='balance'?Math.max(90,g.REALMS[s.realmIndex]?.breakthroughReq?.spiritStones??0):80;
 if(s.spiritStones-quoted<reserve){smiths.push({at:t(),held:'preserve-breakthrough',id,method,reserve,stones:s.spiritStones});return;}
 const request={type:'growth',action:{kind:'smith',species:id,method,keep:'all',...(method==='directed'?{target:g.stocks[id][1]}:{})}};
 const q=w.api.previewOriginalAction23(request);if(!q.ok){smiths.push({at:t(),id,method,held:q.reason,reserve,stones:s.spiritStones});return;}
 const res=w.api.commitOriginalAction23(q.ticket,{deliberate:true});assert(res.ok);const o=book().items.find(x=>x.id===res.receipt.target);assert(held(o));
 const after=get(),same=w.api.commitOriginalAction23(q.ticket,{deliberate:true});assert(same.duplicate&&get()===after,'duplicate payment');
 assert.equal(s.spiritStones-after.spiritStones,quoted);assert.equal(s.herbs[ore]-after.herbs[ore],units);
 smiths.push({at:t(),id:o.id,species:id,method,ore,source:o.source,aspect:as(o),from:s.spiritStones,to:after.spiritStones,units,beforeHerb:s.herbs[ore],afterHerb:after.herbs[ore],paid:quoted,serial:book().smith.n,duplicate:same.duplicate});
}
function encounter(){
 const s=get();if(policy!=='hunt'||s.realmIndex<2)return;
 const targets=floors.filter(([n])=>s.bestTowerWave+1>=n),day=Math.floor(t()/D);if(!targets.length)return;
 const [n,id]=targets[day%targets.length];const z=book().items.find(o=>o.species===id&&held(o)),manualControl=n===5&&!z&&s.bestTowerWave>=5;
 const start=w.history.length;w.fight(n,manualControl?'responsive':'assisted',z?'chosen-repeat-for-material':'chosen-first-or-recovery');
 const h=w.history[start];if(h)manual.push({at:t(),floor:n,id,before:!!z,won:h.won,ticks:h.ticks,method:h.mode,after:book().items.find(o=>o.species===id&&held(o))?.id??null,ore:g.ore[id],delta:(get().herbs[g.ore[id]]??0)-(s.herbs[g.ore[id]]??0)})
}
let progressVisit=0;
function relics(){
 const day=Math.floor(t()/D);if(day===lastSampleDay)return; lastSampleDay=day;
 if(policy==='hunt'){encounter();if(get().realmIndex>=2)for(let n=0;n<3;n++)smith(n===0?'directed':'field');}
 if(policy==='balance'&&get().realmIndex>=2&&day%3===0)smith('field');
 if(policy==='swap'||policy==='hunt'){
  // Never drop the non-weapon gear from appraisal. Revisit a previously barred grade when realm/life changes.
  const b=book(),seats=new Set(Object.values(b.slots)),eligible=o=>!considered.has(o.id)&&!considered.has([o.id,get().realmIndex,get().reincarnationCount].join('/'));
  for(const o of b.items){if(!held(o)||!as(o)||seats.has(o.id)||!eligible(o))continue;
    const scope=[o.id,get().realmIndex,get().reincarnationCount].join('/'),prior=trials.length;
    const equipped=tryEquip(o.id,'all-legal-slots-new-variant-vs-current-foe'),record=trials[prior];
    if(!record||record.blocked){considered.add(scope);continue}
    considered.add(o.id);break
  }
  if(policy==='swap'&&day%4===1&&currentChoice()!==wood&&held(book().items.find(o=>o.id===wood)))tryEquip(wood,'return-to-shelved-old-original-on-same-foe')
 }
}
const initialTime=born(seed);snapshot('fresh');
const visits=new Set([0,5*60000,15*60000,30*60000,H,2*H,4*H]);for(let p=8*H;p<end;p+=8*H)visits.add(p);
let currentLife=1;const cappedLives=days===30?2:3;
for(const at of [...visits].sort((a,b)=>a-b)){
 if(t()>at)continue;w.leave(at-t());w.clear();if(get().ascensionResult)get().dismissAscensionResult();
 if(get().realmIndex===11&&get().reincarnationCount+1<cappedLives){
   const s=get(),a=w.history.length;w.fight(Math.max(101,s.bestTowerWave+1),'assisted','witness-upper-before-return');
   const real=w.history[a];if(real?.won){const old=get().reincarnationCount;assert(w.act('return-mortal',s=>s.beginMortalEpoch()));const choice=get().pendingDestinyChoices[0];assert(choice&&w.act('choose-destiny',s=>s.chooseDestiny(choice)));assert.equal(get().reincarnationCount,old+1);w.act('buy-memory',s=>s.buyDaoUpgrade('dao_auto_meridian'));transfers.push({at:t(),kind:'mortal-epoch',life:get().reincarnationCount+1,choice,verifiedUpper:real.requested});w.clear();w.fight(1,'assisted','witness-next-life-F1');}
 }
 if(get().realmIndex!==11)oldPolicy.actVisit({limit:25,fights:3,consent:false,roomBudget:12*60000});
 relics();
 const day=Math.floor(at/D);if([1,7,14,30,60].includes(day)&&!pages.includes(day)){snapshot('day-'+day);pages.push(day);}
}
assert(t()<=end);w.leave(end-t());assert.equal(t(),end);cancelWatch();snapshot('terminal');
const s=get(),b=g.readLifetime(s),phys=b.items.filter(held),old=b.items.find(o=>o.id===wood);
const evidence={v:2,version,seed,policy,days,terrain,key,steps:w.clock(),origin:initialTime,stages,drops,smiths,manual,trials,transfers,oldUses,peak:Math.max(water,b.items.length),snapshots,
 fightRows:w.history.map(h=>[h.requested,h.tag,h.mode,h.won,h.ticks,h.left,h.enemyHp,h.enemy]), ledger:w.ledger.filter(x=>x.event!=='elapsed').map(x=>[x.worldMs,x.life,x.event,x.ok??null,x.delta,x.source]),
 end:{life:s.reincarnationCount+1,upper:s.ascensionCount,floor:s.bestTowerWave,stones:s.spiritStones,essence:s.relicEssence,herbs:s.herbs,rows:b.items.length,held:phys.length,old:old&&[old.id,old.phase,old.holder,old.used,old.stars,old.enhance??0],scars:old?.scars.map(x=>x.choice)??[],ledgerBytes:Buffer.byteLength(JSON.stringify(s.relicLifetime??{}))}};
writeFileSync(join(dir,'events.json.gz'),gzipSync(Buffer.from(JSON.stringify(evidence)),{level:3}));console.log(JSON.stringify({version,seed,policy,days,rows:b.items.length,fights:w.history.length,life:evidence.end.life,paid:smiths.filter(x=>x.paid).length,rare:drops.filter(x=>x.aspect===2).length}));
