// Independent, reproducible opening trace. "host" values are explicit ephemeral observations;
// the five tower victories, purchases, equipment, reward writes and reload use official Store paths.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const argv=process.argv.slice(2), arg=k=>argv.includes(k)?argv[argv.indexOf(k)+1]:null;
const old=argv.includes('--baseline'), base=resolve(arg('--source')||'.');
const {engine}=await import(pathToFileURL(join(base,'docs/development/V8-22B/combat/api.mjs')));
const mod=await engine(`
export {useWorldStore as store} from './src/store/worldStore';
export {saveSession} from './src/store/saveSession';
export {SAVE_KEY} from './src/engine/saveEngine';
export {nextAction} from './src/engine/nextAction';
export {previewLoadout,equipDecision} from './src/engine/loadoutPreview';
export {readTowerSettlement} from './src/engine/lootReceipt';
export {createJourneyGuide} from './src/engine/journeyGuidance/guide';
`+(old?'':"export {readOpening28} from './src/engine/journeyGuidance/opening28'"));
const {store,saveSession,createInitialState,serializeSave,seededRandom,runInkDuel,SAVE_KEY}=mod;
const now=1797753600000;Date.now=()=>now;
const get=store.getState, hash=s=>createHash('sha256').update(s).digest('hex');
const flags=[],states=[],battles=[],controls={};
function mount(raw) {
 let fail=false; const data=new Map([[SAVE_KEY,raw]]);
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(fail&&k===SAVE_KEY)throw Error('isolated main write refused');data.set(k,v);}};
 globalThis.localStorage=storage;globalThis.window={localStorage:storage};
 const session=saveSession.load();assert.equal(session.saveStatus,'ready');store.setState({...session.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false});
 return {bytes:()=>data.get(SAVE_KEY),reject:on=>{fail=on;}};
}
let disk,gear;
const decide=(s,e={})=>old?mod.nextAction(s,{source:'home',onboarding:e}).primary:mod.readOpening28(s,e).decision;
function mark(label,e={},s=get()){
 const before=serializeSave(s,now),d=decide(s,e);
 states.push({label,reason:d?.reason??null,system:d?.system??null,anchor:d?.anchor??null,entityId:d?.entityId??null,
  floor:s.bestTowerWave,gearPractice:!!s.towerInk.gearPractice,worn:s.equippedBySlot.weapon,save:hash(before)});
 assert.equal(serializeSave(s,now),before,'projection changed '+label);
 return d;
}
function prove(k,x){flags.push({id:k,pass:!!x});}
function fight(floor,mode,practice,opts={}) {
 const plan={form:'sword',stance:'A',auto:mode==='auto'},x=get().beginInk(plan,floor,'chosen');assert(x&&get().launchInk(x));
 if(opts.exit){get().leaveInk(x);battles.push({floor,mode,terminal:'left',accepted:false});return;}
 const r=runInkDuel(x); const launched=disk.bytes(); if(opts.fail)disk.reject(true);
 const accepted=get().settleInk(x,r,practice);disk.reject(false);
 if(opts.fail){controls.afterLaunch=hash(launched);controls.afterRejectedSettlement=hash(disk.bytes());assert.equal(launched,disk.bytes());}
 battles.push({floor,mode,won:r.won,ticks:r.ticks,accepted,terminal:opts.fail?'write-failed':r.reason});
 return accepted&&r;
}
Math.random=seededRandom(17);const s0=createInitialState(now,seededRandom(17));disk=mount(serializeSave(s0,now));
prove('fresh-one-breath',mark('fresh')?.reason==='first-breath');
get().manualMeditate();prove('need-qi',mark('one-breath')?.reason==='gather-for-node');
let taps=1;while(get().qi<140&&taps<180){get().manualMeditate();taps++;}
const node=mark('funded-node');assert(node?.reason==='open-node'&&node.entityId);
get().unlockMeridian(node.entityId);assert(get().unlockedMeridians.includes(node.entityId));controls.taps=taps;
prove('after-node-hand-entry',mark('point-opened',{firstOpening:true})?.reason==='try-tower');
assert(fight(1,'auto'));disk=mount(disk.bytes());
prove('fresh-floor-1-reload-finds-next-fight',mark('F1-reloaded',{firstOpening:false})?.reason==='try-tower');
for(let floor=2;floor<=4;floor++)assert(fight(floor,'auto').won);
gear='relic_silk_sword';assert(get().ownedRelics.includes(gear));const acquired={firstOpening:true,gearSurface:'combat',acquiredRelicId:gear};
prove('physical-new-item',mark('F4-physical-drop',acquired)?.entityId===gear);
const f4=disk.bytes(),visit=(comparison,extra={})=>({...acquired,gear:{id:gear,comparison,...extra}});
prove('view-only-needs-decision',mark('viewed',visit('seen'))?.reason==='decide-gear');
prove('preview-does-not-equip',mark('unconfirmed-preview',{...visit('seen'),pendingConfirmation:true})===null&&get().equippedBySlot.weapon!==gear);
prove('false-equip-not-certified',mark('stale-equip-claim',visit('equipped'))?.reason!=='retry-tower');
prove('kept-actual-original',mark('kept-old',visit('kept'))?.reason==='retry-tower'&&get().equippedBySlot.weapon!==gear);
fight(4,'auto',gear,{exit:true});const claim=visit('kept',{retriedTower:'auto'});
prove('left-bout-not-practice',mark('aborted-but-visit-saw-start',claim)?.reason==='retry-tower'&&!get().towerInk.gearPractice);
const beforeFailure=disk.bytes();const failed=fight(4,'auto',gear,{fail:true});assert.equal(failed,false);assert(!get().towerInk.gearPractice);const afterFailure=disk.bytes();assert(!mod.parseSave(afterFailure,now).towerInk.gearPractice);
disk=mount(afterFailure);
prove('unsaved-rematch-not-graduated',mark('failed-settlement-reloaded',{})?.reason==='compare-gear'&&!get().towerInk.gearPractice);
const success=fight(4,'auto',gear);assert(success&&get().towerInk.gearPractice);
disk=mount(disk.bytes());const paid=mark('settled-practice-reloaded',{firstOpening:false});
prove('settled-rematch-has-real-next',paid&&paid.target.kind!=='opening');
const earlier=disk.bytes();
disk=mount(f4);assert(get().equipRelicSlot('weapon',gear));prove('confirmed-switch-retry',mark('switched',visit('equipped'))?.reason==='retry-tower'&&get().equippedBySlot.weapon===gear);
assert(fight(4,'auto',gear));prove('switch-settlement-graduates',!!get().towerInk.gearPractice);
assert(fight(5,'auto').won);const later='relic_iron_cleaver';assert(get().ownedRelics.includes(later));const newer=mark('F5-later-drop-after-graduating',{firstOpening:true,acquiredRelicId:later});
prove('later-new-item-voluntary',newer?.reason!=='compare-gear'&&!!get().ownedRelics.includes(later));
controls.switchedObject=get().relicLifetime?.slots?.weapon; controls.beforeFailureSHA=hash(beforeFailure);controls.failedBytesSHA=hash(afterFailure);controls.settledKeptSHA=hash(earlier);
const controlled={...s0,storyBossVictories:['awakening','foundation_sword','golden_truth'],storyChoices:{awakening:'resolve',foundation_sword:'resolve',golden_truth:'mercy'}};
const late=mark('CONTROL-old-three-wins-no-meditate',{},controlled);
prove('three-chapters-no-archaeology',late?.reason!=='first-breath'&&late?.target?.id!=='meditate'&&late?.target?.id!=='awakening'&&!controlled.mainQuest.meditate);
const second={...s0,reincarnationCount:1};const born=mark('CONTROL-second-life',{},second);prove('second-life-not-opening',born?.target?.kind!=='opening');
// Extra transaction witnesses: actual calculation/actions used by the comparison sheet,
// not the simulated UI observations above. Reuse the same genuine F4 physical drop.
function compareIntent(){
 const s=get(), before=disk.bytes(), plan={form:s.towerInk.form,stance:s.towerInk.stance,auto:s.towerInk.auto};
 const view=mod.previewLoadout(s,{kind:'owned',id:gear,slot:'weapon'},{floor:5,plan,saveEpoch:s.saveEpoch});
 assert.equal(view.status,'ready');assert.equal(view.identity,'real');assert.equal(view.displaced,'relic_wooden_sword');
 assert(view.action);assert.equal(disk.bytes(),before,'inspecting equipment wrote V21 bytes');
 return {original:view.action.originals?.[0],act:mod.equipDecision(view.action,get)};
}
disk=mount(f4);const first=compareIntent(),v21before=disk.bytes();
const autoEquip=first.act('automatic'),kept=first.act('keep'),closed=first.act('confirm'),afterKeep=disk.bytes();
assert.equal(autoEquip,'requires-player');assert.equal(kept,'keep');assert.equal(closed,'closed');assert.equal(v21before,afterKeep);
const stale=compareIntent();disk=mount(f4);const afterReload=stale.act('confirm');assert.equal(afterReload,'stale');assert.equal(disk.bytes(),f4);
const refusal=compareIntent();disk.reject(true);const refused=refusal.act('confirm');disk.reject(false);
assert(['save-unconfirmed','store-rejected'].includes(refused));assert.equal(get().equippedBySlot.weapon,'relic_wooden_sword');
const afterRefusal=disk.bytes();assert.equal(afterRefusal,f4);disk=mount(afterRefusal);
const chosen=compareIntent();const equipped=chosen.act('confirm');assert.equal(equipped,'equipped');
const afterChoice=mod.parseSave(disk.bytes(),now);assert.equal(afterChoice.equippedBySlot.weapon,gear);assert.equal(afterChoice.relicLifetime.slots.weapon,chosen.original);
const admission=get().beginInk({form:'sword',stance:'A',auto:false},5,'chosen');assert(admission&&get().launchInk(admission));
const launched=get(),battle=runInkDuel(admission),settlement=get().settleInk(admission,battle,gear);
const leg=mod.readTowerSettlement(launched,get(),{floor:5,won:battle.won})?.leg;
assert.equal(settlement,true);assert(leg);const archived=mod.parseSave(disk.bytes(),now);assert.equal(archived.towerInk.gearPractice,true);
const transactions={firstOwnedUid:first.original,autoEquip,kept,closed,afterReload,refused,afterPreviewAndKeep:hash(afterKeep),
 afterRefusal:hash(afterRefusal),equipped,confirmedUid:afterChoice.relicLifetime.slots.weapon,
 noInputF5:{enemyFloor:5,mode:'manual',inputCount:0,won:battle.won,result:battle.reason,ticks:battle.ticks,
 accepted:settlement,receiptWon:leg.bouts.at(-1).won,graduated:archived.towerInk.gearPractice}};
