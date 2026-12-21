import assert from 'node:assert/strict';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {E,engineHash,sources,hash,put,read,get,mount,snap,tx,wood,item,check,shape,cmd,purse,families,epoch,held} from './engine.mjs';
const rule={name:'28b-recovery-combat-v1',arms:['unchanged-original','actual-worn-exact-source','actual-self-forged-keeper'],controlled:'6 x 44 floors 32..75 x 8 committed input plans; retained natural-source common/first/second in rotation; stats and admission are laboratory controls, not a probability.',natural:'Frozen 24-world V27B first life actual archival wins/defeats; create no source, wallet, realm, frontier, or battle parameter. Scan only old bamboo at or below actual unlocked frontier, select first 320 distinct physical losing openings with some real enemy HP lost and replay old/equip/shape through Store. Real held source alternatives selected after lock independent of result. Distinguish stress input from behavior in the historical natural run.',rare:'Six natural floor admissions x two growth states (0,+3 up-front) x six original boss floors (40..65) x eight input policies; analyst off removes only aspect27 and has no reward authority. Other fields and roster fixed.'};
export const policy=rule;
export function stock(out){
 put(join(out,'preregistration.json'),rule);put(join(out,'engine.json'),{id:engineHash,sources});
 const found=new Map(),worlds=[],records=[]; const plan={form:'sword',stance:'A',auto:true};
 for(let seed=1;seed<=200&&found.size<18;seed++){
  const time=epoch+53000*seed,init=E.createInitialState(time,E.seededRandom(seed));const raw=E.serializeSave({...init,realmIndex:2,spiritStones:2000,relicEssence:100,unlockedSystems:[...new Set([...init.unlockedSystems,'combat'])]},time);
  const disk=mount(raw,seed);const rows=[];for(let floor=1;floor<=31;floor++){
   const before=new Set(E.readLifetime(get()).items.map(o=>o.id)),s=get().beginInk(plan,floor,'chosen');assert(s&&get().launchInk(s),'frontier refusal '+floor);
   const r=E.runInkDuel(s);assert(r.won&&get().settleInk(s,r),'frontier settlement '+floor); rows.push({floor,opening:hash(s),result:hash(r),ticks:r.ticks,gain:E.readLifetime(get()).items.filter(o=>!before.has(o.id)).map(o=>[o.id,o.species,o.source,o.aspect27??0])});if(floor===5)tx({type:'life',action:{kind:'bind',id:wood}});
  }
  const path='frontier/'+seed+'.json.gz',last=disk();put(join(out,path),{raw:last,rows,initial:raw,seed});const b=E.readLifetime(get());worlds.push({seed,world:b.worldSeed27,path,bytes:hash(last),trace:hash(rows)});for(const f of families){
   const o=b.items.find(o=>o.species==='relic_'+f&&held(o)&&o.source.startsWith('tower:'));assert(o);
   const id=f+'/'+(o.aspect27??0);if(!found.has(id))found.set(id,{seed,path,id:o.id,src:o.source,facet:o.aspect27??0,innate:o.innate,world:b.worldSeed27,uid:o.id});
  }
 }
 assert.equal(found.size,18);assert.equal(new Set(worlds.map(w=>w.world)).size,worlds.length);put(join(out,'stock.json'),{worlds,found:Object.fromEntries(found)});
}
export function arms(raw,id,rng,{realm=null,growth=0,lab=false}={}){
 let disk=mount(raw,rng);if(lab){const s=get();disk=mount(E.serializeSave({...s,realmIndex:realm??4,bestTowerWave:99,towerPeakWave:99,battlePillSlots:[null,null],herbs:{...s.herbs,green_spirit_grass:Math.max(5,s.herbs.green_spirit_grass??0)}},Date.now()),rng);}
 const initial=get(),target=item(initial,id),keeper=item(initial,wood);assert(held(target)&&held(keeper));
 if(!Object.values(E.readLifetime(get()).slots).includes(wood))tx({type:'life',action:{kind:'equip',id:wood}});
 if(E.readLifetime(get()).contract!==wood)tx({type:'life',action:{kind:'bind',id:wood}});
 const ledger=[];for(const oid of [id,wood])for(let n=0;n<growth;n++)ledger.push(tx({type:'growth',action:{kind:'enhance',objectId:oid}}));
 const common=snap(),budget=purse(get());
 const pick={sourceId:id,keeperId:wood},choice=E.readTreasureChoices27(get(),pick).equip;check(choice,id);
 if(choice.action)ledger.push(tx(choice.action));assert(Object.values(E.readLifetime(get()).slots).includes(id));assert.deepEqual(purse(get()),budget);const direct=snap();
 mount(common,rng);const forge=tx(cmd);assert.deepEqual(purse(get()),[budget[0],budget[1],budget[2]-1]);assert.equal(item(get(),wood).installed.shape.payload,'native');assert.equal(item(get(),wood).installed.sources.length,0);const shaped=snap();return {raw:[common,direct,shaped],budget,ledger,forge,id,uid:target.id,src:target.source,facet:target.aspect27??0,species:target.species,innate:target.innate,world:E.readLifetime(get()).worldSeed27};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)stock(resolve(process.argv[2]));
