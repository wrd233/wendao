// Non-default, true acquisition→investment→later choice under the existing forge, field, kiln and clone rules.
import assert from 'node:assert/strict';
import {hosted,owner} from './hunt-probe.mjs';
const plan={form:'sword',stance:'A',auto:true};
export async function economicChains(m){
 const h=hosted(m),{get,reset,tick,away,v21}=h,rows=[];
 function fight(floor){const x=get().beginInk(plan,floor);assert(x&&get().launchInk(x),'chain.offer.'+floor);const r=m.runInkDuel(x);
   assert(get().settleInk(x,r),'chain.native-combat');const info={won:r.won,ticks:r.ticks,hp:r.hp,enemyHp:r.enemyHp,attack:x.player.attack};
   get().leaveInk(x);return info;}
 function obtain(action){
   const q=m.previewOriginalAction23(action);assert(q.ok,'native-'+(q.reason??''));const r=m.commitOriginalAction23(q.ticket,{deliberate:true});
   assert(r.ok&&!r.duplicate,'native payment');return {r,q};}
 function build(species,trait){
   const s=get(),herbs={...s.herbs},stones=s.spiritStones;
   const {r}=obtain({type:'growth',action:{kind:'smith',method:'directed',species,target:trait,keep:'all'}});
   const id=r.receipt.target;assert(id);const a=get();assert.equal(stones-a.spiritStones,r.receipt.cost.stones);
   for(const [k,n] of Object.entries(r.receipt.cost.herbs))assert.equal((herbs[k]??0)-(a.herbs[k]??0),n);
   const o=m.readLifetime(a).items.find(x=>x.id===id);
   assert(o&&o.species===species&&o.owner==='self'&&o.holder==='self');
   return {id,cost:r.receipt.cost,species,source:o.source,requestedTrait:trait,actualInnate:o.innate??null};}
 function wear(id){obtain({type:'life',action:{kind:'equip',id}});assert(Object.values(m.readLifetime(get()).slots).includes(id));}
 Math.random=m.seededRandom(17);const init=m.createInitialState(1790000000000,m.seededRandom(17));reset(init);for(let f=1;f<=6;f++)assert(fight(f).won);
 const earned=v21().s,oldWood=m.readLifetime(get()).slots.weapon;
 // Use actual young-world stock and cash. Only realm/previous-door access below is a constructed comparison.
 reset({...earned,realmIndex:2,unlockedSystems:m.REALMS[2].unlocksSystems,bestTowerWave:10,towerPeakWave:10});
 assert(get().setSuppression(10));tick(225);const pre=get().herbs.crimson_ginseng??0;
 const token=m.openHunt26(get,10,plan,owner(m));assert(token&&token.launch());const res=m.runInkDuel(token.setup);
 const gained=token.settle(res);assert(gained.battle&&gained.harvest,'chain.hunt-iron');
 const iron=build('relic_iron_cleaver','anvil'),prior=m.makeHordeSetup(get(),plan,10),old=fight(10);
 wear(iron.id);const after=fight(10),restored=v21().s;assert.equal(m.readLifetime(restored).slots.weapon,iron.id);
 rows.push({case:'field→same-species-original→optional-refight',ok:true,initial:'real fresh 1–6; controlled gate at realm2/floor10; no extra purse or herbs',
  pre,secured:gained.harvest.count,iron,oldId:oldWood,old:old,after,stageAttackBefore:prior.player.attack,forgone:gained.harvest.forgone,
  nextOptions:{keep:true,restoreOld:!!m.readLifetime(restored).items.find(o=>o.id===oldWood&&o.owner==='self')}});
 // Physically harvested green grass becomes old-fashioned pills; a late practitioner can turn only surplus into training.
 reset({...earned,realmIndex:6,unlockedSystems:m.REALMS[6].unlocksSystems,towerAuto:{...earned.towerAuto,enabled:false}});
 const financed=[];for(let floor=7;floor<=10;floor++){const r=fight(floor);assert(r.won,'chain.funds');financed.push({floor,stones:get().spiritStones});}
 const plots=[];for(const [r,c,id] of [[2,2,'herb_plot'],[2,3,'herb_plot'],[3,2,'pill_furnace_node']]){
   assert(get().placeCaveBuilding(r,c,id),'chain.build.'+id);plots.push({row:r,col:c,id});}
 const summary=away(8*3600);assert(summary,'chain.true-return');const pid='qi_gathering_pill',prePills=get().pills[pid]??0;
 assert(prePills>20,'chain.harvestable-surplus:'+prePills);
 const march=[];while(get().bestTowerWave<34){const floor=get().bestTowerWave+1,r=fight(floor);march.push([floor,r.won]);if(!r.won)break;}
 const challenge=get().bestTowerWave+1,fork=v21().s;reset(fork);const before=get(),setup0=m.makeHordeSetup(before,plan,challenge),fight0=fight(challenge);reset(fork);
 get().refineBasePills(pid);const trained=get(),setup1=m.makeHordeSetup(trained,plan,challenge);get().refineBasePills(pid);assert.equal(get().bodyTemperExp,trained.bodyTemperExp);const fight1=fight(challenge);
 assert.equal(trained.pills[pid],20);assert(trained.bodyTemperExp>before.bodyTemperExp);const cores=v21();
 rows.push({case:'early-green→overnight-pills→late-training',ok:true,initial:'same native sixth-door inventory; realm gate 6 for existing late outlet; three actual paid constructions after clearing 7–10',plots,financed,
   harvest:summary.herbsHarvested,pillsMade:summary.pillsCrafted,prePills,march,challenge,kept:trained.pills[pid],bodyGain:trained.bodyTemperExp-before.bodyTemperExp,
   setups:[setup0.player.attack,setup1.player.attack],sameEnemy:[fight0,fight1],reload:cores.sha,nextOptions:{saveTwenty:trained.pills[pid]===20,refineAgain:false}});
 // Travel salary is earned, never a made-up grant; exchange the existing alternative pack, not a second free parcel.
 const tail={...earned,realmIndex:5,unlockedSystems:m.REALMS[5].unlocksSystems};
 reset(tail);get().assignCloneJob(0,'travel');assert.equal(get().clones.slots[0].job,'travel');const trip=away(6*3600);assert(trip);
 const inputs=[];while((get().herbs.green_spirit_grass??0)>=2){const smith=m.previewOriginalAction23({type:'growth',action:{kind:'smith',species:'relic_wooden_sword',method:'directed',target:'twin',keep:'all'}});if(!smith.ok)break;
   const pay=m.commitOriginalAction23(smith.ticket,{deliberate:true});assert(pay.ok);inputs.push(pay.receipt.cost);}
 const action={kind:'smith',species:'relic_wooden_sword',method:'directed',target:'twin',keep:'all'};
 const q=m.materialSupply24.offer(action);assert(q.ok,'chain.memoir:'+q.reason);
 const priorBook=get().clones,stock=get().herbs.green_spirit_grass??0,lotus=get().herbs.ancient_star_lotus??0;
 assert(m.materialSupply24.confirm(q.ticket,true).ok);assert(!m.materialSupply24.confirm(q.ticket,true).ok);
 const from=get();const wood=build('relic_wooden_sword','twin');wear(wood.id);const actual=fight(10);
 rows.push({case:'clone-travel→memoirs-instead-of-lotus→optional-named-bamboo',ok:true,
   initial:'same real sixth-door save; controlled Nascent-Soul access; previous craft/wallet shown; six real simulated hours',
   priorSmiths:inputs,traveler:trip.clones.trips,memoirsPaid:priorBook.memoirs-from.clones.memoirs,grass:from.herbs.green_spirit_grass-stock,
   unchosenLotusDelta:(from.herbs.ancient_star_lotus??0)-lotus,wood,actual,oldOriginalRetained:m.readLifetime(get()).items.some(o=>o.id===oldWood&&o.phase==='body')});
 return rows;
}

