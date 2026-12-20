import assert from 'node:assert/strict';
import {createInitialState} from 'SRC/engine/saveEngine';
import {seededRandom} from 'SRC/utils/random';
import {REALMS} from 'SRC/data/realms';
import {reachTargets24,locateJourneyTask24,measureJourneyAction24} from 'SRC/engine/journeyGuidance/reachability';
import {sheetForGuide} from 'SRC/components/layout/sheetRouting';
import {nextAction} from 'SRC/engine/nextAction';
const rows=[], errors=[], fixed=1790000000000;
for(const r of REALMS){
 const s={...createInitialState(fixed,seededRandom(17)),realmIndex:r.index,unlockedSystems:[...r.unlocksSystems],saveEpoch:r.index+1};
 for(const t of reachTargets24){
  const host={sheetFor:sc=>sheetForGuide({...sc,hint:''})}, a=locateJourneyTask24(s,t,host),d=a.decision;
  const unchanged=measureJourneyAction24(s,s,t);assert.equal(unchanged,'no-evidence',JSON.stringify(t));
  const key=t.kind+('id'in t?':'+t.id:'');const legacy=t.kind==='compensation'?null:nextAction(s,{source:'chapter',target:t}).primary;
  const actualGate=!d?.system||s.unlockedSystems.includes(d.system)||d.sheet?.startsWith('shell:');
  if(!actualGate&&a.step!=='refused') errors.push({realm:r.index,key,step:a.step,system:d.system,reason:d.reason});
  if(new Set(a.trail).size!==a.trail.length)throw Error('guidance.cycle:'+key);
  let landing=null;
  if(d?.anchor&&a.route){
   const sheet=d.sheet??host.sheetFor({system:d.system,anchor:d.anchor});
   const good={system:d.system,sheet,anchors:[d.anchor],controls:d.control?[d.control]:[]};
   const mounted=locateJourneyTask24(s,t,{...host,observed:good}), empty=locateJourneyTask24(s,t,{...host,observed:{...good,anchors:[],controls:[]}}),
    disabled=locateJourneyTask24(s,t,{...host,observed:{...good,disabled:[d.anchor],controls:d.control?[{...d.control,disabled:true}]:[]}}),
    slow=locateJourneyTask24(s,t,{...host,observed:{...good,mounting:true}});
   landing={sheet,entity:d.entityId,anchor:d.anchor,matching:mounted.route?.step,empty:empty.route?.step,disabled:disabled.route?.step,loading:slow.route?.step};
   if(d.status!=='wait'&&d.status!=='complete'){assert.equal(landing.matching,'inspect-control');assert.equal(landing.empty,'missing-control');assert.equal(landing.disabled,'disabled-control');assert.equal(landing.loading,'wait-for-mount')}
  }
  rows.push({realm:r.index,key,legacy:legacy?.reason??null,legacyStep:legacy?.status??null,trail:a.trail,step:a.step,reason:a.reason,system:d?.system??null,open:!!actualGate,landing});
 }
}
assert.deepEqual(errors,[],'guidance.opened-destination');
const work=rows.find(x=>x.realm===0&&x.key==='goal:first_meridian');assert(work?.landing);
if(process.argv.includes('--wrong-route'))work.landing.anchor='no-such-action';
assert.equal(work.landing.anchor,'dantian','guidance.route.first_meridian.anchor');
console.log(JSON.stringify({targets:reachTargets24.length,rows,errors,routeProof:'Control projections from formal sheet resolver and enumerated rejection matrix; mounted Chromium and real Store progress actions are separate evidence.'}));
