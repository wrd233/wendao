// Read-only V8-27B original-browser verifier. No game server, no writes and no network.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {verifyField27} from './field-raw.mjs';
import {verifyEarly27} from './early-raw.mjs';
import {verifyTransport27} from './transport-raw.mjs';
const d=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2);
const read=(f)=>JSON.parse(fs.readFileSync(f)),hash=(b)=>createHash('sha256').update(b).digest('hex'),file=(f)=>hash(fs.readFileSync(f));
const devices=['desktop','phone'],wood='old:relic_wooden_sword',silk='r1',names=['base','r1','first','final'];
const media=(f)=>JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=codec_name,width,height,avg_frame_rate:format=duration','-of','json',f],{encoding:'utf8'}));
const eq=(a,b,msg)=>assert.deepEqual(a,b,msg);
function verifyJourney(root,phase,dev,seed){
  const base=path.join(root,phase),p=path.join(base,dev+'-'+seed),a=read(p+'/observations.json'),st=new Map(a.steps.map(s=>[s.name,s]));
  const live=n=>read(p+'/'+n+'.live.json'),disk=n=>read(p+'/'+n+'.v21.json');
  const x=a.actions.flatMap(g=>g.events);
  eq([a.device,a.seed,a.errors,a.flowComplete],[dev,seed,[],true],p);
  assert(a.console.every(q=>q[1]!=='error'));assert(a.actions.every(q=>q.events?.length));assert(x.every(e=>e.trusted&&e.pointer===(dev==='phone'?'touch':'mouse')));
  eq(a.viewport,dev==='phone'?{width:390,height:844}:{width:1280,height:800});assert(x.length>=15);
  for(const [name,sha] of a.hashes)assert.equal(file(p+'/'+name),sha,'evidence digest '+name);
  const enc=media(p+'/continuous.webm'),v=enc.streams[0],seconds=Number(enc.format.duration);
  eq([v.codec_name,v.width,v.height,v.avg_frame_rate],['vp8',...(dev==='phone'?[390,844]:[800,500]),'25/1']);
  assert(seconds*1000>=.9*a.elapsedMs&&seconds*1000<=1.2*a.elapsedMs,'incomplete continuous recording');
  assert.equal(a.videoBytes,fs.statSync(p+'/continuous.webm').size);assert(fs.statSync(p+'/input-trace.zip').size>2048);assert(a.cold.timingAvailable);eq(a.cold.cdpIncomplete,[]);
  for(const s of a.steps){eq(s.scroll,s.size);eq(s.size,[a.viewport.width,a.viewport.height]);}
  eq(a.distSHA,hash(JSON.stringify(read(base+'/dist-manifest.json'))));
  assert.equal(live('00-home').towerInk.bouts,0);assert.equal(live('01-qi').mainQuest.meditate,'claimed');
  assert(!live('00-home').unlockedMeridians.includes('qi_1')&&live('03-opened').unlockedMeridians.includes('qi_1'));
  if(seed)assert.equal(a.initialSHA,file(p+'/initial.v21.json'));else assert(!fs.existsSync(p+'/initial.v21.json')&&!a.initialSHA);
  const purse=s=>[s.spiritStones,s.herbs.green_spirit_grass,s.herbs.corrosive_vine,s.ownedRelics];
  const opening=live('07-five'), award=purse(opening);
  eq(opening.relicLifetime.items.map(o=>[o.id,o.species]),[[wood,'relic_wooden_sword'],[silk,'relic_silk_sword'],['r2','relic_iron_cleaver']]);
  assert.match(opening.relicLifetime.items[1].source,/^tower:4:/);assert.match(opening.relicLifetime.items[2].source,/^tower:5:/);
  if(seed)eq(award.slice(0,3),[405,8,4],'combined V8-27 F5; not separate old C 9/3');
  const expected=seed===42||seed===73?wood:silk;
  for(const [n,sid,bouts,delta] of [['07-five',wood,5,0],['08-compare',wood,5,0],['09-trial',wood,5,0],['10-decision',seed===42?wood:silk,5,0],...(seed===73?[['11-undo',wood,5,0]]:[]),
    ['12-rematch-live',expected,6,0],['13-rematch',expected,6,1],['15-loss',expected,7,2],['16-retry-live',expected,8,2],['17-retry-loss',expected,8,3],['19-reloaded',expected,8,3]]){
    const step=st.get(n),g=live(n),saved=disk(n);
    eq([g.relicLifetime.slots.weapon,saved.relicLifetime.slots.weapon],[sid,sid],n+' actual and durable identity');
    const uses=(s)=>s.relicLifetime.items.map(o=>[o.id,o.used]);const desired=[[wood,5+(sid===wood?delta:0)],[silk,sid===silk?delta:0],['r2',0]];
    eq(uses(g),desired,'wrong original acquired experience '+n);eq(uses(saved),desired,'wrong persisted experience '+n);
    eq(step.carriers.map(c=>c.id),[sid],n+' real combat carriers');assert.equal(g.towerInk.bouts,bouts);eq(purse(g),award,n+' repeat reward');
  }
  const turns=['07-five','13-rematch','15-loss','17-retry-loss'].map(n=>st.get(n).outcome);
  eq(turns.map(t=>t.outcome),['win','win','loss','loss']);assert(turns.every(t=>Number(t.floor)===5&&Number(t.ticks)>0));
  return {phase,dev,seed,dist:a.distSHA,initial:a.initialSHA??null,shots:a.hashes.filter(q=>q[0].endsWith('.jpg')).length,gestures:x.length,seconds,video:file(p+'/continuous.webm'),trace:file(p+'/input-trace.zip'),chromium:a.browser,turns:turns.map(t=>[t.outcome,+t.ticks,+t.remainingHp,+t.remainingEnemyHp]),award:award.slice(0,3),coldRaw:a.cold.timings.reduce((s,e)=>s+e.decodedBodyBytes,0),coldWireBody:a.cold.observedTimingBodies};
}
function cold(root,phase,dev){const path0=path.join(root,phase+'-cold',dev+'.json'),a=read(path0);assert(a.ok&&a.noInput);eq(a.errors,[]);
 const first=a.readings[0],last=a.readings.at(-1);assert(last.at>=11950&&last.storage.length>1);
 for(const s of [first,last])assert(s.observed.length>=1&&s.uniqueWorkerAndPageBytes>=s.uniquePageBytes&&s.union.every(x=>x==='/'||/\.(js|css)$/.test(x)));
 return {phase,dev,quiet:first.uniquePageBytes,quietCount:first.observed.length,tail:last.uniqueWorkerAndPageBytes,tailCount:last.union.length,sha:file(path0)};}
