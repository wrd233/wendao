/** Same untouched day-14 input from a completed native 30-day campaign. No forged past
 * Tower flags, wallet, participant, receipt or reserved material. All settlements use real Store. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {E,get,reload,seedSave,setNow,watch,row,routes,fight,plan,byteSave} from './native.mjs';
const k='relic_iron_cleaver',mat='crimson_ginseng',source='tower:5:1:1:tower:5:king:0';
const input=gunzipSync(await readFile(new URL('./observed/life2-f5.v21.json.gz',import.meta.url))).toString();
const origin=JSON.parse(input),now=origin.lastSavedAt,hash=b=>createHash('sha256').update(b).digest('hex');
function begin(){setNow(now);const s=reload(input);assert(s.reincarnationCount===1&&s.bestTowerWave===14);
 assert(!s.towerManualFirstClears.includes(5));assert.equal(E.readLifetime(s).items.find(o=>o.id==='r2').phase,'absent');return s;}
function body(s){return E.readLifetime(s).items.filter(o=>o.species===k&&o.phase==='body'&&o.holder==='self');}
function record(r){const s=get(),stored=E.parseSave(byteSave(),Date.now());assert.deepEqual(stored.herbs,s.herbs);assert.deepEqual(body(stored),body(s));
 return {won:r.won,manual:r.manual,ticks:r.ticks,inputs:r.tape,material:s.herbs[mat]??0,real:body(s).map(o=>[o.id,o.source]),
   priorPhase:E.readLifetime(s).items.find(o=>o.id==='r2')?.phase??null};}
begin();const initial=routes(k),reunion=row(k,'reunion'),dated=row(k,'dated'),originalMode=row(k,'manual-king');
for(const r of [reunion,dated,originalMode]){
 assert(r.facts.requiresManual&&!r.actions[0].enabled);
 assert.equal(r.facts.reason,'manual-input-required');assert.equal(r.facts.inputWitness,'native-manual-input');
}
const rejected=await watch(k,'reunion',true);
assert.deepEqual(rejected,{ok:false,reason:'manual-input-required'});
const prep=row(k,'prepare-manual'),handoff=await E.actHuntRoute28(E.host,prep.id,prep.actions[0].id);
assert.deepEqual(handoff,{ok:true,target:'combat',guide:'tower-enter',floor:5});
assert.deepEqual([prep.facts.controlAttribute,prep.facts.controlValue,prep.facts.nextControlValue],['data-tower','options','auto']);
const auto=record(fight(5,{repeat:true}).result);
assert(auto.won&&!auto.manual&&!auto.real.length&&auto.material===0&&auto.ticks===1338);
begin();get().setPlan({...plan,auto:false});assert.notEqual(routes(k).revision,initial.revision,'saved preference changes exact quote');
assert.equal(row(k,'dated').facts.minBodiesOnWin,0);assert.equal(row(k,'dated').facts.minBodiesOnQualifiedWin,1);
assert.equal(row(k,'reunion').facts.count,0);assert.equal(row(k,'reunion').facts.countOnQualifiedWin,1);
assert((await watch(k,'reunion',true)).ok);const n=get().beginInk({...plan,auto:false},5);
assert(n&&get().launchInk(n));const r1=E.runInkDuel(n,[{tick:1,input:{type:'mode',mode:'auto'}}]);
assert(r1.won&&!r1.manual&&get().settleInk(n,r1));const onlyMode=record(r1);assert.equal(onlyMode.material,0);assert.equal(onlyMode.real.length,0);
begin();get().setPlan({...plan,auto:false});assert((await watch(k,'reunion',true)).ok);
const manual=record(fight(5,{auto:false,mode:'dodge',repeat:true,fake:true}).result);
assert(manual.manual&&manual.won&&manual.ticks===1938);assert.equal(manual.material,2);
assert(manual.real.length===1&&manual.real[0][1]===source&&manual.real[0][0]!=='r2'&&manual.priorPhase==='absent',JSON.stringify(manual));
assert.equal(row(k,'reunion').facts.reason,'entitlement-exhausted');
reload(byteSave());assert(!(await watch(k,'reunion',true)).ok);fight(5);assert.equal(body(get()).length,1);assert.equal(get().herbs[mat],2);
// Separate state marked as a constructed pre-F5 gate; no parallel inference, price or success is invented.
reload(seedSave(1,2,4,{herbs:{}}));
const newDated=row(k,'dated');assert.equal(newDated.facts.stage,'frontier');assert(newDated.actions[0].enabled);
assert(!newDated.facts.requiresManual&&newDated.facts.minBodiesOnWin===1);
const normalSilk=row('relic_silk_sword','reunion');assert(normalSilk.actions[0].enabled&&!normalSilk.facts.requiresManual);
const r2=fight(5,{repeat:true}).result;
assert(r2.won&&!r2.manual&&body(get()).length===1&&body(get())[0].source.includes(':frontier:'));
const frontier={ticks:r2.ticks,source:body(get())[0].source,manual:r2.manual,real:body(get())[0].id};
const evidence={scope:'same exact V21 of native simulated seed17 day14; maiden frontier separate controlled gate',
 inputSHA:hash(input),matched:[auto,onlyMode,manual],frontier,archivedR2StillAbsent:true,repeatMinted:0,rejected,prepare:handoff};
console.log(JSON.stringify({inputSHA:evidence.inputSHA,sameWorldTiers:evidence.matched.map(a=>[a.won,a.manual,a.ticks,a.real.length,a.material]),frontier,repeatMinted:0}));
if(process.argv[2]==='--check'){
 const p=process.argv[3]??new URL('./observed/manual-reunion.json',import.meta.url);assert.deepEqual(evidence,JSON.parse(await readFile(p,'utf8')));
}else if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(evidence,null,2)+'\n');
