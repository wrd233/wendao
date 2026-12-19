/** No writes. Without downloaded files re-execute the actual controlled journey in RAM.
 * With a directory, recalculate against the raw V21s, sealed openings, raw tapes and real impact logs. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
const dir=process.argv[2];
if(!dir)await import('./observations.mjs');
else{
 const json=async(name)=>JSON.parse(await readFile(join(dir,name+'.json'),'utf8'));
 const {engine}=await import('../../V8-22B/combat/api.mjs');
 const E=await engine(`export * from './src/engine/equipmentJourney/lifetime/appearance25';
 export * from './src/engine/equipmentJourney/lifetime/fightFeed25';
 export {relicTrail} from './src/engine/towerInk/lifetime';
 export {trialBattleFacts24} from './src/engine/equipmentJourney/lifetime/battleFacts';`);
 const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const {id,samples,clock,frames}=await json('manifest'),payments=await json('transactions'),signed=await json('rematch'),rites=await json('rites');
 assert.equal(samples.length,8);assert.equal(new Set(samples.map(s=>s.label)).size,8);assert.equal(rites.filter(r=>r.kind==='breakthrough').length,9);
 for(const item of samples){
   const bytes=await json(item.label),s=E.parseSave(JSON.stringify(bytes.v21),clock);assert(s);const f=E.readOriginalAppearance25(s,id);assert(f);
   // Compare JSON-domain data: parsed evidence naturally lacks undefined optional keys.
   assert.deepEqual(JSON.parse(JSON.stringify(f)),bytes.facts,item.label);
   assert.deepEqual([f.id,hash(f),f.journey.rights.taken],[id,item.sha,item.rights.taken]);
 }
 assert.deepEqual(samples.map(s=>s.rights.taken),[0,0,0,0,3,9,9,9]);
 function validate(full,expected){
   const {resolvedOpening:setup,actual,facts,timeline,selectedClip,missedClip}=full;
   assert.equal(timeline.floor,expected.floor);assert.equal(timeline.clock.perSecond,120);
   const a=E.createArena(setup);
   // Independent access to the sealed kernel, not its trace projection or a precomputed result.
   let cursor=0;const casts=[],warnings=[],playhead=new Map(full.playhead.map(p=>[p.tick,p]));
   function verifyFrame(){
     const p=playhead.get(a.tick);if(!p)return;
     assert.deepEqual([a.player.x,a.player.y,a.player.hp,a.player.shield,a.status],
       [p.player.x,p.player.y,p.player.hp,p.player.shield,p.status],'actor position mismatch');
     assert.deepEqual(a.enemies.map(e=>[e.id,e.x,e.y,e.hp,e.poise,e.spawnTick<=p.tick]),p.enemies.map(e=>[e.id,e.x,e.y,e.hp,e.poise,e.entered]));
     const flights=(a.living??[]).flatMap(({channel,spec},lane)=>channel.flights.map(f=>({f,spec,lane})));
     assert.equal(p.strands.length,flights.length);
     for(const [i,{f,spec,lane}] of flights.entries()){
       const line=p.strands[i],r=Math.max(0,Math.min(1,(a.tick-f.start)/Math.max(1,f.arrives-f.start))),l=1-r;
       assert.deepEqual([line.objectId,line.lane,line.root,line.strand,line.start,line.intendedArrival],[spec.objectId,lane,f.root,f.id,f.start,f.arrives]);
       for(const axis of ['x','y'])assert(Math.abs(line.at[axis]-(l*l*f.from[axis]+2*l*r*f.via[axis]+r*r*f.to[axis]))<1e-9,'projectile coordinate mismatch');
     }
   }
   verifyFrame();
   while(a.status==='running'){
     while(actual.tape[cursor]?.tick===a.tick+1)E.queueInput(a,actual.tape[cursor++].input);
     E.stepArena(a);verifyFrame();
     for(const v of a.effects)if(v.start===a.tick)casts.push({...v,from:{...v.from},to:{...v.to}});
     for(const v of a.hazards)if(v.start===a.tick)warnings.push({...v,from:{...v.from},to:{...v.to}});
   }
   const clean=x=>JSON.parse(JSON.stringify(x));
   assert.equal(cursor,actual.tape.length);
   assert.deepEqual(clean(E.inkResult(a)),actual,'terminal/replay');
   assert.deepEqual(clean(E.trialBattleFacts24(a)),facts,'terminal facts');
   assert.deepEqual(clean(a.log),timeline.impacts,'impact stream mismatch');
   assert.deepEqual(clean(E.relicTrail(a)),timeline.traces,'carrier stream mismatch');
   assert.deepEqual(clean(casts),timeline.casts,'cue mismatch');assert.deepEqual(clean(warnings),timeline.warnings,'warning mismatch');
   assert.deepEqual(clean(a.decisions),timeline.decisions,'decision mismatch');assert.deepEqual(clean(a.inputs),timeline.inputs,'tape mismatch');
   assert.equal(hash(E.inkResult(a)),expected.resultsDigest);assert.equal(hash(E.relicTrail(a)),expected.traceDigest);
   const mapping={impact:timeline.impacts,relic:timeline.traces,cast:timeline.casts,warning:timeline.warnings,decision:timeline.decisions,input:timeline.inputs,bank:timeline.bank};
   for(const [name,rows] of Object.entries(mapping)){
     const indices=timeline.order.filter(x=>x.track===name);
     assert.equal(indices.length,rows.length);assert.equal(new Set(indices.map(x=>x.index)).size,rows.length);
     for(const r of indices)assert.equal(r.tick,rows[r.index].tick??rows[r.index].start);
   }
   assert.equal(timeline.order.length,Object.values(mapping).reduce((n,x)=>n+x.length,0));
   assert(timeline.order.every((r,i)=>!i||r.tick>=timeline.order[i-1].tick));
   assert(selectedClip.strands.every(x=>x.end));assert.deepEqual(clean(E.readOriginalMove25(timeline,selectedClip.key)),selectedClip,'clip mismatch');
   if(missedClip)assert.deepEqual(clean(E.readOriginalMove25(timeline,missedClip.key)),missedClip,'miss clip mismatch');
 }
 const off=await json('live-different-input');assert.equal(off.receipt.comparison,'different-input');assert.equal(off.receipt.sameTapeAndResult,false);
 assert.equal(off.source,'accepted-turn-replay');assert.notDeepEqual(off.actual.tape,off.forecast.tape);
 const live=E.createArena(off.sealed);let lc=0;
 while(live.status==='running'){while(off.actual.tape[lc]?.tick===live.tick+1)E.queueInput(live,off.actual.tape[lc++].input);E.stepArena(live)}
 assert.deepEqual(JSON.parse(JSON.stringify(E.inkResult(live))),off.actual,'off-script actual result');
 assert.deepEqual(JSON.parse(JSON.stringify(live.log)),off.timeline.impacts,'off-script actual impacts');
 assert.deepEqual(JSON.parse(JSON.stringify(E.relicTrail(live))),off.timeline.traces,'off-script actual relics');
 assert.deepEqual(off.actual.tape,off.timeline.inputs);assert.equal(off.timeline.terminal.tick,off.actual.ticks);
 const rows=await Promise.all(frames.map(async expected=>{const full=await json('fight-'+expected.side);validate(full,expected);return full}));
 const wrong=structuredClone(rows[1]);const damaged=wrong.timeline.impacts.find(h=>h.target>0&&h.actual>0);assert(damaged);
 damaged.actual+=17;assert.throws(()=>validate(wrong,frames[1]),/impact stream mismatch/,'forged effect must be rejected');
 assert.equal(signed.usesAfter,signed.usesBefore+1);assert.equal(signed.accepted.attestation25.sameTapeAndResult,true);
 assert.equal(signed.accepted.attestation25.floor,rows[1].context.floor);assert.equal(signed.debit.objectId,id);
 assert(signed.debit.changes.some(x=>x.resource==='herb:green_spirit_grass'&&x.change===-1));
 assert.equal(payments.filter(tx=>tx.action.type==='life'&&tx.action.action.kind==='take').length,9);
 console.log(JSON.stringify({replayedNamedOriginal:id,snapshots:samples.length,fullFights:rows.length,
     events:rows.reduce((n,r)=>n+r.timeline.order.length,0),offScriptRealTurn:{ticks:live.tick,events:off.timeline.order.length,
     distinctInputs:true},mismatchedDamageRejected:true,rawAuthority:'official runtime',evidenceReadOnly:true}));
}