function verifySeat(root,phase,dev){const p=path.join(root,phase+'-seat',dev),r=read(p+'/seat.json');assert(r.ok&&r.oldStoreAtomic);assert(r.events.some(e=>e[0]&&String(e[2]).includes('卸下')));
 const stages=r.snapshots.map(x=>{const l=read(p+'/'+x.name+'.live.json'),s=read(p+'/'+x.name+'.v21.json');eq(x.storage,file(p+'/'+x.name+'.v21.json'));eq([l.saveStatus,l.equippedBySlot.weapon,l.relicLifetime.slots.weapon],x.live);eq([s.equippedBySlot.weapon,s.relicLifetime.slots.weapon],x.disk);return x;});
 const [a,b,c,z]=stages;assert.equal(a.storage,b.storage);assert(b.tries>0);for(const q of stages)eq([q.live[2],q.disk[1]],[wood,wood],'unwritten empty seat');eq(b.credits,a.credits);return {asset:file(p+'/continuous.webm'),n:stages.length,steps:r.actions.length,tries:b.tries};}
function power(root,phase,dev){const rows=[];for(const m of ['rich','eco','still']){const p=path.join(root,phase+'-power-'+dev,dev+'-17-offline-'+m),r=read(p+'/actions.json');
 assert(r.ok);eq(r.errors,[]);const steps=(n)=>r.steps.find(s=>s.k===n),a=steps('01-online'),b=steps('02-offline');const result=q=>[q.floor,q.result,q.ticks,q.hp,q.foe];eq(result(a),result(b));eq(r.physicalCut.sentBytes,0);
 assert(steps('network-cut-warmed-route').fromServiceWorker>0);for(const [name,sha] of r.saves)assert.equal(file(p+'/'+name+'.v21.json'),sha);
 const s=read(p+'/01-online.v21.json'),z=read(p+'/02-offline.v21.json');eq(s.relicLifetime.slots.weapon,silk);eq(z.relicLifetime.slots.weapon,silk);eq(s.relicLifetime.items.map(o=>o.used),[5,1,0]);eq(z.relicLifetime.items.map(o=>o.used),[5,2,0]);eq(z.towerInk.bouts,s.towerInk.bouts+1);
 assert(r.gestures.every(g=>g.event.some(e=>e.trusted&&e.p===(dev==='phone'?'touch':'mouse')))); rows.push({m,result:result(a),bytes:r.physicalCut.sentBytes,wireMisses:r.transportMessages.length});}
 eq(rows.map(v=>v.result),[rows[0].result,rows[0].result,rows[0].result]);return rows;}
