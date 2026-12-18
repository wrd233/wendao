// Independent, read-only checks over an unpacked successful browser evidence directory.
// node inspect-output.mjs <run> : a discarded attempt correctly fails.
import {readFile,stat} from 'node:fs/promises';import {join,resolve} from 'node:path';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const p=resolve(process.argv[2]),json=async f=>JSON.parse(await readFile(f)),sha=x=>createHash('sha256').update(x).digest('hex');
const summary=await json(join(p,'summary.json'));assert(summary.complete&&summary.cleanup.browserClosed&&summary.cleanup.closed);assert(summary.port<4100||summary.port>4108);assert(summary.productionFiles>0&&summary.distSHA.length===64);
const manifest=await json(join(p,'production-manifest.json'));assert.equal(manifest.length,summary.productionFiles);assert.equal(sha(JSON.stringify(manifest)),summary.distSHA);assert.equal(manifest.find(x=>x[0]==='index.html')[1],summary.indexSHA);assert.equal(new Set(manifest.map(x=>x[0])).size,manifest.length);assert(!manifest.some(x=>x[0].startsWith('audit/')));
const receipts=[];
for(const pr of summary.profiles){
 const d=join(p,pr.device+'-'+pr.lane),a=await json(join(d,'actions.json'));
 assert(a.ok);assert.deepEqual(a.errors,[]);assert(a.actions.length>0);assert.deepEqual([a.width,a.height],pr.device==='phone'?[390,844]:[1280,800]);
 for(const c of a.actions)assert(c.events.some(([type,pointer,tr])=>type==='pointerdown'&&tr&&pointer===(pr.device==='phone'?'touch':'mouse')),c.label+' is not a native input');
 for(const x of a.shots){const b=await readFile(join(d,x.label+'.jpg'));assert.equal(sha(b),x.sha256);}
 for(const x of a.saves){const b=await readFile(join(d,x.file));assert.equal(b.length,x.size);assert.equal(sha(b),x.sha256);assert.equal(JSON.parse(b).schemaVersion,21);}
 if(a.video){const videoFile=join(d,a.video.file);assert((await stat(videoFile)).size>1024);assert(a.video.frames>=2&&a.video.frames<=a.video.cap&&a.video.last>=a.video.first);assert((await readFile(videoFile)).toString('ascii',4,8)==='ftyp');}
 if(pr.lane==='frontier'){const initial=await json(join(d,'00-frontier-no-blade.v21.json')),first=await json(join(d,'02-earned-at-fifth-after.v21.json')),again=await json(join(d,'06-rematch-same-fifth-after.v21.json')),back=await json(join(d,'07-reloaded-original-again.v21.json'));assert.equal(initial.bestTowerWave,4);assert.deepEqual(first.ownedRelics.filter(x=>!initial.ownedRelics.includes(x)),['relic_iron_cleaver','relic_silk_sword']);assert.deepEqual(again.ownedRelics,first.ownedRelics);assert.equal(back.equippedBySlot.weapon,'relic_wooden_sword');}
 if(pr.lane==='lifetime'){const load=async n=>(await json(join(d,n+'.v21.json')));const mid=await load('03-mid-strike-before'),resumed=await load('03-mid-strike-after'),charged=await load('09-confirmed-thunder'),free=await load('09-no-second-charge'),after=await load('12-life-two-witness');
 assert.deepEqual(mid.tribulation.companion23,resumed.tribulation.companion23);assert.deepEqual(charged.herbs,free.herbs);assert(charged.relicLifetime.items.some(o=>o.installed&&o.scars[0].choice==='taken'));const candidates=charged.relicLifetime.items.filter(o=>o.species==='relic_wooden_sword');assert.equal(candidates.length,3);assert.equal(candidates.filter(o=>o.innate==='twin'&&o.stars===2&&o.scars.length===0).length,1);
 assert.equal(after.reincarnationCount,1);const tape=await json(join(d,'06-frozen-trial.json'));assert(tape.matchesSubmittedTape);assert.equal(tape.encounter.floor,5);assert(tape.before.result.ticks>0&&tape.after.result.ticks>0);}
 if(pr.lane==='frontier'&&a.steps.some(x=>x.name==='genuine-loss-then-return')){
 const x=a.steps.find(x=>x.name==='genuine-loss-then-return');assert.equal(x.loss.outcome,'loss');assert(x.loss.foe>0);assert.equal(x.after.outcome,'win');assert.equal(x.causalClaim,false);const y=await json(join(d,'11-after-defeat-and-retry-reloaded.v21.json'));assert.equal(y.bestTowerWave,10);assert.equal(y.equippedBySlot.weapon,'relic_wooden_sword');
 }
 if(pr.lane==='lifetime'&&summary.phase==='r2'){
 const bad=a.steps.find(x=>x.name==='targeted-save-fault');assert.equal(bad.failure,'write-not-committed');assert(bad.originalPrimaryBytesUnchanged&&bad.replayedFirstTicket);
 for(const tag of ['07b-pointed-twin','09b-true-thunder']){const x=a.steps.find(x=>x.name==='frozen-vs-actual-'+tag);assert.deepEqual(x.asked,x.played);assert(Number.isInteger(x.played.ticks)&&x.played.ticks>0);}
 const tx=await json(join(d,'transactions.json'));assert(tx.some(x=>x.ok===false&&x.reason==='unchanged'));assert(tx.some(x=>x.ok&&x.duplicate));assert(tx.some(x=>x.ok===false&&x.reason==='write-not-committed'));
 }
 if(pr.lane==='gift'){const proof=a.steps.find(x=>x.name==='genuine-reunion-does-not-return-item');assert(proof&&a.giftComplete);assert.equal(proof.visit.metLife,2);assert.equal(proof.owner,'pupil:1:qingxuan');assert.notEqual(proof.old,proof.newAcquisition);const v=await json(join(d,'04-met-pupil-not-reward.v21.json'));assert.equal(v.relicLifetime.items.find(x=>x.id===proof.old).holder,proof.owner);}
 receipts.push({device:pr.device,lane:pr.lane,screens:a.shots.length,saves:a.saves.length,trustedActions:a.actions.length});
}
console.log(JSON.stringify(receipts));
