// Independent controlled continuation of the *unmodified* natural daily seed 17, third-life save.
// Prints/returns the two real setting actions and observed post-return rights; never touches a real browser.
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {fulfillRite} from './finish-rite.mjs'
const [sourceName,mode='candidate',seedText='17',hoursText='8']=process.argv.slice(2)
const initialSeed=Number(seedText),hours=Number(hoursText),finish=process.argv.includes('--finish')
assert(['candidate','base'].includes(mode)&&Number.isSafeInteger(initialSeed)&&initialSeed>=0&&initialSeed<=2**32-1)
assert(Number.isInteger(hours)&&hours>=1&&hours<=24,'lives.law.supported-window')
const root=resolve(sourceName??fileURLToPath(new URL('../../../../',import.meta.url)))
const bytes=await readFile(new URL('./law-stall-seed17.v21.json',import.meta.url),'utf8')
const hash=createHash('sha256').update(bytes).digest('hex'),fixture=JSON.parse(bytes)
const out=await build({stdin:{contents:`
export {useGameStore as store} from './src/store/useGameStore';
export {captureLongJourneyReturn,readLongJourneyPace} from './src/engine/firstJourney/longJourneyPace';
export {readAscensionRecovery} from './src/engine/firstJourney/ascensionRecovery';
export {saveSession} from './src/store/saveSession';export {SAVE_KEY} from './src/engine/saveEngine';
export {inkSynth} from './src/audio/inkSynth';export {setBattleActive} from './src/engine/combat/battleActivity';export {DUEL_STEP} from './src/engine/combat/DuelEngine';`,resolveDir:root},bundle:true,write:false,platform:'node',format:'esm',define:{'import.meta.env.DEV':'false'}})
let t=fixture.lastSavedAt,seed=initialSeed
Date.now=()=>t;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const m=new Map([['wendao_changsheng_save_v1',bytes]])
globalThis.localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));assert(m.has(g.SAVE_KEY));g.inkSynth.enabled=false
const s=g.store.getState,read=()=>g.readAscensionRecovery(s(),t),events=[]
assert.deepEqual([s().realmIndex,s().realmSubStage,s().reincarnationCount],[10,2,2])
assert.deepEqual(s().equippedLaws,[]);assert.equal(read().facts.installedGeneration,2);assert.deepEqual(read().facts.missingGates,[{id:'laws',current:0,required:2}])
const a=read();assert.equal(a.step.action,'witness-active-laws')
const projected=g.readLongJourneyPace([g.captureLongJourneyReturn(s(),t,'ascend')]);
assert.equal(projected.reason,mode==='base'?'recorded-gate':'specific-recovery');events.push({paceReason:projected.reason,opportunity:projected.opportunity})
assert.deepEqual(g.captureLongJourneyReturn(s(),t,'ascend').recovery,a.step);assert.equal(g.captureLongJourneyReturn(s(),t,'observe').recovery,null)
if(mode==='base'){
 assert.equal(a.step.equipBeforeWitness,undefined);events.push({action:'silence',step:a.step})
 if(finish){const previous=t;t+=hours*3600000;s().resumeFromBackground(previous)
  assert.equal(s().realmIndex,10);assert.equal(read().facts.verifiedEquipped.length,0)
  events.push({action:'same-return-without-actionable-clue',seconds:hours*3600,life:s().reincarnationCount+1,realm:s().realmIndex,missingGates:read().facts.missingGates})
 }
}
else{
 for(let n=0;n<2;n++){
   const advice=read().step,op=advice.equipBeforeWitness
   assert(op?.action==='changeLaw'&&op.requiresNewWitness);assert(s().changeLaw(op.id),'lives.equip-really-accepted')
   assert.deepEqual(read().facts.verifiedEquipped,[],'lives.equip-cannot-witness')
   events.push({action:op.action,id:op.id,equipped:s().equippedLaws,witnessed:read().facts.verifiedEquipped})
 }
 const previous=t;t+=hours*3600000;s().resumeFromBackground(previous)
 const end=read()
 events.push({action:'resumeFromBackground',seconds:hours*3600,witnessed:end.facts.verifiedEquipped,missingGates:end.facts.missingGates})
 assert.deepEqual(end.facts.verifiedEquipped.toSorted(),['emerald_rebirth','mirror_imprint']);assert.equal(end.step,null)
 if(finish)events.push(fulfillRite(g, raw=>{
  const dt=Math.max(1,Math.round(raw));t+=dt;s().tick(dt/1000)
 }))
}
console.log(JSON.stringify({mode,...(initialSeed!==17||hours!==8?{continuationSeed:initialSeed,realizedHours:hours}:{}),fixtureSHA256:hash,origin:'60-day third life, daily seed 17, stalled before the repair',events},null,2))
