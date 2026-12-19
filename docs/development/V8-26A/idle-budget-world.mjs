// Thin experiment host. Only input cadence, consent, and visit times live here.
// Combat and all inventory, clock, offline cap and rewards run in the shipped game.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const H=3600000, M=60000, DAY=24*H, T=1790000000000;
export const digest=s=>createHash('sha256').update(s).digest('hex');
export function wallet(s) {
 const w={qi:s.qi,spirit:s.spirit,stones:s.spiritStones,sweeps:s.sweepSerial,dew:s.timeDew,essence:s.relicEssence,
  peak:s.bestTowerWave,imprint:s.imprintedSweepWave,owned:s.ownedRelics.length,pillsBrewed:s.alchemyBrewCount};
 for(const [prefix,counts] of [['herb',s.herbs],['pill',s.pills],['chest',s.longevityChests]])for(const [id,n] of Object.entries(counts))if(n)w[prefix+':'+id]=n;
 return w;
}
function diff(before,after){const delta={};for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
 const d=(after[key]??0)-(before[key]??0);if(d)delta[key]=d;}return delta;}
function host(g,seed){
 let time=T+seed*1000,random=seed,epoch=1;
 const get=g.store.getState,disk=new Map(),doc={hidden:false};
 const storage={get length(){return disk.size},key:i=>[...disk.keys()][i]??null,getItem:k=>disk.get(k)??null,
    setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
 Object.assign(globalThis,{window:{localStorage:storage},localStorage:storage,document:doc});
 Date.now=()=>time;Math.random=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
 g.inkSynth.enabled=false;
 function reopen(){const r=g.saveSession.load();assert.equal(r.saveStatus,'ready','idle26.reopen');g.store.setState({...r.state,saveStatus:'ready',saveEpoch:epoch++});}
 function fresh(){g.saveSession.load();g.store.setState({...g.createInitialState(time),saveEpoch:epoch++,saveStatus:'ready'});}
 function hydrate(prefix){time=prefix.time;random=prefix.random;disk.set(g.SAVE_KEY,prefix.raw);reopen();}
 function serialized(){return g.serializeSave(get(),time);}
 function pump(ms){let remain=Math.round(ms);while(remain>0){const dt=Math.min(remain,60000);time+=dt;get().tick(dt/1000);remain-=dt;}}
 function advanceClock(ms){time+=ms;}
 function persist(){get().saveNow();assert.equal(get().saveStatus,'ready','idle26.explicit-durable-write');}
 function fight(floor,auto,budgetMs,react=false){
   const r=new g.TowerRun(get),s=r.enter({form:'sword',stance:'A',auto},floor);
   if(!s||!r.launch(s)){r.leave();return {floor,auto,outcome:'unavailable',ms:0,inputs:0};}
   const arena=g.createArena(s.setup),limit=Math.min(14400,Math.floor(budgetMs*.12));let beat=0;
   while(arena.status==='running'&&arena.tick<limit){
    if(!auto){const danger=arena.hazards.some(h=>h.end>=arena.tick&&h.end-arena.tick<55);
     if(!react){
       if(beat%7===0)g.queueInput(arena,{type:'q'});if(beat%17===0)g.queueInput(arena,{type:'art'});
       if(danger&&beat%6===0)g.queueInput(arena,{type:'guard'});if(danger&&beat%9===2)g.queueInput(arena,{type:'dash'});
     }else{
       // Exercise a human-readable alternative after a genuine loss. React only
       // to live opponents/telegraphs: circle in sword range, aim, save escape for contact.
       const p=arena.player,foe=arena.enemies.filter(e=>e.hp>0&&e.spawnTick<=arena.tick)
         .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
       if(foe&&beat%4===0){const theta=Math.atan2(p.y-foe.y,p.x-foe.x)+.6;
         g.queueInput(arena,{type:'point',x:foe.x+2.8*Math.cos(theta),y:foe.y+2.8*Math.sin(theta)});
         g.queueInput(arena,{type:'aim',x:foe.x,y:foe.y});}
       if(foe&&p.ready.q<=arena.tick)g.queueInput(arena,{type:'q'});
       if(foe&&p.charge>=100&&p.ready.art<=arena.tick)g.queueInput(arena,{type:'art'});
       const incoming=arena.hazards.find(z=>z.start<=arena.tick-18&&z.end>=arena.tick&&z.end-arena.tick<=22&&g.touches(z,p));
       if(incoming&&incoming.white&&p.ready.guard<=arena.tick)g.queueInput(arena,{type:'guard'});
       else if(incoming&&p.ready.dash<=arena.tick)g.queueInput(arena,{type:'dash'});
     }}
    g.stepArena(arena,Math.min(18,limit-arena.tick));beat++;
   }
   const ms=Math.ceil(arena.tick*1000/120);pump(ms);
   if(arena.status==='running'){assert(r.leave());return {floor,auto,react,outcome:'time-up-no-reward',ms,inputs:arena.inputs.length};}
   const out=g.inkResult(arena),pre=get();
   const end=r.settle(s,out,{auto,hold:false});assert(end&&end.phase!=='blocked','idle26.real-settlement');assert(r.leave(end));
   return {floor,auto,react,outcome:out.won?'won':'lost',ms,ticks:out.ticks,inputs:out.tape.length,receipt:diff(wallet(pre),wallet(get()))};
 }
 return {get,fight,doc,disk,reopen,fresh,hydrate,serialized,pump,persist,advanceClock,get time(){return time},get random(){return random}};
}
export function prefix(g,seed){
 const h=host(g,seed);h.fresh();const actions=[],s=h.get;
 s().manualMeditate();h.pump(2000);actions.push('meditate');
 const node=g.affordableMeridians(s())[0];if(node){s().unlockMeridian(node.id);actions.push('meridian:'+node.id);}
 // One *legal* stage, true reward, imprint, then allow the existing auto frontier.
 // All four modes start with this identical original V21, clock and RNG position.
 const b=h.fight(1,false,120000);assert.equal(b.outcome,'won','idle26.shared-first-real-victory');
 if(s().bestTowerWave>s().imprintedSweepWave){s().imprintBestWave();actions.push('imprint:'+s().imprintedSweepWave);}
 if(!s().towerAuto.enabled)s().toggleTowerAuto();h.persist();
 return {seed,actions,bout:b,raw:h.disk.get(g.SAVE_KEY),time:h.time,random:h.random};
}
export function run(g,p,config){
 const {seed}=p,{axis,hours,minutes,visits,style,profile,background='sleep',returnPath='alternating',duplicate=false}=config;
 const h=host(g,seed);h.hydrate(p);g.setPowerMode(profile);
 const start=h.time,get=h.get;
 let active=0, wall=0,last=wallet(get()),previous=last;const ledger=[],opening=last,bouts=[];
 const log=(op,e={})=>{const cur=wallet(get()),d=diff(previous,cur);ledger.push({op,wallMs:h.time-start,activeMs:active,d,...e});previous=cur;};
 // The action count is determined by minutes available, not by how many times the app opens.
 const quota=minutes*M,span=hours*H;
 const opportunities=Array.from({length:Math.min(4,Math.floor(minutes/3))},(_,i)=>Math.round(i*quota/Math.min(4,Math.floor(minutes/3))));
 let oi=0,learned=false;
 for(let j=0;j<visits;j++){
   const until=Math.round((j+1)*quota/visits);
   while(active<until){
     if(oi<opportunities.length&&active>=opportunities[oi]){
       const turn=oi++,arm=style==='mixed'?['manual','assisted','observe'][turn%3]:style;
       if(arm==='manual'||arm==='assisted'||arm==='after-loss'){
         const r=h.fight(Math.min(100,get().bestTowerWave+1),arm==='assisted',until-active,arm==='after-loss'&&learned);active+=r.ms;
         if(r.outcome==='lost')learned=true;
         bouts.push(r);log('fight',{chance:turn,mode:arm,floor:r.floor,outcome:r.outcome});
         if(r.outcome==='won'&&get().bestTowerWave>get().imprintedSweepWave){
            const from=get().imprintedSweepWave;get().imprintBestWave();log('imprint',{from,to:get().imprintedSweepWave});}
       } else log('chose-no-input',{chance:turn,mode:arm});
     } else {const next=Math.min(until,opportunities[oi]??until),dt=next-active;h.pump(dt);active+=dt;log('observe');}
   }
   const stop=Math.round((j+1)*span/visits),away=stop-(h.time-start);
   assert(away>=0,'idle26.nonnegative-away');
   if(background==='visible'){h.pump(away);log('visible-hands-off',{duration:away});}
   else if(away){
     const since=h.time;h.doc.hidden=true;h.persist();h.advanceClock(away);h.doc.hidden=false;
     const full=returnPath==='cold'||returnPath==='alternating'&&j%2===0;
     if(full)h.reopen();else get().resumeFromBackground(since);
     const summary=get().pendingOfflineSummary;log(full?'reopen':'wake',{duration:away,reported:summary?.elapsedSec??0,
       produced:summary?.effectiveSec??null,overflow:summary?.overflowSec??null});
     if(summary)get().dismissOfflineSummary();h.persist();
     if(duplicate){
       const first=wallet(get());
       // Duplicate notification is meaningful only after the formal wake that saw it.
       // A new tab intentionally reopens, not fabricates a historical background callback.
       if(!full)get().resumeFromBackground(since);
       h.reopen();const after=wallet(get());assert.deepEqual(after,first,'idle26.zero-elapsed.no-second-reward');log('zero-time-reopen');
     }
   }
   wall=h.time-start;
 }
 h.persist();const raw=h.disk.get(g.SAVE_KEY),parsed=JSON.parse(raw);
 last=wallet(parsed);assert.deepEqual(last,wallet(get()),'idle26.final-v21-amounts');
 return {seed,...config,sharedSha:digest(p.raw),start,wall,active,opportunities:oi,bouts,opening,ending:last,
   lastSavedAt:parsed.lastSavedAt,assetsSha:digest(JSON.stringify(last)),finalV21:digest(raw),ledger};
}
