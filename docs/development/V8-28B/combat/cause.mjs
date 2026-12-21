/** Separate counterfactuals for the LOCKED natural frontier. No inventory/reward right is
 * manufactured. The off-arm removes exactly the facet of the worn UID; it cannot be submitted to Store.
 * Test two additional fixed, fully paid vanilla-bamboo geometries on the same budget and old input. */
import assert from 'node:assert/strict';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';
import {E,get,mount,snap,tx,read,put,hash,item,wood,shape,cmd,plan,play,roster,purse} from './engine.mjs';import {arms} from './stock.mjs';
const alternatives=[{...shape,trigger:'return',aim:'threat',route:'fold'},{...shape,trigger:'outward',aim:'origin',route:'crossing'}];
export function cause(out){
 put(join(out,'cause-plan.json'),{facetOff:'same actual original and worn UID, remove aspect27 only; non-player analytic control',alternatives,spend:{green_spirit_grass:1},innateThunder:0,rule:'both fixed geometric old-bamboo designs evaluated in EVERY locked natural HP-near case; not replace primary arm or add to denominators of natural frequency'});
 const L=read(join(out,'strict-lock.json.gz')),P=read(join(out,'strict-settled.json.gz')),rows=[],cache=new Map();assert.equal(L.selected.length,P.length);
 for(const [i,e] of L.selected.entries()){
  const r=P[i],key=e.sha+'/'+e.target.id;if(!cache.has(key)){
   const original=JSON.stringify(read(join(out,'input',e.sha+'.json.gz'))),f=arms(original,e.target.id,e.seed);
   const base=JSON.parse(f.raw[1]),o=base.relicLifetime.items.find(o=>o.id===e.target.id);assert.equal(o.source,e.target.src);assert.equal(o.aspect27??0,e.target.facet);delete o.aspect27;
   const off=E.parseSave(JSON.stringify(base),base.lastSavedAt),forks=[];for(const d of alternatives){mount(f.raw[0],e.seed);const cost=tx({...cmd,shape:d});assert.deepEqual(purse(get()),[f.budget[0],f.budget[1],f.budget[2]-1]);forks.push({raw:snap(),cost});}cache.set(key,{off,forks});
  }
  const {off,forks}=cache.get(key),opening=E.makeHordeSetup(off,plan(e.p),e.floor);assert.equal(roster(opening),e.roster);assert(!opening.living?.some(l=>l.objectId===r.id&&l.aspect27));const no=play(opening,e.submitted,r.id).sample;if(!r.facet)assert.equal(no.result,r.z[1].result);
  const oldPhysical=[];for(const f of forks){const d=mount(f.raw,e.seed),o=get().beginInk(plan(e.p),e.floor,'chosen');assert(o&&get().launchInk(o));assert.equal(roster(o),e.roster);const {sample,final}=play(o,e.submitted,wood);assert(get().settleInk(o,final));assert(!get().settleInk(o,final));oldPhysical.push({...sample,confirmed:hash(d()),spent:f.cost.debit.changes});}
  rows.push({i,seed:r.seed,world:r.world,floor:r.floor,id:r.id,facet:r.facet,src:r.src,species:r.species,roster:r.roster,direct:r.z[1].result,off:no,oldPhysical});
  if(rows.length%80===0)console.log('attribution confirmed',rows.length);
 }
 put(join(out,'strict-attribution.json.gz'),rows);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)cause(resolve(process.argv[2]));
