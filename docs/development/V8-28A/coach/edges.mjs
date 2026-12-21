// Targeted counterexamples; NOT extra members of the 576 physically deduplicated defeated recordings.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {E,get,quiet,run,mount,snapshot,disk,origin,blind28,stock,now,H,policyFor} from './arena.mjs';
import {arms} from '../../V8-26B/matrix/cases.mjs';
import {stock as stock26} from '../../V8-26B/matrix/stock.mjs';
import {runOpened} from '../../V8-26B/matrix/sim.mjs';
const ts=process.argv.slice(2), emit=ts.indexOf('--emit');
const schedule=JSON.parse(readFileSync(new URL('../../V8-26B/matrix/schedule.json',import.meta.url),'utf8')).schedule;
const native=(auto)=>({form:'sword',stance:'A',auto});
const cases=[];
async function one(label,state,plan,floor,makeTape,expected) {
 mount(state);const start=get().beginInk(plan,floor);assert(start&&get().launchInk(start));const tape=makeTape(start);
 const fought=run(start,tape);assert(!fought.z.won);assert.equal(get().settleInk(start,fought.z),true);assert(!get().settleInk(start,fought.z));get().leaveInk(start);
 const receipt=E.readAcceptedTower28(get()),before=snapshot(),save=disk();assert(receipt);
 assert.equal(E.readCoach28(get(),receipt).action,'inspect');
 const prepared=await E.prepareCoach28(get,E.readAcceptedTower28,receipt.eventId,{yieldTurn:quiet});
 assert.deepEqual(prepared,{ok:true});const offer=E.readCoach28(get(),receipt);
 assert.equal(before,snapshot());assert.equal(save,disk());
 assert.equal(offer.facts.reason,expected);const noSpend=get().spiritStones;
 let realRetry=null;
 if(offer.action==='navigate'||offer.action==='retry'){
  if(offer.action==='navigate'){const preview=E.previewOriginalAction23({type:'life',action:{kind:'equip',id:offer.objectId}});assert(preview.ok);
  assert(E.commitOriginalAction23(preview.ticket,{deliberate:true}).ok);}
  const re=get().beginInk(plan,floor);assert(re&&get().launchInk(re));const policy=await policyFor(offer,re,tape),retried=run(re,policy.good);
  assert.equal(retried.summary.roster,fought.summary.roster);assert.equal(retried.z.won,offer.facts.flipped);assert(get().settleInk(re,retried.z));assert(!get().settleInk(re,retried.z));get().leaveInk(re);
  assert.equal(offer.facts.candidateTicks,retried.z.ticks);if(retried.z.won)assert.equal(offer.facts.survivedTicksDelta,undefined,'do not call a shorter winning fight loss of life');
  realRetry=retried.summary;
 } else assert.equal(offer.action,null);
 cases.push({label,floor,plan,recording:tape,spentByCoach:0,priorStones:noSpend,observed:fought.summary,
  observationSHA256:H([start.fingerprint,fought.summary]),noWrite:snapshotHash(before,save),offer,realRetry});
}
function snapshotHash(before,save){return {snapshotMatch:true,diskMatch:true,nativeV21SHA256:H(before),diskSHA256:H(save)};}
const [heavy]=[...stock26('final',arms.filter(v=>v.id==='heavy')).values()];Date.now=()=>now;
let b=stock();
await one('F20-accepted-F5-drop-not-catalogue',origin(b,20,1),native(false),20,()=>blind28(42010),'owned-original-changes-outcome');
await one('F25-float-dust-must-not-hide-309-genuine-ticks',origin(b,25,1),native(false),25,()=>blind28(292601),'leave-visible-threat');
for(const wallet of [0,12]){
 let s=E.createInitialState(now,E.seededRandom(829));s.bestTowerWave=s.towerPeakWave=29;s.realmIndex=2;
 s.unlockedSystems=['combat','gear','tower_auto'];s.towerAuto.enabled=true;s.towerAuto.currentWave=29;s.spiritStones=wallet;
 await one('F30-pure-assist-wallet-'+wallet,s,native(true),30,()=>[],wallet?'would-displace-breakthrough':'training-only-after-shortfall');
}
// v26 source is a labelled finite resource checkpoint, not a claim about natural time to F98.

for(const [floor,auto,expected] of [[81,false,'would-lose-standing-contact'],[92,true,'owned-original-changes-outcome'],[98,true,'enemy-remained-at-time-limit']]){
 const spec=schedule.find(c=>c.validation===floor||c.heldout===floor),realm=spec?.realm??6,group=spec?.heldout===floor?'heldout':'validation';
 await one('late-native-heavy-'+floor,{...heavy.g,realmIndex:realm},{...heavy.p,auto},floor,s=>auto?[]:
    runOpened(s,{floor,realm,enemyDigest:'local-enemy'},heavy.record.b,group,0,'adaptive').z.tape,expected);
}
const empty=E.createInitialState(now,E.seededRandom(123));mount(empty);
assert.equal(E.readAcceptedTower28(get()),null);assert.equal(E.readCoach28(get(),null),null);
const noSample=await E.prepareCoach28(get,E.readAcceptedTower28,'no-gameplay',{yieldTurn:quiet});
assert.deepEqual(noSample,{ok:false,reason:'no-current-loss'});
const out={source:'V21 admitted gameplay, isolated controlled floor access',examples:cases,unwitnessed:noSample};
const canonical=JSON.parse(JSON.stringify(out));
if(emit>=0)writeFileSync(ts[emit+1],JSON.stringify(canonical,null,2)+'\n');
else assert.deepEqual(canonical,JSON.parse(readFileSync(new URL('./edges.json',import.meta.url),'utf8')),'coach.changed-edge-case');
console.log(JSON.stringify({authentic:cases.length,actions:cases.filter(x=>x.offer.action).length,nativeRetries:cases.filter(x=>x.realRetry).length,noSample}));