function background(root,phase){const p=path.join(root,phase+'-native');const sum=read(p+'/summary.json');assert(sum.ok&&sum.serverStopped);const z=[];
 for(const m of ['rich','eco','still']){const r=read(p+'/'+m+'-result.json');assert(r.ok&&r.playwrightDetachedBeforeObservation&&r.ourBrowserStopped);assert(r.hiddenMillis>=1500);eq(r.hiddenStart.vis,'hidden');eq(r.hiddenEnd.vis,'hidden');eq(r.hiddenStart.frames,r.hiddenEnd.frames);eq(r.hiddenStart.tick,r.hiddenEnd.tick);assert(r.resumed.frames>r.hiddenEnd.frames&&r.resumed.tick>r.hiddenEnd.tick);eq(r.resumed.hiddenPaint,0);assert(r.hiddenStart.events.some(a=>a[0]&&a[1]==='hidden')&&r.returned.events.some(a=>a[0]&&a[1]==='visible'));for(const f of r.captured)eq(file(p+'/'+f.file),f.sha256);z.push([m,r.hiddenMillis,r.hiddenStart.frames,r.hiddenEnd.frames,r.resumed.frames]);}
 return {dist:sum.distSHA,host:sum.evidenceScope,cells:z};}
function quota(root,phase,dev){const p=path.join(root,phase+'-quota',dev+'-17'),q=read(p+'/write-failure.json');eq(q.status,'unavailable');assert(q.quotaAttempts.length&&q.retrySucceeded);eq(q.before,q.after);eq(q.slotAfter,q.slotBefore);eq(q.recovered.retry.slot,'r1');eq(q.recovered.retry.paidSlot,'r1');const l=read(p+'/10-refused.live.json'),s=read(p+'/10-refused.v21.json');eq(l.relicLifetime.slots.weapon,s.relicLifetime.slots.weapon);eq(q.after,file(p+'/10-refused.v21.json'));return [q.slotBefore,q.slotAfter,q.recovered.retry.slot,q.quotaAttempts.length];}
function unvisited(root,phase,dev,when){
  const p=path.join(root,phase+'-unvisited-'+when,dev),a=read(p+'/unvisited.json');
  assert(a.ok&&a.recoveredPreparation&&a.walletAndBoutsUnchanged);
  assert(!a.originSentBefore.some(f=>/\/TowerPreparation-.*\.js$/.test(f)));
  eq(a.physicalCut.sentBytes,0);assert(a.chronology.length===4);
  const wallet=s=>[s.towerInk.bouts,s.spiritStones,s.relicEssence,s.relicLifetime.slots.weapon,s.herbs.green_spirit_grass,s.herbs.corrosive_vine];
  const paid=a.chronology.map(x=>wallet(read(p+'/'+x.name+'.v21.json')));assert(paid.every(s=>JSON.stringify(s)===JSON.stringify(paid[0])));
  return {dev,when,shell:a.offlineShell,usableHome:a.usableOfflineHub,prep:a.unwarmedPreparationMounted,recovered:a.recoveredPreparation};
}
function verifyMirror(root,phase,dev,arm){const d=path.join(root,phase+'-mirror'),p=path.join(d,dev+'-'+arm),inputs=read(d+'/inputs.json'),o=read(p+'/observations.json'),raw=k=>read(p+'/'+k+'.v21.json'),j=k=>read(p+'/'+k+'.json'),items=s=>s.relicLifetime.items,old=s=>items(s).find(x=>x.id===wood),ids=inputs.ids,amount=(s)=>[s.spiritStones,s.relicEssence];const fixture=arm==='pay'?inputs.beforePayment:inputs.common;
 eq(o.viewport,dev==='phone'?{width:390,height:844}:{width:1280,height:800});eq([o.ok,o.dev,o.scenario,o.fixture,o.errors],[true,dev,arm,hash(fixture),[]]);assert.equal(o.steps.length,o.events.length);assert(o.events.every((x,i)=>x.t&&x.p===(dev==='phone'?'touch':'mouse')&&x.id===o.steps[i].id));
 for(const s of o.steps){eq([s.sha,s.photo,s.data],[file(p+'/'+s.id+'.v21.json'),file(p+'/'+s.id+'.jpg'),file(p+'/'+s.id+'.json')]);}const steps=o.steps.map(s=>s.id);if(phase==='final')assert(o.steps.every(x=>x.readable?.horiz&&x.readable.top>=0&&x.readable.bottom<=x.readable.viewport),'all five arms and acknowledged receipts visible at test viewport');eq(steps,arm==='pay'?['inspect','wrong','pay','refit']:['inspect','wrong','practice','choose','battle']);eq(file(p+'/inspect.v21.json'),o.fixture);eq(file(p+'/wrong.v21.json'),o.fixture);const opts=j('wrong').opt;assert(Object.values(opts).every(v=>!v.ok&&v.reason==='missing-exact-original'));assert(j('wrong').unchanged&&j('inspect').unchanged);
 const enc=media(p+'/continuous.webm');eq(enc.streams[0].codec_name,'vp8');assert(+enc.format.duration>0);assert(fs.statSync(p+'/input-trace.zip').size>1024);
 const s0=raw('inspect');const item=(s,id)=>items(s).find(x=>x.id===id);assert.equal(item(s0,ids.natural).species,'relic_water_mirror');assert.match(item(s0,ids.natural).source,/^tower:31:/);eq(s0.relicLifetime.slots.weapon,wood);
 const observed={dev,arm,fixture:o.fixture,shots:o.steps.length,gestures:o.events.length,seconds:Number(enc.format.duration),video:file(p+'/continuous.webm'),sources:file(d+'/sources.json')};
 if(arm==='pay'){const p1=raw('pay'),p2=raw('refit');assert(!old(s0).study26);for(const s of [p1,p2]){eq(old(s).study26.lessons.map(l=>[l.key,l.originId,l.recipientId]),[['mirror-turn',ids.natural,wood]]);eq(old(s).study26.fitted,'mirror-turn');eq(s.towerInk.bouts,s0.towerInk.bouts);eq(s.relicLifetime.slots,s0.relicLifetime.slots);}eq(amount(s0).map((v,i)=>v-amount(p1)[i]),[48,4]);eq(amount(p1),amount(p2));eq([j('pay').price,j('refit').price],[{stones:48,essence:4},{stones:0,essence:0}]);return {...observed,wallet:[amount(s0),amount(p1),amount(p2)]};}
 eq(file(p+'/practice.v21.json'),o.fixture);const inp=inputs.witness[arm], z=j('practice'),b=j('battle'),selected=raw('choose'),after=raw('battle');eq(z.runs.map(x=>x.arm),['keep','plain','natural','forged','borrow']);eq(z.runs.filter(x=>x.result.won).map(x=>x.arm),[arm],'selected UID failed reversal');assert(z.unchanged&&z.runs.every(x=>x.actualDebit===null&&x.tapeAll&&x.outcome==='unpaid-tower-rehearsal'));const winning=z.runs.find(x=>x.arm===arm);
 for(const [tag,id] of [['natural',ids.natural],['forged',ids.forged],['plain',ids.plain]]){eq(item(s0,id).species,'relic_water_mirror');assert(item(s0,id).owner===item(after,id).owner);const asp=j('inspect').state.mirrors.find(m=>m.id===id);eq(asp.aspect,tag==='natural'?1:tag==='forged'?2:0);}
 eq(b.result,winning.result);eq(b.hits,winning.hits);eq(b.result.tape,inp.tape);eq(b.cursor,inp.tape.length);eq(b.result.ticks,{natural:944,forged:1632,borrow:4050}[arm]);eq(after.towerInk.bouts,s0.towerInk.bouts+1);eq(selected.towerInk.bouts,s0.towerInk.bouts);eq(amount(selected),amount(s0));const firstManual=arm!=='forged';eq(after.spiritStones-selected.spiritStones,{natural:292,forged:0,borrow:352}[arm]);eq(after.relicEssence,selected.relicEssence);eq(after.immortalSeekTokens-selected.immortalSeekTokens,Number(firstManual));eq(after.towerManualFirstClears,firstManual?[...selected.towerManualFirstClears,inp.floor]:selected.towerManualFirstClears);eq(after.towerRewardWave,selected.towerRewardWave);eq(old(after).used,old(s0).used+1);if(arm==='borrow'){eq(selected.relicLifetime.slots,{weapon:wood});eq(old(selected).study26.fitted,'mirror-turn');}else{eq(selected.relicLifetime.slots,{weapon:wood,armor:ids[arm]});}eq(selected.relicLifetime.slots,after.relicLifetime.slots);
 for(const id of [ids.natural,ids.forged,ids.plain])eq(item(after,id).used,item(s0,id).used+Number(id===selected.relicLifetime.slots.armor),'the donor does not get participant credit');return {...observed,field:[inp.floor,b.result.ticks,b.result.hp,b.result.enemyHp,b.hits.length],arms:z.runs.map(x=>[x.arm,x.result.won,x.result.ticks]),wallet:amount(after),slots:after.relicLifetime.slots};}