// A completely natural fifth-door save. We start the paired horizons AFTER its actual first clear.
// A decision is made only at the material quote. If the clock runs out mid-fight we count the abandoned launch.
export function earlyHorizon(m) {
 const h=hosted(m),{get,reset,tick,away,v21}=h,rows=[];
 const stock=()=>get().herbs.corrosive_vine??0;
 for(const seed of [17,42,73]){
   Math.random=m.seededRandom(seed);
   reset(m.createInitialState(1790000000000,m.seededRandom(seed)));
   const clears=[];
   for(let floor=1;floor<=5;floor++){
     const x=get().beginInk(plan,floor);assert(x&&get().launchInk(x));
     const r=m.runInkDuel(x);assert(r.won&&get().settleInk(x,r),'horizon.reachable');get().leaveInk(x);
     clears.push({floor,ticks:r.ticks,won:r.won});
   }
   const s=v21().s;
   for(const horizon of [900,1200])for(const mode of ['offline','hold','targeted']){
     Math.random=m.seededRandom(seed);reset(s);assert(get().setSuppression(5));const before=stock(),start=h.now;let wall=0,foreground=0,paid=0,abandoned=0;
     const attempts=[];
     if(mode==='offline'){away(horizon);wall=horizon;}else if(mode==='hold'){tick(horizon);wall=horizon;}
     else while(wall<horizon){
       const wait=Math.min(horizon-wall,Math.max(0,225-get().towerInk.suppressionSeconds));
       if(wait){tick(wait);wall+=wait;}
       if(wall>=horizon)break;
       const controller=new AbortController(),a=m.openHunt26(get,5,plan,{signal:controller.signal,subscribe:m.store.subscribe});assert(a&&a.launch(),'horizon.reentry');
       const r=m.runInkDuel(a.setup),seconds=r.ticks/120,remaining=horizon-wall;
       const used=Math.min(seconds,remaining);tick(used);wall+=used;foreground+=used;
       if(used<seconds){controller.abort();abandoned++;attempts.push({at:wall,started:true,completed:false});break;}
       const receipt=a.settle(r);attempts.push({at:wall,won:r.won,completed:true,ticks:r.ticks,herb:receipt.harvest?.count??0});
       paid+=receipt.harvest?.count??0;
       if(!receipt.harvest){const tail=horizon-wall;if(tail>0)tick(tail);wall=horizon;break;}
     }
     const reread=v21();rows.push({seed,mode,horizon,startingRealm:s.realmIndex,clears,actualWall:wall,clockMs:h.now-start,foreground,paid,abandoned,attempts,
       herbDelta:stock()-before,restored:reread.s.herbs.corrosive_vine??0,openingStock:before,steadyPatrolStones:mode==='targeted'?null:Math.floor(horizon/300)*m.suppressionYield(5).stone,
       lostPatrolCoins:paid*m.suppressionYield(5).stone,closingStones:get().spiritStones,remaining:get().towerInk.suppressionSeconds});
   }
 }
 return rows;
}
