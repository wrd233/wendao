// A controlled negative experiment, not 49 naturally obtained sets of gear.
import assert from 'node:assert/strict';
import {createInitialState,serializeSave} from 'SRC/engine/saveEngine';
import {seededRandom} from 'SRC/utils/random';
import {deriveGrowthGoal25} from 'SRC/engine/journeyGuidance/growthGoals25';
import {REALMS} from 'SRC/data/realms';
import {RELICS} from 'SRC/data/relicsAndTechniques';
import {equipRelicSlot} from 'SRC/engine/gearSetEngine';
import {readLifetime} from 'SRC/engine/natalCraft/lifetime/core';
import {applyGrowth} from 'SRC/engine/natalCraft/growth';
import {makeHordeSetup} from 'SRC/engine/towerFusion';
const t=1790000000000;
Date.now=()=>t;Math.random=seededRandom(17);
const base={...createInitialState(t,seededRandom(17)),saveEpoch:1,saveStatus:'ready',spiritStones:600,relicEssence:50,
  realmIndex:8,unlockedSystems:REALMS[8].unlocksSystems};
const measures=['attack','defense','hp','speed','shield','crit','critDamage','cdr','dodge','regen','lifesteal'];
const rows=[];
for(const rel of RELICS){
 const state={...base,ownedRelics:[...new Set([...base.ownedRelics,rel.id])]},equip=equipRelicSlot(state,rel.slot,rel.id);
 assert(equip,'equip:'+rel.id);const s={...state,...equip},original=readLifetime(s).items.find(x=>x.species===rel.id);
 assert(original,'original:'+rel.id);const request={kind:'star',objectId:original.id};
 const bytes=serializeSave(s,t),upgrade=applyGrowth(s,request);assert(upgrade.ok,'funded-price:'+rel.id);
 const before=makeHordeSetup(s,s.towerInk,1).player,after=makeHordeSetup({...s,...upgrade.patch},s.towerInk,1).player;
 const delta=Object.fromEntries(measures.filter(k=>before[k]!==after[k]).map(k=>[k,[before[k],after[k]]]));
 const publicly=deriveGrowthGoal25(s,{kind:'train',objectId:original.id,method:'star',targetLevel:2,floor:1});
 if(Object.values(delta).some(([a,b])=>b>a)){
  assert.equal(publicly.primary?.action.kind,'preview-training','live-improvement:'+rel.id);
 }else {
  assert.equal(publicly.primary,null,'no-empty-proposal:'+rel.id);
  assert.equal(publicly.reason,'no-measurable-change','strict-reason:'+rel.id);
 }
 assert.equal(serializeSave(s,t),bytes,'immutable:'+rel.id);
 rows.push({id:original.id,species:rel.id,stoneCost:upgrade.receipt.cost.stones,essenceCost:upgrade.receipt.cost.essence,
    decision:publicly.reason??publicly.primary.action.kind,delta});
}
assert.equal(rows.length,49);assert.equal(rows.filter(x=>x.decision==='no-measurable-change').length,16,'opening.original.same-enemy-zero');
console.log(JSON.stringify({context:{realm:8,floor:1,seed:17,stars:[1,2],dimensions:measures,controlled:true},rows}));