function collect(root,p){const chosen=p==='base'||p==='final'?[17,42,73,0]:[17,42,73];const flows=devices.flatMap(dev=>chosen.map(seed=>verifyJourney(root,p,dev,seed))),cc=devices.map(dev=>cold(root,p,dev));for(const c of cc){assert(flows.filter(f=>f.dev===c.dev).every(f=>f.coldRaw===c.quiet));}
 const result={flows,cold:cc,transport:verifyTransport27(root,p)};if(p==='base'||p==='final'){result.early=verifyEarly27(root,p);result.unvisited=devices.flatMap(dev=>['immediate','settled'].map(when=>unvisited(root,p,dev,when)));result.seat=devices.map(dev=>verifySeat(root,p,dev));result.power=devices.map(dev=>power(root,p,dev));eq(result.power[0][0].result,result.power[1][0].result);result.native=background(root,p);assert(flows.every(f=>f.dist===result.native.dist));}if(p==='first'||p==='final')result.rejectAndRecover=devices.map(dev=>quota(root,p,dev));if(p!=='base')result.mirror=devices.flatMap(dev=>['pay','natural','forged','borrow'].map(arm=>verifyMirror(root,p,dev,arm)));if(p==='final')result.field=verifyField27(path.join(root,'final-field'));return result;}
