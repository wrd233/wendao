/** Active-player extension of real old-sword saves. Advance only by a Store-accepted win.
 * Propose the NEXT floor, never falsify unlocked floors/pressure/origins/realm or enemy. */
import assert from 'node:assert/strict';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {E,read,put,hash,wood,item,held,plan,play,roster,get,mount,tx,families} from './engine.mjs';
export const frontierSpec={id:'r2-real-frontier',reason:'Round-one open-floor attention produced 18000/18000 old wins. Move to each genuine failing frontier, not a stronger invented opponent.',entry:'each of the 24 preregistered V27B keep worlds: start from the latest legally bound, worn bamboo of historical F31. No fabricated item, stat, money, herb, unlocked tier, or scorable death. Play chosen-entry auto A and auto B in isolation; try each next frontier through first defeat or real floor cap; save complete V21 BEFORE that fight and order ahead of alternatives.',policy:'no pills purchased, no unrecorded elapsed hours and no external resources. Old progression gains from intervening Store victories retained. Actual first-frontier gains with birthday, UID & source independently recorded. Near-loss selection is conditional, not a rate of ordinary user play.'};
export function frontier(out){
 const c=read(join(out,'cohort.json')).cohort,primary=new Map();for(const a of c){if(!primary.has(a.seed)||a.best===31&&a.why==='after:tower')primary.set(a.seed,a);}assert.equal(primary.size,24);
 const upper=[],raw=(sha)=>JSON.stringify(read(join(out,'input',sha+'.json.gz')));const cache=new Map();put(join(out,'frontier-protocol.json'),frontierSpec);
 for(const [seed,base] of primary)for(const p of [0,4]){
  const start=raw(base.sha);assert.equal(hash(start),base.sha);const disk=mount(start,seed);
  const newGains=new Map(),rows=[];for(let n=0;n<128;n++){const s=get(),floor=s.bestTowerWave+1;
   if(!E.openInkFloor(s,floor)){rows.push({floor,blocked:'real-floor-cap'});break;}const before=disk(),beforeHash=hash(before),g0=new Set(E.readLifetime(s).items.map(o=>o.id));const o=s.beginInk(plan(p),floor,'chosen');assert(o&&s.launchInk(o));const result=E.runInkDuel(o);
   assert(get().settleInk(o,result));assert(!get().settleInk(o,result));const after=disk();const births=E.readLifetime(get()).items.filter(o=>!g0.has(o.id));
   for(const birth of births)if(held(birth)&&birth.source.startsWith('tower:')&&families.includes(birth.species.slice(6))){
    const afterHash=hash(after);put(join(out,'input',afterHash+'.json.gz'),after);
    newGains.set(birth.id,{id:birth.id,species:birth.species,src:birth.source,facet:birth.aspect27??0,innate:birth.innate,after:afterHash});
   }
   rows.push({floor,old:s.bestTowerWave,after:get().bestTowerWave,opening:hash(o),result:hash(result),roster:roster(o),reason:result.reason,ticks:result.ticks,hp:result.hp,enemyHp:result.enemyHp,before:beforeHash,latest:hash(after),births:births.map(x=>[x.id,x.species,x.source,x.aspect27??0])});
   if(!result.won){put(join(out,'input',beforeHash+'.json.gz'),before);const eligible=[...new Map([...base.eligible,...newGains.values()].map(o=>[o.id,o])).values()].filter(x=>{const opts=E.readTreasureChoices27(s,{sourceId:x.id,keeperId:wood}).equip;return held(item(s,x.id))&&opts.ok&&opts.action});
    assert(eligible.length>0&&s.bestTowerWave+1===floor);upper.push({...base,sha:beforeHash,why:'official-first-loss',best:s.bestTowerWave,realm:s.realmIndex,parent:base.sha,stair:p,payouts:rows.length-1,eligible});break; }
  }put(join(out,'ascent',seed+'-'+p+'.json.gz'),{base,seed,p,rows});
 }
 assert(upper.length>0);put(join(out,'upper.json'),upper);console.log('formal failing frontiers',upper.length,'worlds',primary.size,'floors',Array.from(new Set(upper.map(x=>x.best+1))).sort((a,b)=>a-b));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)frontier(resolve(process.argv[2]));
