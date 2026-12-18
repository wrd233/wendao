// Independent time-based combat counterexample, using actual 120-Hz CPU battle + verified terminal tape.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {lab,patternOf} from './economy-lab.mjs';
const parts=JSON.parse(readFileSync(new URL('fixtures/economy-partitions.json',import.meta.url)));
const out=mkdtempSync(join(tmpdir(),'wendao-economy-combat-'));
const e=await lab('existing',out), gold=e.parseSave(e.browserInputs().gold,e.fixtureTime);
const base=e.createInitialState(e.fixtureTime,e.seededRandom(17));
const ids=['relic_wooden_sword','relic_silk_sword','relic_iron_cleaver'];
const worlds={gold,foundation:{...base,...e.collectRelics(base,ids),realmIndex:2,unlockedSystems:[...e.REALMS[2].unlocksSystems]}};
const raw=[],arenaTiming=[];
function manual(setup,kind){
  const s=e.createArena(setup);
  while(s.status==='running'){
    if(kind==='move' && s.tick%12===0){
      // Stay at measured range, circle a real target and sidestep actual wind-ups. No damage injection.
      const foe=s.enemies.find(x=>x.hp>0&&x.spawnTick<=s.tick);
      if(foe){
        const dx=foe.x-s.player.x,dy=foe.y-s.player.y,d=Math.max(.01,Math.hypot(dx,dy));
        const bias=d>2.5?1:d<1.7?-.9:0, sign=s.player.x*s.player.x+s.player.y*s.player.y>50?-1:1;
        e.queueInput(s,{type:'aim',x:dx/d,y:dy/d});
        e.queueInput(s,{type:'move',x:(bias*dx+sign*.7*dy)/d,y:(bias*dy-sign*.7*dx)/d});
        e.queueInput(s,{type:'q'});e.queueInput(s,{type:'art'});
        if(s.hazards.some(x=>x.start<=s.tick+15&&x.end>s.tick)){
          e.queueInput(s,{type:'guard'});e.queueInput(s,{type:'dash'});
        }
      }
    }e.stepArena(s,12);
  }
  const r=e.inkResult(s);
  if(kind==='move'&&r.tape.length)assert.deepEqual(e.runInkDuel(setup,r.tape),r);
  return r;
}
for(const [name,state] of Object.entries(worlds)){
 for(const floor of [...new Set([...parts.towerCheckpoints,15,20,30,35,40,42,44])]){
  for(const id of ids){
   const s={...state,...e.equipRelicSlot(state,'weapon',id)};
   for(const mode of ['auto','empty','move']){
    const plan={form:'sword',stance:'A',auto:mode==='auto'},setup=e.makeHordeSetup(s,plan,floor,e.computeDerivedStats(s));
    const r=mode==='auto'?e.runInkDuel(setup):manual(setup,mode);
    raw.push({fixture:name,floor,id,mode,form:plan.form,stance:plan.stance,attack:setup.player.attack,
      mechanisms:setup.mechanisms,won:r.won,ticks:r.ticks,hp:r.hp,enemyHp:r.enemyHp,tape:r.tape?.length??0,cause:r.reason});
   }
  }
 }
}
const turns=[];
for(const a of raw.filter(r=>!r.won)){
 const b=raw.find(r=>r.fixture===a.fixture&&r.floor===a.floor&&r.won&&(r.id===a.id||r.mode===a.mode));
 if(b)turns.push({failed:a,recovery:b});
}
assert(turns.length>0,'at least one same-enemy matched reversal');
// Real 5 consecutive attempts per seed: stop on defeat, do not call the payout or count future victories.
// The seed of the loot seam stays pinned per epoch/master; the battle RNG seed is independent per bout.
// Live facts include native extra encounter signals. No canonical hourly play pattern is assumed.
const clock=(s)=>Math.round(s*1000)/1000;
for(const policy of ['existing','direct','encounter']){
 const g=policy==='existing'?e:await lab(policy,out),get=g.store.getState;
 for(const [profile,state] of Object.entries({gold,low:{...base,realmIndex:4,bestTowerWave:10,unlockedSystems:[...g.REALMS[4].unlocksSystems]}})){
  for(const strategy of ['keep','use-new-mechanism']){
   for(let offset=0;offset<parts.independentCombat.count;offset++){
    const seed=parts.independentCombat.start+offset;
    g.store.setState({...state,saveStatus:'ready',saveEpoch:seed});
    const rows=[];let ticks=0,newAt=null,actualChangeAt=null,offeredAt=null,decisions=0;
    for(const [i,masterId] of parts.conditionalVictories.entries()){
     Math.random=g.seededRandom((seed+Math.imul(0x9e3779b9,i))>>>0);
     const before=get();const duel=before.createMasterDuel(masterId);assert(duel);duel.setAssist(true);
     let t=0;while(!duel.getHud().result&&t<36000){duel.step();t++;}
     const result=duel.getHud().result;assert(result);duel.stop();ticks+=t;
     rows.push({masterId,ticks:t,result});
     if(result!=='victory')break;
     const after=get();
     if(after.pendingCuratedPick){
       const choices=after.pendingCuratedPick.optionIds.map(id=>g.previewCuratedOption(after,id));
       const best=choices.find(v=>v.newAndWearable)??choices.find(v=>v.kind==='relic'&&v.availabilityIfClaimed?.equip?.native.canEquip)??choices[0];
       after.resolveCuratedPick(best.optionId);decisions++;
     }
     for(const id of get().ownedRelics.filter(id=>!before.ownedRelics.includes(id))){
       const s=get(),equip=g.equipRelicSlot(s,g.RELIC_MAP[id].slot,id);if(!equip)continue;
       newAt??=clock(ticks/120);
       const plan={form:'sword',stance:'A',auto:true};
       const a=g.makeHordeSetup(s,plan,40),b=g.makeHordeSetup({...s,...equip},plan,40);
       if(patternOf(a)!==patternOf(b)){
         offeredAt??=clock(ticks/120);
         if(strategy==='use-new-mechanism'){
           // Use the real Store action rather than assigning equipment fields.
           const chosen=s.equipRelicSlot(g.RELIC_MAP[id].slot,id);
           assert.notEqual(chosen,false); assert.equal(get().equippedBySlot[g.RELIC_MAP[id].slot],id);
           actualChangeAt??=clock(ticks/120);
         }
       }
     }
    }
    arenaTiming.push({policy,profile,strategy,seed,realCombatSeconds:clock(ticks/120),firstUsableSec:newAt,
      firstMechanismOfferedSec:offeredAt,firstActuallyEquippedSec:actualChangeAt,choicesAccepted:decisions,
      forcedBlockingChoices:0,acceptedPerCombatHour:clock(decisions*3600/(ticks/120)),finished:rows.at(-1).result==='victory'&&rows.length===5,
      stages:rows,stones:get().spiritStones-state.spiritStones,tokens:get().immortalSeekTokens-state.immortalSeekTokens});
   }
  }
 }
}
const dist=arr=>{const s=arr.filter(Number.isFinite).sort((a,b)=>a-b);return{observed:s.length,censored:arr.length-s.length,
  p50:s[Math.ceil(.5*s.length)-1]??null,p95:s[Math.ceil(.95*s.length)-1]??null,worst:s.at(-1)??null};};
