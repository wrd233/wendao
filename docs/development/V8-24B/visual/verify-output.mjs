// Read only. A thrown code identifies the independent mismatch. Report generation is opt-in.
import assert from 'node:assert/strict';import {readFile,readdir,stat,writeFile} from 'node:fs/promises';import {basename,join,resolve} from 'node:path';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex'),j=async p=>JSON.parse(await readFile(p)),test=(yes,code)=>{if(!yes)throw Error(code);};
function jpegDim(b){
 test(b.readUInt16BE(0)===0xffd8,'jpeg-soi');let i=2;
 while(i+8<b.length){test(b[i]===255,'jpeg-marker');while(b[i]===255)i++;const m=b[i++];if(m===0xd9||m===0xda)break;if(m===1||(m>=0xd0&&m<=0xd7))continue;const len=b.readUInt16BE(i);test(len>=2&&i+len<=b.length,'jpeg-segment');if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(m))return [b.readUInt16BE(i+5),b.readUInt16BE(i+3)];i+=len;}
 throw Error('jpeg-no-SOF');
}
export async function verifyOne(root,id){
 const d=join(root,id),a=await j(join(d,'actions.json'));test(a.id===id,'case-mismatch');test(a.ok&&a.errors.length===0,'attempt-not-accepted');
 const dim=a.device==='phone'?[390,844]:[1280,800];test(String([a.width,a.height])===String(dim),'viewport');
 for(const g of a.gestures)test(g.event.some(x=>x.trusted&&x.p===(a.device==='phone'?'touch':'mouse')),'gesture-not-trusted');
 for(const p of a.shots){const image=await readFile(join(d,p.file));test(sha(image)===p.sha,'shot-sha');test(image[0]===255&&image[1]===216,'jpeg');test(String(p.size)===String(dim)&&String(jpegDim(image))===String(dim),'shot-viewport');}
 for(const s of a.saves){const raw=await readFile(join(d,s.file));test(sha(raw)===s.sha,'save-sha');test(JSON.parse(raw).schemaVersion===21,'save-schema');}
 const steps=Object.fromEntries(a.steps.map(x=>[x.k,x]));
 if(a.lane==='world'){
  const opening=await j(join(d,'00-empty-profile.v21.json')),loss=await j(join(d,'03-first-expedition.v21.json')),won=await j(join(d,'05-rematched-first-win.v21.json')),again=await j(join(d,'06-return-same-fifth.v21.json'));
  test(opening.bestTowerWave===0&&String(opening.ownedRelics)==='relic_wooden_sword','fresh-not-clean');
  test(steps['03-first-expedition'].result==='loss'&&steps['05-rematched-first-win'].result==='win'&&steps['06-return-same-fifth'].result==='win','real-wins-and-loss');
  test([loss.bestTowerWave,won.bestTowerWave].join()==='4,5','frontier');
  const source=(s,id)=>s.relicLifetime.items.find(x=>x.species===id)?.source;
  test(/^tower:4:/.test(source(loss,'relic_silk_sword'))&&!loss.ownedRelics.includes('relic_iron_cleaver'),'antecedent-award-misattributed');test(/^tower:5:/.test(source(won,'relic_iron_cleaver')),'boss-award-misattributed');
  test(JSON.stringify(won.ownedRelics)===JSON.stringify(again.ownedRelics)&&JSON.stringify(won.relicStars)===JSON.stringify(again.relicStars),'duplicate-reward');
  const q=a.cold.quiet;test(q.timingAvailable&&!q.cdpIncomplete.length&&q.observedTimingBodies===q.cdpBodyBytes,'cold-cdp-incomplete');test(q.cdp.every(x=>x.status===200&&x.finished&&!x.fromServiceWorker&&!x.fromDiskCache&&x.contentEncoding==='identity'),'cold-warm-or-encoded');
 }
 if(a.lane.startsWith('cue-')){const z=steps['screen-near-sealed-cue'];test(z&&z.sourceSaveSHA===steps.import.sha&&z.sameOpponent===50&&z.route===a.lane.substring(4)&&z.submittedResult===false&&z.photo.length===2&&z.photo.every(t=>t.begin>0&&t.end>=t.begin),'not-original-renderer-screens');}
 if(a.lane==='release'){
  const v=steps['release-comparison'],q=a.cold.quiet;test(v?.naturalV21&&v?.duplicateAward===false&&v.battle.ticks===1014&&v.battle.hp===75.0149&&v.battle.foe===0&&v.battle.result==='win','not-final-natural-rematch');
  test(q.timingAvailable&&q.cdpIncomplete.length===0&&q.observedTimingBodies===q.cdpBodyBytes&&q.cdp.every(x=>x.status===200&&x.finished&&!x.fromDiskCache&&!x.fromServiceWorker&&x.contentEncoding==='identity'),'release-cold-missing');
 }
 if(['wood','three','nine'].includes(a.lane)){const q=await j(join(d,'sealed-same-opponent.json')),f=steps['event-facts'],real=steps['formal-play-matches-immutable-trial'];test(q.ok&&f&&real&&real.actual.ticks===q.after.result.ticks&&real.actual.hp===q.after.result.hp&&real.actual.foe===q.after.result.enemyHp,'not-a-genuine-rematch');const events=q.after.relicEvents;const thunder=events.filter(e=>e.phase==='hit'&&e.amount>0&&e.mechanism.endsWith('留雷'));test(a.lane!=='wood'||!thunder.length,'false-thunder');test(f.rejected==='unchanged'&&f.cancelled,'debit-negative-not-rejected');
  const paid=await j(join(d,'transactions.json')),live=q.opening.after.living.find(z=>z.objectId===f.id),count={wood:0,three:3,nine:9}[a.lane];test(q.matchesSubmittedTape&&q.after.inputsUsed===0&&q.after.tape.length===0,'wrong-input-tape');
  test(live.sources.length===count&&paid.filter(z=>z.label==='take').length===count&&paid.filter(z=>z.label==='decline').length===9-count,'quoted-nine-choices');
  test(paid.some(z=>z.result?.ok&&z.result?.duplicate===true)&&paid.some(z=>z.cancelledReplay?.ok===false)&&paid.at(-1)?.response.reason==='unchanged','duplicate-debit-not-probed');
  const dmg=thunder.reduce((n,i)=>n+i.amount,0),stored=f.thunderDamage;
  test(thunder.length===f.spellByMechanism&&(Number.isFinite(stored)?Math.abs(dmg-stored)<0.000001:basename(root)==='base-probes'&&a.lane==='wood'&&dmg===0),'wrong-elemental-damage');
 }
 if(a.lane==='old'){const p=await j(join(d,'02-reload-no-fabricated-history.v21.json'));test(!p.mainQuest.meditate&&!(p.relicLifetime?.items??[]).some(x=>x.scars.length),'old-history-forged');}
 if(a.lane==='away'){const i=await j(join(d,'00-prior.v21.json')),o=await j(join(d,'01-real-offline-settled.v21.json')),n=await j(join(d,'02-not-awarded-twice.v21.json'));test(o.lastSavedAt-i.lastSavedAt===28800000&&o.lastSavedAt===n.lastSavedAt&&o.qi-i.qi>1000000&&(n.qi-o.qi)<(o.qi-i.qi)/30&&o.spirit>i.spirit&&(n.spirit-o.spirit)<(o.spirit-i.spirit)/30&&JSON.stringify(n.ownedRelics)===JSON.stringify(o.ownedRelics),'eight-hour-not-singular');}

 if(a.lane.startsWith('offline-')){const s=steps['network-cut-warmed-route'];test(s.flightEquivalent&&s.fromServiceWorker>0&&steps['01-online'].ticks===steps['02-offline'].ticks,'offline-not-tested');}
 if(a.lane.startsWith('profile-')){const d=steps['real-foreground'];test(steps['native-background']&&d.hiddenDraws===0&&d.frames>=35&&d.maxEnemies>=4,'not-visible-or-not-dense');}
 if(a.lane==='twins'){test(new Set(steps['same-kind-native-originals'].ids).size===2,'twins-not-real');const w=steps['withdrawn-not-paid'];if(basename(root).startsWith('r2'))test(w?.equalOpening&&w.reason==='not-confirmed'&&!w.accepted&&w.bytesUnchanged,'withdrawn-quote-authorization');}
 return {id,device:a.device,seed:a.seed,lane:a.lane,screens:a.shots.length,virtualSaves:a.saves.length,gestures:a.gestures.length,decisions:a.steps.map(({ms,...s})=>s),...(a.cold&&{cold:{requests:a.cold.quiet.cdp.length,body:a.cold.quiet.cdpBodyBytes,wire:a.cold.quiet.cdpWireBytes,paths:a.cold.quiet.cdp.map(x=>x.path)}})};
}
async function verifyRun(dir){
 const s=await j(join(dir,'summary.json')),manifest=await j(join(dir,'dist-manifest.json'));test(sha(JSON.stringify(manifest))===s.distSHA,'dist-manifest-sha');test(s.closed,'browser-not-closed');
 const cases=[],rejected=[];for(const p of s.profiles){if(p.ok)cases.push(await verifyOne(dir,p.id));else{const a=await j(join(dir,p.id,'actions.json'));test(!a.ok&&a.reason,'rejection-missing');rejected.push({id:p.id,why:a.reason.split('\n').slice(0,3).join(' '),firstActual:a.steps.map(x=>[x.k,x.ticks??null])});}}
 return {dir:basename(dir),dist:s.distSHA,browser:s.chromium,driver:s.driverSHA,probe:s.probeSHA,cases,rejected};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=resolve(process.argv[2]);const names=(await readdir(root)).filter(x=>/^(base-natural$|base-probes$|r[12](?:$|[-_])|release[-_])/.test(x)).sort();const runs=[];
 for(const n of names){if((await stat(join(root,n))).isDirectory()){const local=await readdir(join(root,n));if(local.includes('summary.json'))runs.push(await verifyRun(join(root,n)));else {test(n==='r2','unclosed-evidence-directory-'+n);runs.push({dir:n,dist:null,cases:[],rejected:[{id:'preflight-only',why:'interrupted before first accepted scenario when reserving CPU 5–8, not counted'}]});}}}
 const rows=runs.flatMap(r=>r.cases.map(c=>({...c,run:r.dir}))),final=rows.filter(r=>r.run.startsWith('r2')),r1=rows.filter(r=>r.run.startsWith('r1')),release=rows.filter(r=>r.run.startsWith('release'));
 const required=(rows,cond,name)=>test(rows.some(cond),'missing-'+name);
 if(process.argv.includes('--complete')){
 for(const d of ['desktop','phone'])for(const [n,rs] of [['r1',r1],['r2',final]])required(rs,x=>x.device===d&&x.lane==='world',n+'-natural-'+d);
 for(const seed of [17,42,73])required(final,x=>x.seed===seed&&x.lane==='world','final-seed-'+seed);
 for(const l of ['wood','three','nine','twins','old','away','offline-rich','offline-eco','offline-still','profile-rich','profile-eco','profile-still','gear'])required(final,x=>x.lane===l,'final-'+l);
 const releaseManifest='d40b11e902d2aa6a49f69bbf82cb78bc25d16c694dfb2a7b16274df2ebe37e60';
 for(const d of ['desktop','phone']){
  const z=release.find(x=>x.run==='release-final'&&x.device===d&&x.lane==='release');test(!!z,'missing-release-binary-'+d);
  test(z.cold.requests===10&&z.cold.body===1091795&&z.cold.wire===1093614,'final-cold-golden-'+d);
 }
 for(const r of runs.filter(r=>r.dir.startsWith('release')))test(r.dist===releaseManifest,'not-release-binary-'+r.dir);
 for(const c of release.filter(x=>x.lane.startsWith('cue-'))){const z=c.decisions.find(x=>x.k==='screen-near-sealed-cue'),rn={wood:'desktop-17-wood',three:'phone-42-three',nine:'phone-73-nine'}[z.route];test(sha(await readFile(join(root,'r2-formal',rn,'03-actual-paid-once.v21.json')))===z.sourceSaveSHA,'wrong-release-cue-original');}

 required(release,x=>x.run==='release-final'&&x.lane==='profile-rich'&&x.decisions.some(d=>d.k==='real-foreground'&&d.maxEnemies>=24&&d.hiddenDraws===0),'release-dense');for(const k of ['wood','three','nine'])required(release,x=>x.lane==='cue-'+k,'release-screen-'+k);
 const m=await j(join(root,'mac-native','summary.json'));test(m.fixtureSHA===sha(await readFile(join(root,'prep-r2','fixtures','owner-nine.json')))&&m.ok&&m.serverStopped&&m.distSHA===runs.find(r=>r.dir==='r2-formal').dist,'mac-compile-provenance');for(const mode of ['rich','eco','still']){
  const z=await j(join(root,'mac-native',mode+'-result.json')),b=z.hiddenStart,c=z.hiddenEnd,f=z.resumed;
  test(z.ok&&z.realTabSwitch&&z.playwrightDetachedBeforeObservation&&z.ourBrowserStopped&&!z.nativeErrors.length&&z.hiddenMillis>=1000&&b.vis==='hidden'&&c.vis==='hidden'&&b.frames===c.frames&&b.tick===c.tick&&b.hiddenPaint===0&&c.hiddenPaint===0&&f.frames>c.frames&&f.tick>c.tick&&f.vis==='visible'&&f.events.some(x=>x[0]===true&&x[1]==='hidden'),'mac-native-'+mode);
  for(const shot of z.captured)test(sha(await readFile(join(root,'mac-native',shot.file)))===shot.sha256,'mac-shot-sha');
 }
 const sealed=await readFile(join(root,'source-r2-sealed','browser.mjs'));test(sha(sealed)===runs.find(r=>r.dir==='r2-formal').driver,'sealed-R2-driver');
 const coldBase=await j(join(root,'base-natural','desktop-17-world','actions.json'));for(const x of [...final.filter(x=>x.lane==='world'),...release.filter(x=>x.lane==='release')])test(x.cold.body<=coldBase.cold.quiet.cdpBodyBytes,'regressed-browser-body');
 }
 const payload={runs,summary:{freshSeeds:final.filter(x=>x.lane==='world').map(x=>x.seed),accepted:rows.length,rejected:runs.reduce((n,s)=>n+s.rejected.length,0),screens:rows.reduce((n,s)=>n+s.screens,0),finalCases:final.map(x=>x.id),releaseCases:release.map(x=>x.id),complete:process.argv.includes('--complete')}};
 const i=process.argv.indexOf('--out');if(i>=0)await writeFile(process.argv[i+1],JSON.stringify(payload,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(payload.summary));
}
