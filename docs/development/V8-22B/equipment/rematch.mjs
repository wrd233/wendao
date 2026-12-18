// Standalone audit utility; use an exported, sanitized test file only. No writes to game or user save.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {engine} from './runtime.mjs';
import {arenaPair} from './duel-observer.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function kit(e,s,id,slot){
  if(id==='current')return s;
  if(!Object.hasOwn(e.RELIC_MAP,id))throw Error('unknown relic');
  const p=e.equipRelicSlot(s,slot??e.RELIC_MAP[id].slot,id);
  if(!p)throw Error('not eligible to wear '+id);return {...s,...p};
}
export function testTower(e,s,request){
  const req=structuredClone(request);
  if(req.build)throw Error('equipment-only replay may not inject a natal build');
  const setup=e.makeHordeSetup(s,req.plan,req.floor,undefined,req.carry);
  const plain=e.runInkDuel(setup,req.tape), obs=e.replayTower(s,req);
  // The shipped tape is retained even if the battle ends before a late queued move. Compare
  // outcomes including all actually consumed inputs; report unreachable tail separately.
  if(obs.unconsumedTail && req.tape?.length) {
    const consumed=e.runInkDuel(setup,req.tape.slice(0,req.tape.length-obs.unconsumedTail));
    assert.deepEqual(consumed,obs.result);
    assert.deepEqual({...plain,tape:obs.result.tape},obs.result);
  } else assert.deepEqual(plain,obs.result,'equipment observer differs from unmodified combat');
  return {contract:obs.contract,metrics:obs.metrics,result:obs.result,openedFloor:e.openInkFloor(s,req.floor),
    learnedForm:e.swordForms(s)[e.inkForms[req.plan.form]],selectedForm:req.plan.form,openingAttack:setup.player.attack,
    speed:setup.player.speed,criticalChance:setup.player.crit,medicine:setup.pills,unconsumedTail:obs.unconsumedTail,
    liveEngineParity:true,logSHA256:digest(obs.log)};
}
export function equipmentPair(e,s,{mode,slot,left='current',right,...options}){
  const before=digest(s);
  const l=kit(e,s,left,slot),r=kit(e,s,right,slot);
  let a,b;
  if(mode==='tower'){
    a=testTower(e,l,options);b=testTower(e,r,options);
    assert.deepEqual(a.contract.roster,b.contract.roster,'enemy changed');
  } else if(mode==='arena'){
    if(!Object.hasOwn(e.ARENA_MASTER_MAP,options.master))throw Error('unknown arena master');
    if(Object.hasOwn(options,'etchVariant')||Object.hasOwn(options,'build'))throw Error('equipment-only replay may not inject a laboratory effect');
    a=arenaPair(e,l,options);b=arenaPair(e,r,options);
  } else throw Error('mode must be tower or arena');
  assert.equal(digest(s),before);
  return {schema:'equipment-paired-v1',controlled:{kind:'same-save-except-actual-equip-patch',sourceSHA256:before,
    left,right,slot:slot??null,request:options,sameExternalInput:true,
    device:null,note:mode==='tower'?'selected-form-unchanged':'arena-embodied-form-can-change-with-equipment'},
    left:a,right:b};
}
export async function main(args) {
  const start=Date.now,random=Math.random;
  const [save,request]=args;
  if(!save||!request)throw Error('node rematch.mjs GOLD|sanitized-v21.json request.json');
  const e=await engine();Date.now=()=>e.fixtureTime;Math.random=e.seededRandom(1023);
  try{
    const raw=save==='GOLD'?e.browserInputs().gold:await readFile(save,'utf8');
    const s=e.parseSave(raw,e.fixtureTime);if(!s)throw Error('not a valid V21 export');
    const req=JSON.parse(await readFile(request,'utf8'));
    let out;
    if(req.mode==='inventory')out=e.readEquipmentInventory(s,req.context);
    else if(req.mode==='inspect')out=e.compareEquipmentJourney(s,{newRelicIds:req.ids??[]},req.context,req.attempts??{});
    else if(req.mode==='budget'){
      const p=e.projectEquipmentBudget(s,req.route,req.cap,req.id,req.context,req.seed,
        (world,seconds,rng)=>e.calculateOfflineProgress(world,seconds,rng,true).nextState);
      if(p.status==='simulated'){const {state,...rest}=p;out={...rest,afterSHA256:digest(state)};}else out=p;
    } else out=equipmentPair(e,s,req);
    process.stdout.write(JSON.stringify(out,null,2)+'\n');
  } finally {Math.random=random;Date.now=start;}
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1;});