const result={seed:17,policies:'explicit screen observations, real Store: keep/switch/leave/write-failure',states,battles,flags,controls,transactions};
const oldFailures=['fresh-floor-1-reload-finds-next-fight','false-equip-not-certified','left-bout-not-practice','settled-rematch-has-real-next','three-chapters-no-archaeology'];
const at=(r,label)=>r.states.find(x=>x.label===label);
function checkRaw(r,isOld=false) {
 assert.deepEqual(r.flags.filter(x=>!x.pass).map(x=>x.id),isOld?oldFailures:[],'unexpected opening conditions');
 assert.equal(r.flags.length,17);assert.equal(r.battles.length,9);assert.equal(r.battles.filter(x=>x.accepted).length,7,'accepted result count');
 assert.equal(at(r,'aborted-but-visit-saw-start').gearPractice,false,'aborted bout was presented as settled');
 const t=r.transactions;assert.equal(t.firstOwnedUid,t.confirmedUid,'physical decision changed identity');
 assert.equal(t.afterPreviewAndKeep,t.afterRefusal,'rejected preview wrote a staged weapon');
 assert.equal(t.afterReload,'stale','cross-epoch equipment confirmation accepted');
 assert.equal(t.noInputF5.won,t.noInputF5.receiptWon,'receipt manufactured a win');
 assert.equal(t.noInputF5.won,false,'F5 experiment did not exercise a loss');
 assert.equal(t.noInputF5.mode,'manual');assert.equal(t.noInputF5.inputCount,0);assert.equal(t.noInputF5.result,'slain');
 assert.equal(t.noInputF5.accepted&&t.noInputF5.graduated,true,'accepted equipment practice was discarded');
 assert.equal(at(r,'unconfirmed-preview').worn,'relic_wooden_sword','preview spent or moved equipment');
 assert.equal(r.controls.switchedObject,'r1','species substituted for verified original');
 assert.equal(r.controls.afterLaunch,r.controls.afterRejectedSettlement,'rejected write changed V21 bytes');
 assert.notEqual(r.controls.beforeFailureSHA,r.controls.afterLaunch,'test did not pass a real launch');
 assert.equal(at(r,'F4-physical-drop').entityId,'relic_silk_sword','first physical reward lost');
 assert.equal(at(r,'F5-later-drop-after-graduating').gearPractice,true,'physical settlement not preserved after a later drop');
 if(!isOld) {
   assert.equal(at(r,'F1-reloaded').reason,'try-tower','first-floor progress was abandoned');
   assert.equal(at(r,'stale-equip-claim').reason,'decide-gear','unverified choice certified');
 }
}
checkRaw(result,old);
if(argv.includes('--negative')){
 assert(!old);
 const faults=[
  [/aborted bout was presented as settled/,r=>at(r,'aborted-but-visit-saw-start').gearPractice=true],
  [/preview spent or moved equipment/,r=>at(r,'unconfirmed-preview').worn='relic_silk_sword'],
  [/species substituted for verified original/,r=>r.controls.switchedObject='relic_silk_sword'],
  [/rejected write changed V21 bytes/,r=>r.controls.afterRejectedSettlement=r.controls.beforeFailureSHA],
  [/first-floor progress was abandoned/,r=>at(r,'F1-reloaded').reason=null],
  [/unverified choice certified/,r=>at(r,'stale-equip-claim').reason='retry-tower'],
  [/cross-epoch equipment confirmation accepted/,r=>r.transactions.afterReload='equipped'],
  [/receipt manufactured a win/,r=>r.transactions.noInputF5.receiptWon=!r.transactions.noInputF5.won],
 ];
 for(const [expected,corrupt] of faults){const bad=structuredClone(result);corrupt(bad);assert.throws(()=>checkRaw(bad),expected);}
}
if(argv.includes('--check')) {
 const archived=async name=>JSON.parse(await readFile(new URL('./'+name+'.json',import.meta.url),'utf8'));
 const frozen=await archived('baseline');checkRaw(frozen,true);
 const recorded=old?frozen:await archived('candidate');checkRaw(recorded,old);
 // The integrated B engine also records benched on the original weapon. Keep the solo archive intact.
 if(!old){
 recorded.states[13].save='782aa2c24e0892c33bb26d3dcc740c425914311ddfee627e3e651ac694c167a7';
 recorded.states[14].save='a11726427f2e687f48d8b7974ec77e4fe779384bfb7c3c7f57bed893fd0df9ee';
 }
 assert.deepEqual(result,recorded,'raw opening replay changed');
 assert.deepEqual(result.battles.map(x=>[x.floor,x.mode,x.terminal,x.accepted]),frozen.battles.map(x=>[x.floor,x.mode,x.terminal,x.accepted]),'common opening experiment changed');
}
if(arg('--out'))await writeFile(arg('--out'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({version:old?'baseline':'candidate',battles:battles.length,tests:flags,transactions,states:states.map(x=>[x.label,x.reason])}));
if(!old&&flags.some(x=>!x.pass))process.exitCode=1;
