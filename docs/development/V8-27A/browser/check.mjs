// Read-only offline evidence audit. Do not call a runner, replace a save, or refresh a golden file.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const [op,root,one]=process.argv.slice(2);
const phases=['baseline','round1','round2'], devices=[['desktop',1280,800],['phone',390,844]];
assert(['--check','--negative','--hunt-only','--atlas-only'].includes(op)&&path.isAbsolute(root??'')&&(!one||phases.includes(one)||(op==='--hunt-only'&&one==='first')));
const sha=x=>createHash('sha256').update(x).digest('hex');
const get=(d,n)=>{assert.equal(path.basename(n),n,'relative filename');return fs.readFileSync(path.join(d,n));}, raw=(d,n)=>JSON.parse(get(d,n));
const equal=(a,b,k)=>assert.deepEqual(a,b,k);
const target='relic_venom_gourd',source='tower:23:0:0:tower:23:recover27-relic_venom_gourd:0';
const bodies=v=>v.relicLifetime.items.filter(o=>o.species===target&&o.phase==='body'&&o.holder==='self'&&o.owner==='self').map(({id,species,source})=>({id,species,source}));
function photoSize(bytes){
 assert(bytes[0]===255&&bytes[1]===216,'jpeg signature');
 for(let i=2;i+9<bytes.length;){if(bytes[i++]!==255)continue;const m=bytes[i++];if(m===255){i--;continue}const n=bytes.readUInt16BE(i);assert(n>=2,'JPEG length');
 if([192,193,194].includes(m))return [bytes.readUInt16BE(i+5),bytes.readUInt16BE(i+3)];i+=n;}throw Error('JPEG has no dimensions');
}
function scene(dir,record,viewport,established){
 const snaps=new Map();for(const shot of record.shots){
   assert(!snaps.has(shot.name),shot.name+'.duplicates');const photo=get(dir,established?shot.photo:shot.jpg),save=get(dir,shot.save);
   equal(sha(photo),shot.sha256,shot.name+'.photo.sha256');equal(photoSize(photo),viewport,shot.name+'.photo.dimensions');
   equal(sha(save),established?shot.saveSha:shot.saveSha256,shot.name+'.save.sha256');equal(shot.scroll,viewport,shot.name+'.overflow');
   snaps.set(shot.name,{v:JSON.parse(save),bytes:save,screen:shot.screen});
 }return snaps;
}
function playback(dir,name,viewport,scale=1){
 const media=get(dir,name);assert(media.length>15000&&media.readUInt32BE(0)===0x1a45dfa3,'video.header');
 const v=JSON.parse(execFileSync(process.env.FFPROBE||'ffprobe',['-v','error','-show_entries','format=duration:stream=codec_name,width,height','-of','json',path.join(dir,name)],{encoding:'utf8'}));
 const stream=v.streams[0];assert.equal(stream?.codec_name,'vp8','video.codec');
 const pixels=v=>Math.floor(v/scale/2)*2;
 equal([stream.width,stream.height],viewport.map(pixels),'video.viewport');const t=Number(v.format.duration);assert(t>5,'video.duration');return +t.toFixed(2);
}
function valid(rec,id){assert(rec.ok&&!rec.failure&&!rec.errors.length&&!rec.console.some(x=>x.type==='error'),id+'.unexpected-run-failure')}
function hunt(phase,device,w,h,meta){
 const stage=path.join(root,phase),dir=path.join(stage,'hunt-'+device),r=raw(dir,'record.json'),tag=phase+'.'+device,view=[w,h];
 valid(r,tag);equal([r.device,r.phase,r.view.width,r.view.height],[device,phase,...view],tag+'.devices');equal(r.html,meta.html,tag+'.same-build');
 const input=get(dir,'input.v21.json');equal(sha(input),r.naturalInput.rawSha256,tag+'.input');
 equal(input,get(path.join(root,'baseline','hunt-'+device),'input.v21.json'),tag+'.unchanged-nature');
 // Blind, stock route: known source hash at 26B dispatch, never edited/manually granted.
 equal(sha(input),'3a7c94d83974ab3b8f90ecdaf08ec088e8d125a2d560e01ed57677cd3a521280',tag+'.baseline-stock-route');
 const natural=JSON.parse(input);equal([natural.realmIndex,natural.bestTowerWave,natural.towerInk.bouts,natural.relicLifetime.items.length],[10,100,27,11],tag+'.stock-state');
 equal(bodies(natural),[],tag+'.unowned-start');assert(!natural.towerInk.conquered.includes(23));
 const s=scene(dir,r,view,false),f=s.get('first-settled'),e=s.get('repeat-settled'),v=f.v,repeat=e.v;
 const victories=r.actions.filter(a=>a.why==='observed real victory');equal(victories.length,2,tag+'.actual-win-count');
 for(const a of victories)assert(a.caption.includes('第 23 层再破'),tag+'.actual-win');
 equal(r.actions.filter(a=>a.method==='input'&&a.value==='23').length,2,tag+'.formal-select');
 assert(r.actions.some(a=>a.method===(device==='phone'?'tap':'click')&&a.why==='confirm floor selection'));
 equal([v.towerInk.bouts,s.get('refresh').v.towerInk.bouts,repeat.towerInk.bouts],[28,28,29],tag+'.native-bouts');
 for(const q of [v,s.get('refresh').v,repeat]){equal(q.towerRewardWave,natural.towerRewardWave,tag+'.milestone-not-repaid');assert(q.towerInk.conquered.includes(23));}
 const actual=bodies(v);
 const expected=phase==='baseline'?[]:[{id:'r11',species:target,source}];
 // Deliberately falsify the expected birth location only in memory to prove the auditor catches the field.
 if(op==='--negative'&&phase!=='baseline'&&device==='phone')expected[0].source='tower:22:wrong-source';
 equal(actual,expected,tag+'.recovered-original.source');equal(bodies(s.get('refresh').v),actual,tag+'.reload-same-uid');equal(bodies(repeat),actual,tag+'.no-repeat-original');
 equal(repeat.ownedRelics,v.ownedRelics,tag+'.no-extra-equipment');equal(v.relicLifetime.items.length,natural.relicLifetime.items.length+(phase==='baseline'?0:1),tag+'.single-physical');
 const studyDir=path.join(stage,'study-'+device),z=raw(studyDir,'record.json');equal(z.inputSha256,sha(f.bytes),tag+'.native-study-takes-browser-bytes');
 if(phase!=='baseline'){
   const id=actual[0].id,recipient='old:relic_wooden_sword';assert(Object.values(s.get('worn').v.relicLifetime.slots).includes(id),tag+'.worn-existing-UI');
   assert(!Object.values(s.get('unworn').v.relicLifetime.slots).includes(id),tag+'.unworn-existing-UI');
   equal(bodies(s.get('unworn').v),actual,tag+'.unwear-retains-body');
   for(const row of z.states)equal(sha(get(studyDir,row.name)),row.sha256,tag+'.study.save.sha256');
   const paid=raw(studyDir,'after-learn.v21.json'),rematch=raw(studyDir,'after-actual-rematch.v21.json'),reopen=raw(studyDir,'after-refit-and-reopen.v21.json');
   equal([v.spiritStones-paid.spiritStones,v.relicEssence-paid.relicEssence],[48,4],tag+'.study-debit');
   for(const o of [paid,rematch,reopen]){
     const lesson=o.relicLifetime.items.find(k=>k.id===recipient).study26.lessons.find(k=>k.originId===id);
     assert(lesson,tag+'.paid-lesson');equal([lesson.originSpecies,lesson.originSource,lesson.recipientId],[target,source,recipient],tag+'.lesson-origin');
     equal(bodies(o),actual,tag+'.study-retains-donor');
   }
   equal([rematch.towerInk.bouts,reopen.towerInk.bouts],[v.towerInk.bouts+1,v.towerInk.bouts+1],tag+'.durable-rematch');
   assert(z.rerun.attestation.sameTapeAndResult&&z.rerun.won&&z.rerun.traces.length,tag+'.observed-accepted-fight');
   assert(z.unpaid,tag+'.unpaid-refused');
 }else assert(z.outcome.includes('no physical gourd')&&!z.debit,tag+'.study-baseline');
 return {device,actions:r.actions.length,shots:r.shots.length,bouts:[natural.towerInk.bouts,v.towerInk.bouts,repeat.towerInk.bouts],original:actual,seconds:playback(dir,'hunt.webm',view)};
}
// Three further, independently seeded contexts. Do not replace them with the B API bridge.
function atlas(phase,device,w,h,meta,floor,species){
 const view=[w,h],tag=phase+'.'+device+'.F'+floor,dir=path.join(root,phase,'hunt-'+floor+'-'+device),r=raw(dir,'record.json');
 valid(r,tag);equal([r.device,r.phase,r.floor,r.species,r.html,r.view.width,r.view.height],[device,phase,floor,species,meta.html,...view],tag+'.production');
 const input=get(dir,'input.v21.json'),natural=JSON.parse(input);
 equal(input,get(path.join(root,'baseline','hunt-'+device),'input.v21.json'),tag+'.unmodified-input');
 equal(sha(input),'3a7c94d83974ab3b8f90ecdaf08ec088e8d125a2d560e01ed57677cd3a521280',tag+'.stock-hash');
 const bodiesOf=s=>s.relicLifetime.items.filter(a=>a.species===species&&a.phase==='body'&&a.owner==='self'&&a.holder==='self').map(({id,species,source})=>({id,species,source}));
 equal(bodiesOf(natural),[],tag+'.unowned');assert(!natural.towerInk.conquered.includes(floor),tag+'.skipped');
 equal(r.actions.filter(a=>a.method==='input'&&a.value===String(floor)).length,2,tag+'.official-floor-choices');
 const wins=r.actions.filter(x=>x.why==='observed real victory');equal(wins.length,2,tag+'.real-accepted-bouts');
 assert(wins.every(a=>a.caption.includes('第 '+floor+' 层再破')),tag+'.opponent');
 for(const a of r.actions.filter(a=>a.method==='click'||a.method==='tap')){
   assert(a.event?.trusted&&a.event.kind===(device==='phone'?'touch':'mouse'),tag+'.trusted-'+a.why);
   equal(a.method,device==='phone'?'tap':'click',tag+'.input-mode');
 }
 const s=scene(dir,r,view,false),v=k=>s.get(k).v,first=v('first-settled'),refresh=v('refresh'),repeat=v('repeat-settled');
 equal([natural.towerInk.bouts,first.towerInk.bouts,refresh.towerInk.bouts,repeat.towerInk.bouts],[27,28,28,29],tag+'.bout-durability');
 const expected=phase!=='round2'?[]:[{id:'r11',species,source:'tower:'+floor+':0:0:tower:'+floor+':recover27-'+species+':0'}];
 for(const x of [first,refresh,repeat]){equal(bodiesOf(x),expected,tag+'.origin');equal(x.towerRewardWave,natural.towerRewardWave,tag+'.no-frontier-repay');assert(x.towerInk.conquered.includes(floor),tag+'.actually-fought');}
 equal(repeat.ownedRelics,first.ownedRelics,tag+'.no-repeat');
 if(expected.length){const id=expected[0].id;assert(Object.values(v('worn').relicLifetime.slots).includes(id),tag+'.regular-drawer-wear');assert(!Object.values(v('unworn').relicLifetime.slots).includes(id),tag+'.regular-drawer-unwear');equal(bodiesOf(v('unworn')),expected,tag+'.kept');}
 return {device,floor,species,actions:r.actions.length,shots:r.shots.length,original:expected,seconds:playback(dir,'hunt.webm',view)};
}
function ordinary(phase,device,w,h,seed,meta){
 const name=device+'-'+seed,dir=path.join(root,phase,name),r=raw(dir,'record.json'),tag=phase+'.'+name;valid(r,tag);equal([r.device,r.seed,r.phase,r.html],[device,seed,phase,meta.html],tag+'.identity');
 const input=get(dir,'input.v21.json');equal(sha(input),r.input,tag+'.input.sha256');equal(input,get(path.join(root,'baseline',name),'input.v21.json'),tag+'.paired-input');
 assert(r.actions.every(a=>a.method===(device==='phone'?'tap':'click'))&&r.actions.length>=12,tag+'.gestures');
 const m=scene(dir,r,[w,h],true),s=k=>m.get(k).v,loot=s('five'),silk=loot.relicLifetime.items.find(o=>o.species==='relic_silk_sword'),cleaver=loot.relicLifetime.items.find(o=>o.species==='relic_iron_cleaver');
 equal([s('home').bestTowerWave,s('home').realmIndex],[0,0],tag+'.fresh');assert(s('breath').mainQuest.meditate&&s('unsealed').unlockedMeridians.length>s('home').unlockedMeridians.length,tag+'.ordinary-intro');
 equal([loot.bestTowerWave,loot.towerInk.bouts,loot.herbs.green_spirit_grass,loot.herbs.corrosive_vine],[5,5,8,4],tag+'.official-five');
 assert(/tower:4:frontier/.test(silk.source)&&/tower:5:frontier/.test(cleaver.source),tag+'.F4/F5-source');
 const slot=k=>s(k).relicLifetime.slots.weapon,ids=q=>q.relicLifetime.items.map(({id,source,species})=>({id,source,species}));
 equal(slot('decision'),seed===42?slot('five'):silk.id,tag+'.decision');if(seed===73)equal(slot('undo'),slot('five'),tag+'.undo');
 for(const k of ['decision','no-award-preview','replay','manual-loss','manual-retry','refresh']){equal(ids(s(k)),ids(loot),tag+'.not-repaid.'+k);equal(s(k).herbs,loot.herbs,tag+'.materials.'+k);}
 equal(slot('refresh'),seed===17?silk.id:slot('five'),tag+'.reopened-choice');
 equal([s('replay').towerInk.bouts,s('manual-loss').towerInk.bouts,s('manual-retry').towerInk.bouts],[6,7,8],tag+'.actual-rematches');
 for(const k of ['manual-loss','manual-retry'])assert(!s(k).towerInk.auto&&m.get(k).screen.includes('暂退半步'),tag+'.real-manual-loss');
 return {device,seed,actions:r.actions.length,shots:r.shots.length,seconds:playback(dir,'journey.webm',[w,h],2)};
}
function remaining(phase,meta){
 const stage=path.join(root,phase),cold=raw(path.join(stage,'cold'),'network.json'),coldOut=[];
 equal(cold.html,meta.html,phase+'.cold.same-build');
 for(const [device,w,h] of devices){
   const tag=phase+'.'+device,x=cold.measured.find(a=>a.device===device);
   assert(x&&!x.errors.length&&!x.reading.cdpIncomplete.length&&x.reading.timingAvailable,tag+'.cold');
   const names=v=>v.all.map(p=>p.replace(/-[A-Za-z0-9_-]{8}(?=\.(?:js|css)$)/,'')).sort(), size=v=>v.reading.timings.reduce((n,t)=>n+t.decodedBodyBytes,0),ref=raw(path.join(root,'baseline','cold'),'network.json').measured.find(a=>a.device===device);
   equal(names(x),names(ref),tag+'.cold-no-new requests');if(phase==='round2')assert(size(x)<=size(ref),tag+'.cold decoded bytes regressed');
   coldOut.push({device,requests:x.all.length,decoded:size(x),baseline:size(ref)});
   const d=path.join(stage,device+'-restart'),t=raw(d,'record.json');assert(t.ok&&!t.errors.length&&t.html===meta.html,tag+'.restart.ok');
   const resets=t.steps.map(z=>{const bytes=get(d,'boot-'+z.i+'-'+z.hour+'h.v21.json'),photo=get(d,z.shot);equal([sha(bytes),sha(photo)],[z.sha256,z.photoSha],tag+'.restart-bytes');equal(photoSize(photo),[w,h],tag+'.restart-size');const s=JSON.parse(bytes);return [z.hour,s.sweepSerial,s.spiritStones,s.lastSavedAt]});
   equal(resets.map(a=>a.slice(0,3)),[[8,120,571],[7,120,571],[8,120,571],[9,135,633]],tag+'.wall-clock-recovery');equal(resets[0][3],resets[2][3],tag+'.clock-high-water');
   for(const mode of ['rich','eco','still']){
     const dir=path.join(stage,device+'-'+mode+'-resilience'),r=raw(dir,'record.json');assert(r.ok&&r.offline&&r.failures>0&&r.confirmed&&r.diagnostic.includes('不可写')&&!r.errors.length,tag+'.offline.'+mode);
     equal(r.html,meta.html,tag+'.resilience-build');const a=get(dir,'offline-before.v21.json'),b=get(dir,'recovered.v21.json');
     equal(sha(a),r.rejectedPrimarySha,tag+'.refused-primary');assert(!JSON.parse(a).mainQuest.meditate&&JSON.parse(b).mainQuest.meditate,tag+'.recovered-action');
   }
 }
 if(phase==='round2'){
   const d=path.join(stage,'power'),r=raw(d,'record.json');assert(r.ok&&r.rows.length===6&&r.html===meta.html,'power.coverage');equal(sha(get(d,'input.v21.json')),r.fixture,'power.input');
   for(const b of r.rows){
     assert(b.ok&&!b.errors.length&&b.departure?.trusted&&b.hiddenStart.hidden&&b.hiddenEnd.hidden&&b.hiddenEnd.clock-b.hiddenStart.clock>=1000,'power.visibility');
     equal([b.hiddenEnd.draws,b.hiddenEnd.tick],[b.hiddenStart.draws,b.hiddenStart.tick],'power.no-background-frames');assert(!b.resumed.hidden&&b.resumed.draws>b.hiddenEnd.draws&&!b.resumed.duringHide,'power.restored');
     equal(b.result,r.rows[0].result,'power.same-real-outcome');equal(sha(get(d,b.save)),b.sha,'power.on-disk');for(const im of b.images){const bytes=get(d,im.file);equal(sha(bytes),im.sha256,'power.photo');equal(photoSize(bytes),[b.width,b.height],'power.viewport');}
   }
 }
 return coldOut;
}
const result={};
for(const phase of one?[one]:phases){
 const p=path.join(root,phase),meta=raw(p,'dist.json');equal(sha(JSON.stringify(meta.files)),meta.tree,phase+'.manifest');equal(meta.files.length,meta.count,phase+'.manifest.count');
 equal(meta.html,meta.files.find(r=>r.path==='index.html')?.sha256,phase+'.manifest.html');
 assert(meta.files.every(f=>f.bytes>=0&&!f.path.startsWith('/')&&!f.path.split('/').includes('..')),'build path');
 result[phase]={tree:meta.tree};
 if(op!=='--atlas-only')result[phase].hunt=devices.map(([dev,w,h])=>hunt(phase,dev,w,h,meta));
 if((op==='--check'||op==='--atlas-only')&&phases.includes(phase))result[phase].atlas=devices.flatMap(([dev,w,h])=>[[26,'relic_earth_seal'],[29,'relic_jiuxiao_armor'],[31,'relic_water_mirror']].map(([f,sp])=>atlas(phase,dev,w,h,meta,f,sp)));
 if(op==='--check'){result[phase].main=devices.flatMap(([dev,w,h])=>[17,42,73].map(seed=>ordinary(phase,dev,w,h,seed,meta)));result[phase].cold=remaining(phase,meta);}
}
if(op==='--negative')throw Error('negative control never reached: select round1 or round2 with real data');
console.log(JSON.stringify(result,null,2));
