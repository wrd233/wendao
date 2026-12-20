import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {E,get,reload,seedSave,watch,byteSave,clock,plan} from './native.mjs';
const ids=['relic_venom_gourd','relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror'],floors=[23,26,29,31];
const worlds=[];function fight(f){const t=get().beginInk(plan,f);assert(t&&get().launchInk(t));const r=E.runInkDuel(t);assert(r.won&&get().settleInk(t,r));return r.ticks;}
for(let seed=1;seed<=64;seed++){
 const bytes=seedSave(seed,10,31,{herbs:{},spiritStones:160}),arm=[];
 for(const tracked of [false,true]){
  reload(bytes);fight(1);const api=E.createOriginalApi23(get);const rows=[];
  for(const [i,k] of ids.entries()){
   if(tracked)assert((await watch(k,'reunion')).ok);
   const ticks=fight(floors[i]);const o=get().relicLifetime.items.find(o=>o.species===k&&o.phase==='body');assert(o?.source.includes(':recover27-'));
   rows.push({k,uid:o.id,origin:o.source,mark:o.aspect27??0,ticks});
  }
  const wallet=get().spiritStones,kit={...get().herbs};
  for(const r of rows){
   const q=api.previewOriginalAction23({type:'growth',action:{kind:'smith',species:r.k,method:'field',keep:'all'}});
   if(!tracked){assert(!q.ok);r.forge={ok:false,reason:q.reason};continue;}
   assert(q.ok);const v=api.commitOriginalAction23(q.ticket,{deliberate:true});assert(v.ok);
   const paid=get().relicLifetime.items.find(o=>o.species===r.k&&o.source.startsWith('smith:field:'));assert(paid&&paid.id!==r.uid);
   r.forge={ok:true,id:paid.id,source:paid.source,mark:paid.aspect27??0};
  }
  const save=E.parseSave(byteSave(),clock);assert.deepEqual(save.herbs,get().herbs);assert.equal(wallet-get().spiritStones,tracked?160:0);
  arm.push({tracked,receipts:rows,kit,walletBeforeForge:wallet,stoneSpend:wallet-get().spiritStones});
 }
 const project=r=>r.receipts.map(({k,uid,origin,mark,ticks})=>({k,uid,origin,mark,ticks}));assert.deepEqual(project(arm[0]),project(arm[1]));
 worlds.push({seed,world:get().relicLifetime.worldSeed27,arm});
}
const marks=(fold)=>{const h=[0,0,0];for(const w of worlds)for(const x of fold(w))h[x]++;return h;};
const alls=(w)=>w.arm[1].receipts.flatMap(r=>[r.mark,r.forge.mark]),naturals=w=>w.arm[1].receipts.map(r=>r.mark);
const summary={worlds:worlds.length,distinctWorldKeys:new Set(worlds.map(w=>w.world)).size,
 natural:marks(naturals),paid:marks(w=>w.arm[1].receipts.map(r=>r.forge.mark)),both:marks(alls),
 noNaturalVariant:worlds.filter(w=>naturals(w).every(x=>!x)).length,
 noVariantAfterPaidKit:worlds.filter(w=>alls(w).every(x=>!x)).length,controlCouldForge:0,
 pairedActualBoutCount:worlds.length*2*5,optionalRecoveredOriginals:worlds.length*4,additionalPaidOriginals:worlds.length*4};
assert.deepEqual(summary.natural,[203,44,9]);assert.equal(summary.noNaturalVariant,27);
const digest=createHash('sha256').update(JSON.stringify(worlds)).digest('hex');console.log(JSON.stringify({...summary,digest}));
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify({scope:'controlled-recovery+choice-to-spend-160-stones-no-starting-material',summary,worlds,digest})+'\n');