function validate(all){for(const [phase,p] of Object.entries(all)){
 if(!p.flows.length||!p.cold.length)throw Error('missing observations');assert(p.flows.every(x=>x.phase===phase));
 if(phase==='base'||!all.base)continue;for(const v of p.flows){const b=all.base.flows.find(a=>a.seed===v.seed&&a.dev===v.dev);assert(b&&b.initial===v.initial,'changed initial input');}
 for(const t of p.cold){const b=all.base.cold.find(a=>a.dev===t.dev);if(phase==='r1'){assert(t.quiet>b.quiet&&t.tail>b.tail,'R1 was a pre-release RED cold probe, not the independent first deliverable');continue;}assert(t.quiet<=b.quiet,'cold body growth '+phase+' '+t.dev);assert(t.tail<=b.tail,'cold tail growth '+phase+' '+t.dev);}
 }}
const flag=(s)=>{const i=args.indexOf(s);return i<0?null:args[i+1];};
if(args.includes('--negative')){const root=flag('--check'),p=flag('--phase')||'final';const fromRaw=root?read(path.join(root,p+'-mirror/phone-natural/practice.json')).runs.map(x=>[x.arm,x.result.won,x.result.ticks]):read(path.join(d,'observed.json'))[p].mirror.find(x=>x.dev==='phone'&&x.arm==='natural').arms;
 const winners=fromRaw.filter(x=>x[1]).map(x=>x[0]);eq(winners,['natural'],'the authentic sample must pass');const untrue='plain';
 try{assert.deepEqual(winners,[untrue],'wrong winning original: blank mirror is not the near mirror');throw Error('forgery was accepted');}catch(e){if(!String(e.message).includes('wrong winning original'))throw e;console.error('EXPECTED REJECTION (1): false plain-mirror win at F45; only the natural near original won.');process.exitCode=1;}}

else {const root=flag('--check'),phase=flag('--phase'), selected=phase?phase.split(','):names;assert(selected.every(p=>names.includes(p)));
 const all=root?Object.fromEntries(selected.map(p=>[p,collect(root,p)])):read(path.join(d,'observed.json'));
 // A single candidate phase is still compared to real fixed-base inputs and both
 // cold windows; '--phase final' is not a way to skip the zero-body-growth contract.
 const comparison=root&&!all.base&&selected.some(p=>p!=='base')
   ?{base:{flows:devices.flatMap(dev=>[17,42,73,0].map(seed=>({phase:'base',seed,dev,initial:seed?file(path.join(root,'base',dev+'-'+seed,'initial.v21.json')):null}))),cold:devices.map(dev=>cold(root,'base',dev))},...all}:all;
 if(args.includes('--json'))console.log(JSON.stringify(all));validate(comparison);if(!args.includes('--json'))console.log('V8-27B Chromium: '+Object.values(all).reduce((s,p)=>s+p.flows.length,0)+' full UI journeys. Sources: '+(root?'raw V21, live, video, supported browser, exact input':'recorded compact observations, use --check for raw verification')+'.');}
