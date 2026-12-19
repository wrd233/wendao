// Recheck observed field values; never start Chrome / rewrite evidence in default mode.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
const get=f=>JSON.parse(fs.readFileSync(f,'utf8')),sum=x=>createHash('sha256').update(x).digest('hex'),modes=['rich','eco','still'];
export function deriveAux(e){
 const pt=(...a)=>path.join(e,...a),power=[],quota=[],native=[],lab=[];
 for(const device of ['desktop','phone']){
  for(const mode of modes){
   const dir=pt('power-'+device,device+'-17-offline-'+mode),a=get(dir+'/actions.json');
   assert(a.ok&&a.errors.length===0);const step=k=>a.steps.find(v=>v.k===k),on=step('01-online'),off=step('02-offline'),network=step('network-cut-warmed-route');
   const game=phase=>get(dir+'/'+phase+'.v21.json'),b=game('01-online'),c=game('02-offline');
   const result=x=>[x.floor,x.first,x.result,x.ticks,x.hp,x.foe];
   const ids=s=>s.relicLifetime.items.map(o=>[o.id,o.used]);assert.equal(b.relicLifetime.slots.weapon,'r1');assert.equal(c.relicLifetime.slots.weapon,'r1');
   assert.deepEqual(ids(b),[['old:relic_wooden_sword',5],['r1',1],['r2',0]]);assert.deepEqual(ids(c),[['old:relic_wooden_sword',5],['r1',2],['r2',0]]);
   assert.deepEqual(result(on),result(off));assert.deepEqual(b.ownedRelics,c.ownedRelics);assert.deepEqual(b.relicStars,c.relicStars);assert.equal(b.towerInk.bouts+1,c.towerInk.bouts);
   assert.deepEqual(a.gestures.flatMap(g=>g.event).filter(g=>!g.trusted||g.p!==(device==='phone'?'touch':'mouse')),[]);assert(a.gestures.length>=12);
   power.push({device,mode,original:b.relicLifetime.slots.weapon,liveUse:[ids(b),ids(c)],fixtureSHA:step('import').sha,field:result(on),offline:result(off),fromSW:network.fromServiceWorker,cached:network.cacheAtCut.length,numberOfInputs:a.gestures.length,episodeDelta:c.towerInk.bouts-b.towerInk.bouts});
  }
  const dir=pt('final-quota',device+'-17'),q=get(dir+'/write-failure.json'),labels=get(dir+'/observations.json').steps.map(s=>s.name);
  assert(labels.includes('10-refused')&&labels.includes('11-restored-and-accepted'));assert.deepEqual(q.recovered.retry.uses,[5,0,0]);quota.push({device,...q});
  for(const n of [0,3,9]){
   const dir=pt('lab-final',device+'-'+n),r=get(dir+'/session.json'),facts=get(dir+'/facts.json'),f=get(dir+'/trial.json'),choice=get(dir+'/choice.json');
   assert.equal(facts.active.sources.length,n);assert.deepEqual(facts.journey.rights,f.rights);
   assert.equal(f.trial.order.length,r.feedRows);assert(f.trial.order.every((v,i,a)=>i===0||v.tick>=a[i-1].tick));assert(f.counts.impacts>0&&f.readOnly);
   assert(f.move.ok&&f.move.carrier.id===facts.id);assert.equal(f.wrongOwner.reason,'unobserved-carrier');
   if(n!==9){assert(choice.ok&&choice.duplicate);assert.equal(choice.after.taken,n+1);assert.equal(choice.after.installed,n);assert.deepEqual(choice.activeBefore,choice.activeAfter);}else assert.equal(choice.code,'no-open-witness');
   lab.push({device,n,uid:facts.id,issued:f.rights.issued,active:facts.active.sources.length,won:f.result.won,ticks:f.result.ticks,hp:f.result.hp,order:f.trial.order.length,firstCastDamage:f.move.contribution.hpDamage,actualHit:f.firstActualHit?.contribution.hpDamage??null,errors:r.errors,inputs:r.trace,clock:f.clock,missing:f.wrongOwner.reason});
  }
 }
 for(const mode of modes){const dir=pt('native-final'),r=get(dir+'/'+mode+'-result.json'),g=get(dir+'/'+mode+'-input.json');assert.deepEqual(r.nativeErrors,[]);assert.deepEqual(g.errors,[]);for(const f of r.captured)assert.equal(sum(fs.readFileSync(dir+'/'+f.file)),f.sha256);
    native.push({mode,version:r.version,heldFor:r.hiddenMillis,trustedHide:r.hiddenStart.events.some(v=>v[0]&&v[1]==='hidden'),trustedShow:r.returned.events.some(v=>v[0]&&v[1]==='visible'),in:r.hiddenStart.vis,out:r.hiddenEnd.vis,before:r.hiddenStart.tick,after:r.hiddenEnd.tick,resumed:r.resumed.tick,paint:[r.hiddenStart.frames,r.hiddenEnd.frames,r.resumed.frames],hiddenPaint:r.resumed.hiddenPaint,detached:r.playwrightDetachedBeforeObservation,closed:r.ourBrowserStopped,ok:r.ok});}
 const ns=get(pt('native-final','summary.json'));assert(ns.ok&&ns.serverStopped);return {power,quota,native,nativeSummary:ns,lab};
}
export function validateAux({power,quota,native,lab}){
 assert.equal(power.length,6);assert.equal(new Set(power.map(x=>x.device+'/'+x.mode)).size,6);
 for(const r of power){assert.deepEqual(r.field,r.offline);assert.deepEqual(r.field,power[0].field);assert.equal(r.field[0],5);assert.equal(r.field[2],'win');assert(r.fromSW>0&&r.cached>0&&r.numberOfInputs>=12&&r.episodeDelta===1);}
 assert.equal(quota.length,2);for(const r of quota){assert.equal(r.before,r.after);assert.equal(r.status,'unavailable');assert.equal(r.slotAfter,r.slotBefore);assert(r.quotaAttempts.length&&r.retrySucceeded);assert.equal(r.recovered.status,'ready');assert.equal(r.recovered.retry.slot,'r1');assert.equal(r.recovered.retry.paidSlot,'r1');}
 assert.equal(native.length,3);for(const r of native){assert(r.ok&&r.trustedHide&&r.trustedShow&&r.detached&&r.closed);assert(r.heldFor>=1500);assert.equal(r.in,'hidden');assert.equal(r.out,'hidden');assert.equal(r.before,r.after);assert(r.resumed>r.after);assert.equal(r.paint[0],r.paint[1]);assert(r.paint[2]>r.paint[1]&&r.hiddenPaint===0);}
 assert.equal(lab.length,6);for(const r of lab){assert.equal(r.n,r.active);assert.equal(r.issued,9);assert.deepEqual(r.errors,[]);assert(r.inputs.length===3&&r.inputs.every(g=>g.trusted));assert.equal(r.clock.perSecond,120);assert(r.order>0);assert.equal(r.missing,'unobserved-carrier');}
 for(const n of [0,3,9]){const d=lab.filter(r=>r.n===n);assert.equal(d.length,2);assert.deepEqual(d.map(a=>[a.ticks,a.hp,a.order,a.firstCastDamage,a.actualHit])[0],d.map(a=>[a.ticks,a.hp,a.order,a.firstCastDamage,a.actualHit])[1]);}
}
