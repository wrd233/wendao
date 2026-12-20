// Actual application Store in an isolated Node process with a fallible localStorage double.
// This is not browser footage. No player save, debug result setter or direct reward grant.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
const built=await build({write:false,bundle:true,platform:'node',format:'esm',target:'node24',
  define:{'import.meta.env.DEV':'false'},
  stdin:{resolveDir:process.cwd(),contents:`
export * from './src/store/natalCraft';
export {useWorldStore} from './src/store/worldStore';
export {saveSession} from './src/store/saveSession';
export {createInitialState,parseSave,SAVE_KEY, serializeSave} from './src/engine/saveEngine';
export {seededRandom} from './src/utils/random';
export {runInkDuel} from './src/engine/towerInk';
`}});
const e=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'));
const clock=1790000012000, originalTime=Date.now, originalRandom=Math.random;
const digest=o=>createHash('sha256').update(typeof o==='string'?o:JSON.stringify(o)).digest('hex');
const rawState=s=>JSON.parse(e.serializeSave(s,clock));
const get=e.useWorldStore.getState, values=new Map();
let rejectWrite=false;
const store={getItem:k=>values.get(k)??null,setItem(k,v){if(rejectWrite&&k===e.SAVE_KEY)throw Error('quota');values.set(k,v);}};
const rules={form:'sword',stance:'A',auto:true},yes={deliberate:true},wood='relic_wooden_sword';
const admit=command=>{const q=e.previewOriginalAction23(command);assert(q.ok,q.reason);return q;};
const main=()=>{
  Date.now=()=>clock;Math.random=e.seededRandom(17);
  Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:store}});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:store});
  const initial=e.createInitialState(clock,e.seededRandom(17));
  values.set(e.SAVE_KEY,e.serializeSave(initial,clock));
  e.saveSession.load();
  e.useWorldStore.setState({...initial, saveStatus:'ready', saveEpoch:89, soundEnabled:false});
  const term=[];
  // Natural economy resources and natural gates throughout this segment. Equipment differences arise from paid actions.
  for(const floor of [1,2,3,4]) {
    const start=get(), setup=start.beginInk(rules,floor);assert(setup&&start.launchInk(setup));
    const end=e.runInkDuel(setup); assert(end.won && get().settleInk(setup,end));
    term.push({floor, ticks:end.ticks, hp:end.hp, finalRewardHash:digest(values.get(e.SAVE_KEY))});
  }
  const paid=[];
  const transact=(command,mark)=>{
    const q=admit(command),before=values.get(e.SAVE_KEY);
    assert.equal(e.readOriginalDebit24(q.ticket),null);
    const r=e.commitOriginalAction23(q.ticket,yes);assert(r.ok);
    const after=values.get(e.SAVE_KEY), debit=e.readOriginalDebit24(q.ticket);assert(debit);
    assert.deepEqual(e.commitOriginalAction23(q.ticket,yes),{ok:true,duplicate:true});
    assert.equal(values.get(e.SAVE_KEY),after);
    paid.push({mark, command, debit,before:JSON.parse(before),after:JSON.parse(after)});
    return r.receipt?.target??debit.objectId;
  };
  const personal=e.listOriginals23().slots.weapon;
  const extra=transact({type:'growth',action:{kind:'smith',method:'plain',keep:'all',species:wood}},'different-body');
  transact({type:'growth',action:{kind:'enhance',objectId:extra}},'separate-training');
  const request={type:'life',action:{kind:'equip',id:extra}};
  const pending=admit(request);
  const ctx={floor:5,plan:rules,tape:[{tick:14000,input:{type:'guard'}}]};
  const pre=values.get(e.SAVE_KEY);
  const trial=e.beginOriginalTrial23(ctx,pending.ticket);assert(trial.ok,trial.reason);
  assert.equal(values.get(e.SAVE_KEY),pre);
  assert.equal(e.prepareOriginalRematch24(trial.trial,'after').reason,'not-confirmed');
  assert(e.commitOriginalAction23(pending.ticket,yes).ok);
  const rematch=e.prepareOriginalRematch24(trial.trial,'after');assert(rematch.ok,rematch.reason);
  const beforeLaunch=values.get(e.SAVE_KEY);
  assert.equal(rematch.settle(trial.after.result).reason,'closed');
  assert.equal(values.get(e.SAVE_KEY),beforeLaunch);
  assert(rematch.launch());
  const result=e.runInkDuel(rematch.setup);
  assert.equal(rematch.settle({...result,ticks:result.ticks+1}).reason,'store-rejected');
  assert.deepEqual(rematch.settle(result),{ok:true,comparison:trial.after.unusedInputs?'matched-prefix':'matched'});
  const after=values.get(e.SAVE_KEY);
  assert.equal(rematch.settle(result).reason,'closed');
  assert.equal(values.get(e.SAVE_KEY),after);
  assert.equal(e.listOriginals23().slots.weapon,extra);
  const broken=admit({type:'life',action:{kind:'rename',id:personal,name:'不可提交'}});
  rejectWrite=true;
  assert.equal(e.commitOriginalAction23(broken.ticket,yes).reason,'write-not-committed');
  assert.equal(e.readOriginalDebit24(broken.ticket),null);
  assert.equal(values.get(e.SAVE_KEY),after);
  assert(e.parseSave(after,clock));
  return {scope:'isolated formal Store; initialized natural seed 17; fixed clock; no added resources or progress; storage simulated only to deliberately reject one transaction',
    floorOneToFour:term,samples:paid,trial:{openingDigest:digest(trial.opening),before:trial.before.result,after:trial.after.result,
      comparedInputs:ctx.tape,unused:trial.after.unusedInputs,result,originals:{personal,extra}},
    failedWrite:{reason:'write-not-committed',sameBytes:true},initial:rawState(initial),final:JSON.parse(after)};
};
const args=process.argv.slice(2);
try{
  const sample=main();
  if(args[0]==='--negative') {
    // Corrupt only a receipt copy. Independent raw balances must contradict it.
    sample.samples[0].debit.changes[0].change--;
  }
  for(const x of sample.samples)for(const row of x.debit.changes) {
    const lookup=(s,r)=>r.startsWith('herb:')?(s.herbs[r.slice(5)]??0):r==='stones'?s.spiritStones:
      r==='essence'?s.relicEssence:r==='karma'?s.heartDemon:r==='fragments'?s.sectLegacySupplies.fragments:
      r==='tokens'?s.immortalSeekTokens:s[r];
    assert.equal(row.before,lookup(x.before,row.resource));
    assert.equal(row.after,lookup(x.after,row.resource));
    assert.equal(row.change,row.after-row.before,'craft-debit-not-equal-to-durable-balances');
  }
  if(args[0]==='--out'){
    assert(isAbsolute(args[1]??''));await writeFile(args[1],JSON.stringify(sample,null,2)+'\n',{flag:'wx'});
  }
  console.log(JSON.stringify({passed:true, source:digest(sample), segments:sample.floorOneToFour.length,
    payments:sample.samples.length, originalRematch:sample.trial.result.reason, proof:sample.trial.unused?'matched-prefix':'matched'}));
}finally{Date.now=originalTime;Math.random=originalRandom;}
