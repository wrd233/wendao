// Second leg: explicit downstream API consumer, NOT a button in the player interface.
// Receives the exact V21 written by the real browser first return (input never edited).
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const [phase,device,ev,source]=process.argv.slice(2);
assert(['baseline','round1','round2','first'].includes(phase)&&['desktop','phone'].includes(device)&&isAbsolute(ev??'')&&isAbsolute(source??''));
assert(relative(resolve(source),ev).startsWith('..'+sep),'must write outside source checkout');
const tools=await import(pathToFileURL(join(source,'docs/development/V8-26B/research/fixture.mjs')));
const { E,get,mount,plan,learn,tx,wood,fit,remove }=tools;
const dir=join(ev,phase,'study-'+device);await fs.mkdir(dir);
const bytes=await fs.readFile(join(ev,phase,'hunt-'+device,'first-settled.v21.json'),'utf8');
const read=JSON.parse(bytes),species='relic_venom_gourd',floor=23;
const at=read.lastSavedAt;Date.now=()=>at;Math.random=E.seededRandom(17);
const sha=b=>createHash('sha256').update(b).digest('hex');
const same=x=>JSON.parse(JSON.stringify(x));
let disk=mount(bytes);assert.equal(disk.raw(),bytes,'input V21 was rewritten on mount');
const bag=s=>E.readLifetime(s).items.filter(x=>x.species===species&&x.phase==='body'&&x.holder==='self');
const matches=bag(get());
const evidence={phase,device,driver:'separate consumer of production Store and actual duel kernel',inputSha256:sha(bytes),floor,simulatedAuthority:'isolated primary-key adapter; no browser or player inventory access'};
if(phase==='baseline'){
 assert.equal(matches.length,0);
 assert(!E.listStudySources26(get(),wood).some(row=>row.species===species));
 evidence.outcome='no physical gourd to observe; did not pay or simulate receipt';
}else{
 assert.equal(matches.length,1);
 const o=matches[0], offer=E.readStudy26(get(),wood,o.id)?.source;
 assert(offer?.canLearn);assert.equal(offer.originSource,o.source);assert.equal(offer.originSource,'tower:23:0:0:tower:23:recover27-'+species+':0');
 const ctl={floor,plan,recordEvents25:true,tape:[]};
 const q=E.previewOriginalAction23(learn(o.id));assert(q.ok,'study preview rejected: '+q.reason);
 const trial=E.beginOriginalTrial23(ctl,q.ticket);assert(trial.ok);
 assert.equal(disk.raw(),bytes,'unpaid preview issued an item or debited balance');
 const denied=E.prepareOriginalRematch24(trial.trial,'after');assert(!denied.ok,'unpaid prospective fight was admitted');
 const beforeBalance=[get().spiritStones,get().relicEssence],payment=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(payment.ok,'atomic study purchase');
 const receipt=E.readOriginalDebit24(q.ticket);assert(receipt,'paid receipt');
 assert.deepEqual(beforeBalance.map((n,i)=>n-[get().spiritStones,get().relicEssence][i]),[48,4]);
 const paid=disk.raw(), learnt=E.readStudy26(get(),wood),keys=E.readFittedStudy26(get(),wood);assert(learnt.learned.some(x=>x.originId===o.id&&x.originSource===o.source));
 assert.deepEqual(keys,{key:offer.key,originId:o.id,originSpecies:species,recipientId:wood});
 const op=E.prepareOriginalRematch24(trial.trial,'after');assert(op.ok&&op.launch(),'real rematch open');
 const actual=E.runInkDuel(op.setup,ctl.tape), settled=op.settle(actual);assert(settled.ok);assert(settled.attestation25?.sameTapeAndResult);
 const authorised=settled.readAcceptedTurn25();assert(authorised);assert.deepEqual(authorised.actual,actual);assert.deepEqual(authorised.view.traces,trial.after.relicEvents);
 assert.equal(get().towerInk.bouts,read.towerInk.bouts+1);assert.deepEqual(bag(get()).map(x=>x.id),[o.id]);
 const after=disk.raw(),unequip=tx(remove());assert.equal(E.readFittedStudy26(get(),wood),null);
 const refit=tx(fit(offer.key));assert.deepEqual(E.readFittedStudy26(get(),wood),keys);
 disk=mount(disk.raw());assert.deepEqual(E.readFittedStudy26(get(),wood),keys);
 const file=async(name,body)=>{await fs.writeFile(join(dir,name),body,{flag:'wx'});return {name,sha256:sha(body)}};
 evidence.outcome='one real gourd, paid existing study, same-enemy actual rematch, unfit / refit / reopen';
 Object.assign(evidence,{id:o.id,origin:o.source,offer,unpaid:denied.reason,debit:receipt,afterLearn:learnedSummary(learnt),fitted:keys,equipAction:'physical equipment UI captured separately by first-native',rerun:same({initiated:true,attestation:settled.attestation25,reason:actual.reason,won:actual.won,ticks:actual.ticks,inputs:actual.tape,traces:authorised.view.traces,resourceDifferences:[unequip.changes,refit.changes]}),states:[await file('after-learn.v21.json',paid),await file('after-actual-rematch.v21.json',after),await file('after-refit-and-reopen.v21.json',disk.raw())]});
}
function learnedSummary(x){return {fitted:x.fitted,learned:x.learned,active:x.active}}
await fs.writeFile(join(dir,'record.json'),JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});console.log(phase,device,evidence.outcome);