const summary=[];
for(const policy of ['existing','direct','encounter'])for(const profile of ['gold','low'])for(const strategy of ['keep','use-new-mechanism']){
 const selected=arenaTiming.filter(x=>x.policy===policy&&x.profile===profile&&x.strategy===strategy);
 summary.push({policy,profile,strategy,samples:selected.length,finished:selected.filter(s=>s.finished).length,
   earliestDefeat:selected.find(r=>!r.finished)?.seed??null,firstUsableSec:dist(selected.map(s=>s.firstUsableSec)),
   firstMechanismOfferedSec:dist(selected.map(s=>s.firstMechanismOfferedSec)),firstActuallyEquippedSec:dist(selected.map(s=>s.firstActuallyEquippedSec)),
   fiveWinsSec:dist(selected.map(s=>s.finished?s.realCombatSeconds:null)),decisionsPerCombatHour:dist(selected.map(s=>s.acceptedPerCombatHour)),
   stoneNetPerCombatHour:dist(selected.map(s=>s.stones*3600/s.realCombatSeconds)),
   tokenNetPerCombatHour:dist(selected.map(s=>s.tokens*3600/s.realCombatSeconds)),
   forcedPerCombatHour:0,exampleSlowestSeed:[...selected].sort((a,b)=>b.realCombatSeconds-a.realCombatSeconds)[0]?.seed});
}
// Same opponent, counter-build only; against each failed retained-sword opener try only owned real
// equipment (native slot, same sword/stance/auto/medicine). Do not sell/reforge or create a new item.
const counterBuilds=[];
for(const floor of [40,41,45,46,48,50,53,55,58,60,63,65,68,70]){
 const plan={form:'sword',stance:'A',auto:true}, keep={...gold,...e.equipRelicSlot(gold,'weapon',ids[0])};
 const opener=e.makeHordeSetup(keep,plan,floor), failed=e.runInkDuel(opener);
 if(failed.won)continue;
 for(const id of keep.ownedRelics){
   const slot=e.RELIC_MAP[id].slot, patch=e.equipRelicSlot(keep,slot,id);if(!patch||keep.equippedBySlot[slot]===id)continue;
   const after=e.makeHordeSetup({...keep,...patch},plan,floor), changed=e.runInkDuel(after);
   if(changed.won){
     counterBuilds.push({floor,slot,id,old:keep.equippedBySlot[slot],before:{enemy:opener.enemy.name,reason:failed.reason,ticks:failed.ticks,
       hp:failed.hp,enemyHp:failed.enemyHp,mechanisms:opener.mechanisms},after:{enemy:after.enemy.name,reason:changed.reason,ticks:changed.ticks,
       hp:changed.hp,enemyHp:changed.enemyHp,mechanisms:after.mechanisms}});
     break;
   }
 }
 if(counterBuilds.length>=2)break;
}
const report={schema:1,counterBuilds,raw,turns:turns.length,examples:turns.slice(0,4),arenaTiming,summary};
writeFileSync(join(out,'combat.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({out,fights:raw.length+arenaTiming.reduce((s,x)=>s+x.stages.length,0),counterpairs:turns.length,summary}));
