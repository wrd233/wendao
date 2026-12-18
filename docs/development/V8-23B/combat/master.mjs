// One controlled mutation, in a throw-away native arena *after* the native Store issues it:
// remove only its inscribed_thunder registration, without removing the inscription's numeric effects.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
export function actualMaster(e,state,omit=false,observe=false){
 const get=e.useGameStore.getState,previous=get(),rng=Math.random,t=Date.now
 const source=e.seededRandom(17);let draws=0,saved
 Math.random=()=>{draws++;return source()};Date.now=()=>e.fixtureTime
 try{
  e.useGameStore.setState({...structuredClone(state),saveStatus:'ready',saveEpoch:82310,saveNow:()=>{saved=e.serializeSave(get(),e.fixtureTime)}})
  const d=get().createMasterDuel('mo_xuanji');assert(d)
  const registration=d.stats.activeTriggers.filter(k=>k.effectKey==='inscribed_thunder')
  assert.equal(registration.length,1)
  if(omit)d.stats={...d.stats,activeTriggers:d.stats.activeTriggers.filter(k=>k.effectKey!=='inscribed_thunder')}
  const bolts=[]
  if(observe){
   const gear=d.gearThunder
   d.gearThunder=function(scale,count){const start=this.opponent.hp,when=this.elapsed;const r=gear.apply(this,arguments)
    if(scale===.32&&count===false)bolts.push({when,damage:start-this.opponent.hp,remaining:this.opponent.hp});return r}
  }
  d.setAssist(true);const frames=createHash('sha256')
  let tick=0;for(;tick<14400&&!d.getHud().result;){tick++;d.step();const v=d.getView(),h=v.hud
   frames.update(JSON.stringify([tick,h.playerHp,h.opponentHp,h.poise,h.rage,v.player.x,v.player.y,v.opponent.x,v.opponent.y,
    v.shots.map(x=>[x.kind,x.x,x.y,x.damage]),draws,h.result])+'\n')
  }
  assert(d.getHud().result==='victory')
  const summary={ticks:tick,sha256:frames.digest('hex'),draws,firstWin:get().lifeDefeatedMasters.includes('mo_xuanji'),wrote:!!saved&&!!e.parseSave(saved,e.fixtureTime),bolts}
  d.stop();return summary
 }finally{Math.random=rng;Date.now=t;e.useGameStore.setState(previous,true)}
}
