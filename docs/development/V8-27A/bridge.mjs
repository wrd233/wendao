// A emits physical V21 bodies; verification independently regenerates them and exercises
// the existing B-observation contract. No linked B-candidate or joined branch is assumed.
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {createHash} from 'node:crypto';
import {join,resolve,isAbsolute,relative,sep,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
const [op,dest,kind]=process.argv.slice(2);
if(!['--emit','--check','--negative'].includes(op)||!isAbsolute(dest??''))throw Error('usage: bridge.mjs --emit|--check ABS_DIR or --negative ABS_DIR [source|swap|save|summary]');
const source=resolve(process.env.V827_SOURCE??fileURLToPath(new URL('../../../',import.meta.url)));
const root=resolve(dest),during=(p,q)=>{const d=relative(p,q);return d===''||(!isAbsolute(d)&&d!=='..'&&!d.startsWith('..'+sep))};
assert(!during(source,root),'outputs must be outside the source checkout');
const phase27='4bf127b3cf09f86664a554ac1fdfc987b624c88b', hash=b=>createHash('sha256').update(b).digest('hex');
const nativeSha='3a7c94d83974ab3b8f90ecdaf08ec088e8d125a2d560e01ed57677cd3a521280';
const readModule=p=>import(pathToFileURL(join(source,p)));
const {E,mount,get,wood,clock,learn,plan,specimen26}=await readModule('docs/development/V8-26B/research/fixture.mjs');
const {frozen26,base:oldCodec}=await readModule('docs/development/V8-26B/research/old-writer.mjs');
const clean=x=>JSON.parse(JSON.stringify(x)), json=x=>JSON.stringify(x,null,2)+'\n';
const eq=(a,b,p)=>assert.deepEqual(a,b,'bridge.'+p);
const floors=new Map([[4,'relic_silk_sword'],[5,'relic_iron_cleaver'],[23,'relic_venom_gourd'],[26,'relic_earth_seal'],[29,'relic_jiuxiao_armor'],[31,'relic_water_mirror']]);
const oldClock=Date.now,oldRng=Math.random;
function fixedTime(t){Date.now=()=>t;Math.random=E.seededRandom(17);}
function original(s,sp){
 const held=E.readLifetime(s).items.filter(o=>o.species===sp&&o.phase==='body'&&o.owner==='self'&&o.holder==='self');
 eq(held.length,1,'physical-original.'+sp);return held[0];
}
function win(f){
 const s=get().beginInk(plan,f,'chosen');assert(s&&s.floor===f&&get().launchInk(s),'formal opening '+f);const r=E.runInkDuel(s);
 assert(r.won&&get().settleInk(s,r),'actual victory was not accepted at floor '+f);assert(!get().settleInk(s,r),'duplicate settlement accepted '+f);
 return {ticks:r.ticks,result:r.reason,won:r.won};
}
async function newInput(){
 const provided=process.env.V827_NATURAL_CHECKPOINT;let wrapper;
 if(provided){assert(isAbsolute(provided),'absolute V827_NATURAL_CHECKPOINT');wrapper=await fs.readFile(provided,'utf8');}
 else{const dir=await fs.mkdtemp(join(tmpdir(),'wendao-hunt27-native-'));try{
   const baseSource=join(dir,'baseline'), generated=join(dir,'generated');await fs.mkdir(baseSource);
   const tree=execFileSync('git',['-C',source,'rev-parse',phase27+'^{tree}'],{encoding:'utf8'}).trim();eq(tree,'35ec5684de3a8f3deda75eb46594dcbc4f570513','frozen-combined-tree');
   const archive=join(dir,'inputs.tar');
   execFileSync('git',['-C',source,'archive','-o',archive,phase27,'src','package.json','package-lock.json','tsconfig.app.json','docs/development/V8-23A/life','docs/development/V8-26B']);
   execFileSync('tar',['-xf',archive,'-C',baseSource]);
   eq(hash(await fs.readFile(join(source,'package-lock.json'))),hash(await fs.readFile(join(baseSource,'package-lock.json'))),'base-lock-differs');
   // Disposable analysis host only: use the already installed, byte-matched original-lock modules read-only.
   await fs.symlink(await fs.realpath(join(source,'node_modules')),join(baseSource,'node_modules'),'dir');
   execFileSync(process.execPath,[join(baseSource,'docs/development/V8-26B/routes.mjs'),'--seed','17','--route','traditional','--out',generated],{cwd:baseSource,stdio:['ignore','ignore','inherit']});
   wrapper=await fs.readFile(join(generated,'checkpoint-realm-10.json'),'utf8');
 }finally{await fs.rm(dir,{recursive:true,force:true});}}
 const row=JSON.parse(wrapper);eq([row.seed,row.label],[17,'realm-10'],'stock-natural-route');eq(hash(row.bytes),nativeSha,'stock-natural-V21.sha256');return row.bytes;
}
const payload=new Map(),caseRows=[],controls=[],trajectory=[],rawBouts=new Map();
function ownFile(name,bytes){if(payload.has(name))eq(payload.get(name),bytes,'shared-state-file');else payload.set(name,bytes)}
function add(id,f,sp,file,bytes){
 const s=E.parseSave(bytes,JSON.parse(bytes).lastSavedAt);assert(s,'V21 refused for '+id);const o=original(s,sp);
 assert(/^tower:/.test(o.source),'non-tower body '+id);ownFile(file,bytes);caseRows.push({id,species:sp,floor:f,objectId:o.id,source:o.source,save:file,sha256:hash(bytes)});
}
async function produce(start){
 const z=JSON.parse(start);eq([z.realmIndex,z.bestTowerWave,z.relicLifetime.items.length],[10,100,11],'earned-baseline');
 fixedTime(clock);const frontier=specimen26();eq(frontier.turns.length,31,'31-actual-first-wins');
 for(const [f,sp] of floors){
   const earned=frontier.turns[f-1];eq([earned.floor,earned.awarded.includes(sp)],[f,true],'true-frontier.'+f);
   add('frontier-'+f,f,sp,'states/frontier31.v21.json',frontier.all);
   const row=caseRows.at(-1);assert(row.source.includes('tower:'+f+':frontier'),row.id+'.birth');
   trajectory.push({caseId:row.id,fixture:'controlled realm/currency only; 31 sequential native battle outcomes',floor:f,ticks:earned.ticks});
 }
 // Each return begins at the same bytes, preserving natural floor, history, wealth and RNG.
 for(const [f,sp] of [...floors].filter(([f])=>f>5)){
   fixedTime(z.lastSavedAt);const d=mount(start),before=get(),n=before.relicLifetime.items.length;assert(!before.ownedRelics.includes(sp),sp+'.not-already-held');
   const turn=win(f),after=d.raw();const id='recovery-'+f;add(id,f,sp,'states/'+id+'.v21.json',after);
   const row=caseRows.at(-1);eq(row.source,'tower:'+f+':0:0:tower:'+f+':recover27-'+sp+':0',id+'.birth');
   eq([get().bestTowerWave,get().towerRewardWave],[before.bestTowerWave,before.towerRewardWave],id+'.no-fake-frontier');
   eq(get().towerInk.bouts,before.towerInk.bouts+1,id+'.one-real-bout');
   assert(get().relicLifetime.items.length>=n+1,id+'.new-original');
   const first=original(get(),sp);win(f);const second=original(get(),sp);
   eq([second.id,second.source],[first.id,first.source],id+'.no-second-original');
   trajectory.push({caseId:id,fixture:'earned traditional realm10 seed17',floor:f,...turn,priorBouts:before.towerInk.bouts,repeatBouts:get().towerInk.bouts,repeatNewBody:false});
 }
 // Exercise a real, frozen pre-26 expanded-study serializer (not a renamed version).
 // Historical personal saves are neither necessary nor present; the old writer receives earned synthetic equipment.
 fixedTime(clock);const old=await frozen26(),read=old.parseSave(frontier.all,clock);assert(read);
 const legacy=old.serializeSave(read,clock),round=E.parseSave(legacy,clock);assert(round);
 const legacyItem=original(round,floors.get(23));add('legacy-held-gourd',23,floors.get(23),'states/legacy-held.v21.json',legacy);
 const oldDisk=mount(legacy),oldBody=original(get(),legacyItem.species),r=win(23),after=original(get(),legacyItem.species);
 eq([after.id,after.source],[oldBody.id,oldBody.source],'legacy-double-reward');
 controls.push({kind:'already-paid-old-writer',writer:oldCodec,nativeAccepted:r.won,source:after.source,objectId:after.id,repeatNewBody:false,afterSha:hash(oldDisk.raw())});
 const blank=JSON.parse(frontier.all);delete blank.relicLifetime;blank.ownedRelics=blank.ownedRelics.filter(x=>x!==floors.get(23));if(blank.lives?.finds)delete blank.lives.finds[floors.get(23)];
 const unknown=JSON.stringify(blank);fixedTime(clock);mount(unknown);assert(win(23).won);assert(!E.readLifetime(get()).items.some(o=>o.species===floors.get(23)&&o.phase==='body'&&o.holder==='self'),'unproven-old-archive must not create an original');
 ownFile('controls/ambiguous-legacy.v21.json',unknown);controls.push({kind:'ambiguous-negative-control',source:'deliberately removed witnesses on an otherwise earned V21; not a historical user save',save:'controls/ambiguous-legacy.v21.json',sha256:hash(unknown),floor:23,nativeAccepted:true,reward:false});
 ownFile('inputs/earned-17.v21.json',start);
 const wrong=caseRows.find(c=>c.id==='frontier-23'),right=caseRows.find(c=>c.id==='recovery-23');
 assert(wrong.objectId!==right.objectId,'negative requires two genuine distinct same-species bodies from their own campaigns');
 const refusals=[{id:'tampered-location',baseCase:right.id,field:'source',claimed:'tower:22:0:0:tower:22:recover27-'+right.species+':0'},
   {id:'same-species-different-original',baseCase:right.id,field:'objectId',claimed:wrong.objectId,realOtherCase:wrong.id},
   {id:'changed-save-bytes',baseCase:right.id,field:'save bytes',mutation:'one trailing ASCII space',originalSha256:right.sha256},
   {id:'doctored-sum',field:'summary.recoveries',claimed:71}];
 ownFile('controls/rejections.json',json(refusals));ownFile('controls/settlements.json',json(controls));ownFile('trajectories.json',json(trajectory));
 // Keep known historical provenance distinct from a legacy save without an original register.
 const fresh=E.createInitialState(clock,E.seededRandom(8)),species=floors.get(4);
 const raw=E.serializeSave({...fresh,ownedRelics:[...new Set([...fresh.ownedRelics,species])]},clock);
 const item=original(E.parseSave(raw,clock),species);
 eq(item.source,'unknown','unwitnessed-legacy');
 const save='states/legacy-unknown.v21.json';
 ownFile(save,raw);
 // B accepts only case evidence. A regenerates this file independently on --check.
 ownFile('manifest.json',json({cases:[...caseRows,{id:'legacy-unknown',floor:0,species,objectId:item.id,
   source:item.source,save,sha256:hash(raw)}]}));
 const manifest={format:'wendao-hunt27-physical-v1',base:phase27,description:'A produces; existing B APIs independently consumed below. Independent B integration not asserted.',cases:caseRows,summary:{frontier:6,recoveries:4,legacy:1,distinctCaseCount:11},naturalInput:{save:'inputs/earned-17.v21.json',sha256:nativeSha},refusalSamples:'controls/rejections.json'};
 return manifest;
}
function checkBody(row,bytes){
 const parsed=JSON.parse(bytes);fixedTime(parsed.lastSavedAt);const d=mount(bytes),phys=original(get(),row.species);
 eq(phys.id,row.objectId,row.id+'.objectId');eq(phys.source,row.source,row.id+'.source');eq([...floors].find(([,s])=>s===row.species)?.[0],row.floor,row.id+'.floor');
 const offer=E.readStudy26(get(),wood,row.objectId)?.source;assert(offer?.canLearn,row.id+'.source is not legally learnable: '+offer?.reason);
 const q=E.previewOriginalAction23(learn(row.objectId));assert(q.ok,row.id+'.preview refused');const t=E.beginOriginalTrial23({floor:row.floor,plan,recordEvents25:true,tape:[]},q.ticket);assert(t.ok);eq(d.raw(),bytes,row.id+'.unpaid-preview-changed-disk');
 const refused=E.prepareOriginalRematch24(t.trial,'after');assert(!refused.ok);
 const start=get(),paid=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(paid.ok);eq([start.spiritStones-get().spiritStones,start.relicEssence-get().relicEssence],[48,4],row.id+'.existing-cost');
 const learnOnDisk=E.parseSave(d.raw(),parsed.lastSavedAt);assert(learnOnDisk);
 eq(E.readFittedStudy26(learnOnDisk,wood)?.originId,row.objectId,row.id+'.paid-origin');
 const turn=E.prepareOriginalRematch24(t.trial,'after');assert(turn.ok&&turn.launch(),row.id+'.physical-rematch');
 const measured=E.runInkDuel(turn.setup,[]),accepted=turn.settle(measured);assert(accepted.ok&&accepted.attestation25?.sameTapeAndResult,row.id+'.unattested-hit');
 const factual=accepted.readAcceptedTurn25();assert(factual);eq(factual.actual,measured,row.id+'.tape');eq(factual.view.traces,t.after.relicEvents,row.id+'.effects-do-not-match');
 const body=original(get(),row.species);eq([body.id,body.source],[row.objectId,row.source],row.id+'.rematch-retains-original');
 const boot=mount(d.raw());assert(boot.raw()&&E.readFittedStudy26(get(),wood)?.originId===row.objectId,row.id+'.post-restart');
 const witness={caseId:row.id,sourceUID:row.objectId,source:row.source,recipient:wood,floor:row.floor,plan,tape:measured.tape,
   actual:sameTurn(measured),attestation:accepted.attestation25,observedImpacts:factual.view.impacts,observedRelicEvents:factual.view.traces};
 const witnessBytes=json(witness),trace='bouts/'+row.id+'.json';rawBouts.set(trace,witnessBytes);
 return {caseId:row.id,objectId:row.objectId,ticks:measured.ticks,won:measured.won,accepted:true,matched:true,traces:factual.view.traces.length,impacts:factual.view.impacts.length,paid:[48,4],nativeOldBInterface:true,trace,traceSha256:hash(witnessBytes)};
}
function sameTurn(r){return {won:r.won,ticks:r.ticks,reason:r.reason,hp:r.hp,enemyHp:r.enemyHp};}
async function validate(dir,expected,neg){
 const doc=JSON.parse(await fs.readFile(join(dir,'audit.json'),'utf8'));let modifiedSave;
 if(neg){
   const row=doc.cases.find(c=>c.id==='recovery-23');if(neg==='source')row.source='tower:22:not-that-fight';
   else if(neg==='swap')row.objectId=doc.cases.find(c=>c.id==='frontier-23').objectId;
   else if(neg==='summary')doc.summary.recoveries=71;else if(neg==='save')modifiedSave=row.save;else throw Error('negative must be source | swap | save | summary');
 }
 eq(doc.cases.map(c=>c.id),expected.cases.map(c=>c.id),'case-list');eq(new Set(doc.cases.map(c=>c.id)).size,11,'case-uniqueness');
 const fits=[];
 for(const row of doc.cases){
  const canon=expected.cases.find(c=>c.id===row.id);
  eq(row.save,canon.save,row.id+'.declared-reference');const place=await fs.realpath(join(dir,row.save));assert(during(await fs.realpath(dir),place),'save outside evidence');
  let bytes=await fs.readFile(place,'utf8');if(modifiedSave===row.save)bytes+=' ';
  eq(hash(bytes),row.sha256,row.id+'.save.sha256');
  // Unknown or mismatched object IDs / origin must be rejected before attempting an action.
  const s=JSON.parse(bytes);const held=original(s,row.species);for(const [field,actual] of [['source',held.source],['objectId',held.id]])eq(actual,row[field],row.id+'.'+field);
  eq(row,canon,row.id+'.canonical-regenerated-record');eq(bytes,payload.get(row.save),row.id+'.independent-production-replay');
  fits.push(checkBody(row,bytes));
 }
 eq(doc.summary,expected.summary,'summary');eq(doc,expected,'manifest');
 for(const [name,body] of payload)eq(await fs.readFile(join(dir,name),'utf8'),body,'raw-recalculation.'+name);
 return fits;
}
try{
 let input;
 if(op==='--emit') input=await newInput();
 else{input=await fs.readFile(join(root,'inputs/earned-17.v21.json'),'utf8');eq(hash(input),nativeSha,'stock-input');}
 const manifest=await produce(input);
 if(op==='--emit'){
   await fs.mkdir(root); // must be new; cannot overwrite a previous evidence pack
   for(const [name,value] of payload){await fs.mkdir(dirname(join(root,name)),{recursive:true});await fs.writeFile(join(root,name),value,{flag:'wx'});}
   await fs.writeFile(join(root,'audit.json'),json(manifest),{flag:'wx'});
 }
 const fits=await validate(root,manifest,op==='--negative'?(kind??'source'):null);
 if(op==='--negative')throw Error('negative control unexpectedly accepted');
 if(op==='--emit'){
   await fs.mkdir(join(root,'bouts'));for(const [p,bytes] of rawBouts)await fs.writeFile(join(root,p),bytes,{flag:'wx'});
   await fs.writeFile(join(root,'base-B-replay.json'),json(fits),{flag:'wx'});
 }else{
   eq(JSON.parse(await fs.readFile(join(root,'base-B-replay.json'),'utf8')),fits,'base-B-real-replay');
   for(const [p,bytes] of rawBouts)eq(await fs.readFile(join(root,p),'utf8'),bytes,'saved-actual-fight.'+p);
 }
 console.log(JSON.stringify({cases:fits.length,measured:fits,output:op==='--emit'?'written':'read-only',actualJointB:false}));
}finally{Date.now=oldClock;Math.random=oldRng;}
