// Only in an isolated CLI process. The real game's synchronous class is freshly constructed per replay.
// No prototype, source file, frontend, save storage, or application RNG replacement is installed in game.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=()=>createHash('sha256');
const bump=(x,key,value=1)=>{x[key]=(x[key]??0)+value;};
const hostile=new Set(['enemy','reflection','orbit_blade']);
function observe(duel,stats) {
  const evaluated=new WeakSet(), shotStack=[], context=[];
  const out={opponentDamageBySource:{},actualBossImpacts:0,damageTaken:0,received:0,successfulBreaks:0,
    playerShotsFired:0,expiredWithoutHittingCombatant:0,criticalTintedImpacts:0,projectilesStillInFlight:0,
    projectileHits:0,actualSummonImpacts:0,summonDamage:0,meleeSwingsWithNoHitOrProjectile:0};
  // Call every original method once, synchronously, with its same receiver, arguments and return.
  const wrap=(name,cb)=>{
    assert.equal(typeof duel[name],'function',name);
    const f=duel[name];
    duel[name]=function(...args){return cb.call(this,args,()=>f.apply(this,args));};
  };
  for(const name of ['gearThunder','hitWithSword','formThunderHit','formVenomHit','landBeam','landForm','castStyleSkill','castUltimate','parryAttack','advanceBuild','hitTurret']){
    wrap(name,(args,go)=>{context.push(name==='hitWithSword' && args[0].crescent?'crescent':name);try{
      if(name==='hitTurret' && shotStack.length)evaluated.add(shotStack.at(-1));
      return go();
    }finally{context.pop();}});
  }
  wrap('fire',(args,go)=>{const n=duel.shots.length,r=go();if(duel.shots.length>n&&!hostile.has(args[4]))out.playerShotsFired++;return r;});
  wrap('advanceShot',([shot],go)=>{
    const p=!hostile.has(shot.kind);
    if(p)shotStack.push(shot);
    try{const r=go(); if(p && !r && !evaluated.has(shot))out.expiredWithoutHittingCombatant++;return r;}
    finally{if(p)shotStack.pop();}
  });
  wrap('damageSummon',([summon],go)=>{const hp=summon.hp,r=go(),delta=Math.max(0,hp-summon.hp);
    if(delta>0){out.actualSummonImpacts++;out.summonDamage+=delta;}return r;});
  wrap('formAttack',(_args,go)=>{const hits=out.actualBossImpacts+out.actualSummonImpacts,shot=out.playerShotsFired; const r=go();
    if(stats.combatForm.id==='heavy_melee' && hits===out.actualBossImpacts+out.actualSummonImpacts && shot===out.playerShotsFired)out.meleeSwingsWithNoHitOrProjectile++;
    return r;});
  wrap('showHit',([actor,n,tone],go)=>{if(actor===duel.player&&n>0){out.damageTaken+=n;out.received++;}return go();});
  // Nested damage calls are counted separately. Avoid recursive double-counting applied HP.
  let nested=null;
  wrap('damageOpponent',(args,go)=>{
    const hp=duel.opponent.hp, parent=nested, frame={children:0};nested=frame;
    try{
      const r=go(), sum=Math.max(0,hp-duel.opponent.hp),delta=Math.max(0,sum-frame.children);
      if(parent)parent.children+=sum;
      if(delta>0){
        const shot=shotStack.at(-1), key=shot?'projectile:'+shot.kind:context.at(-1)??'other-engine-effect';
        if(shot){out.projectileHits++;evaluated.add(shot);}
        out.actualBossImpacts++;bump(out.opponentDamageBySource,key,delta);
        if(['critical','red'].includes(args[1]?.tone))out.criticalTintedImpacts++;
      }return r;
    }finally{nested=parent;}
  });
  wrap('breakPoise',(_args,go)=>{out.successfulBreaks++;return go();});
  return ()=>{out.projectilesStillInFlight=duel.shots.filter(s=>!hostile.has(s.kind)).length;return out;};
}
function controls(engine, s, opt) {
  const pacts=engine.activeArenaPacts(s,opt.master,opt.pacts??[]);
  const {stats,duelMods}=engine.applyArenaPacts(opt.master,engine.duelPlayerStats(s),pacts);
  if (opt.etchVariant==='omit-trigger-only') stats.activeTriggers=stats.activeTriggers.filter(t=>t.effectKey!=='inscribed_thunder');
  return {stats,pacts,opts:{...duelMods,karma:engine.karmaBattleProfile(s),
    onStart:()=>engine.prepareBattleMedicine(s).effects}};
}
function play(e,s,opt,passive){
  if(typeof window!=='undefined' || typeof localStorage!=='undefined' && !('__v822bTestOnly' in localStorage))
    throw Error('isolated Node process only');
  const random=Math.random, rng=e.seededRandom(opt.seed),previous=e.useGameStore.getState();let draws=0;
  Math.random=()=>{draws++;return rng();};
  try{
    const {stats,pacts,opts}=controls(e,s,opt);
    const fromStore=!opt.etchVariant;
    let d,saved=null;
    if(fromStore){
      e.useGameStore.setState({...structuredClone(s),saveEpoch:41173,saveStatus:'ready',
        saveNow:()=>{saved=e.serializeSave(e.useGameStore.getState(),e.fixtureTime);}});
      d=e.useGameStore.getState().createMasterDuel(opt.master,{},pacts);
      if(!d)throw Error('arena is not open in this V21 fixture');
    }else d=new e.DuelEngine(e.ARENA_MASTER_MAP[opt.master],stats,opts);
    const snapshot=passive?observe(d,stats):null, trace=sha(), actions=[], limit=opt.limit??14400;
    let etchBolts=0;
    if(opt.etchVariant==='proposed-one-bolt-per-second' && stats.activeTriggers.some(t=>t.effectKey==='inscribed_thunder')){
      // Explicit experiment. Real sword projectile / non-crescent / critical / net applied to living opponent.
      // Not heavy melee, a tint-only red dash, loaned training, or a thunder secondary. Never recurse.
      const old=d.hitWithSword;let next=-Infinity;
      d.hitWithSword=function(shot,...rest){const hp=this.opponent.hp,r=old.call(this,shot,...rest);
        if(shot.kind==='sword'&&!shot.crescent&&shot.tone==='critical'&&hp>this.opponent.hp&&this.opponent.hp>0&&
          this.elapsed>=next&&!this.result){next=this.elapsed+1;etchBolts++;this.gearThunder(.32,false);}return r;};
    }
    const input=opt.input??[];
    if(!Number.isSafeInteger(limit)||limit<1||limit>72000||!Number.isSafeInteger(opt.seed)||typeof opt.assist!=='boolean')throw Error('bad replay bounds or control');
    if(!Array.isArray(input)||input.length>200000)throw Error('bad input tape length');
    let last=0;const acts=new Set(['skill','ultimate','parry','dash']);
    for(const ins of input){
      if(!ins||!Number.isSafeInteger(ins.tick)||ins.tick<1||ins.tick>limit||ins.tick<last)throw Error('bad input tape ordering');
      last=ins.tick;
      const modes=['act','move','target'].filter(k=>Object.hasOwn(ins,k));
      if(modes.length!==1)throw Error('ambiguous input tape event');
      if(modes[0]==='act'&&!acts.has(ins.act))throw Error('unknown input action');
      if(modes[0]!=='act'){const k=modes[0],p=ins[k];
        if(!(k==='target'&&p===null)&&(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||
            k==='move'&&(Math.abs(p.x)>1||Math.abs(p.y)>1)))throw Error('invalid move or pointer');}
    }
    d.setAssist(opt.assist); let tick=0, i=0;
    for(;tick<limit;){
      tick++;
      while(i<input.length&&input[i].tick===tick){
        const ins=input[i++]; let result;
        if(ins.move)result=d.setMoveDirection(ins.move);
        else if(Object.hasOwn(ins,'target'))result=d.setPointerTarget(ins.target);
        else if(ins.act==='skill')result=d.castStyleSkill(true);
        else if(ins.act==='ultimate')result=d.castUltimate(true);
        else if(ins.act==='parry')result=d.triggerParry(true);
        else if(ins.act==='dash')result=d.triggerDash(true);
        else throw Error('invalid input');
        actions.push({tick,result:result??null});
      }
      d.step();
      const v=d.getView(), h=v.hud;
      trace.update(JSON.stringify([tick,h.result,h.playerHp,h.opponentHp,h.poise,h.rage,h.phase,
        v.player.x,v.player.y,v.opponent.x,v.opponent.y,h.staggerTimeLeft,v.shots.map(x=>[x.kind,x.x,x.y,x.damage]),
        v.turrets.map(x=>[x.hp,x.x,x.y]),draws])+'\n');
      if(h.result)break;
    }
    const view=d.getView(), summary={result:view.hud.result??'time-limit',observedTicks:tick,
      seconds:tick/120,killTick:view.hud.result==='victory'?tick:null,randomDraws:draws,
      experimentalEtchBolts:etchBolts,health:view.hud.playerHp,opponentRemaining:view.hud.opponentHp,maxHp:view.hud.playerMaxHp,
      opponentMaxHp:view.hud.opponentMaxHp,actions,traceSha256:trace.digest('hex'),unusedInput:input.length-i};
    const metrics=snapshot?.()??null;d.stop();
    const settlement=fromStore?{
      lifeWon:e.useGameStore.getState().lifeDefeatedMasters.includes(opt.master),
      wasLifeWon:s.lifeDefeatedMasters.includes(opt.master),
      reopenConfirmed:saved!==null && !!e.parseSave(saved,e.fixtureTime),
      tokensDelta:e.useGameStore.getState().immortalSeekTokens-s.immortalSeekTokens,
      stonesDelta:e.useGameStore.getState().spiritStones-s.spiritStones,
    }:null;
    return {summary,metrics,settlement,entry:fromStore?'real-store-createMasterDuel':'isolated-DuelEngine-same-entry-stats',stats:{baseSwing:stats.swordDamage,interval:stats.swordInterval,actualForm:stats.combatForm.id,critChance:stats.critChance},pacts};
  }finally{e.useGameStore.setState(previous,true);Math.random=random;}
}
export function arenaPair(e,state,options){
  const original=structuredClone(state);
  const plain=play(e,state,options,false), watched=play(e,state,options,true);
  assert.deepEqual(plain.summary,watched.summary,'observer perturbed real DuelEngine');
  assert.deepEqual(plain.settlement,watched.settlement,'observer perturbed actual Store settlement');
  assert.deepEqual(state,original,'simulation mutated V21 source');
  return {...watched,observerParity:plain.summary.traceSha256===watched.summary.traceSha256,
    laboratoryNatalApplied:false};
}
