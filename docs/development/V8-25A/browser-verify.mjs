// Default is deliberately read-only. With an unpacked raw directory, rederive every case from
// V21 bytes/screenshots/WebM instead of trusting the compact exported report.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),phases=['baseline','round1','round2'],devices=['desktop','phone'],seeds=[17,42,73],modes=['rich','eco','still'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f));
const gameInput=raw=>{const x=JSON.parse(raw);test(x.logs.length===1,'input.single-native-birth-note');x.logs=x.logs.map(({id,timestamp,...body})=>body);return sha(JSON.stringify(x));};
function test(ok,field){if(!ok)throw Error(field)}
function same(a,b,field){try{assert.deepEqual(a,b)}catch{throw Error(field)}}
function dimensions(data){
 assert(data[0]===255&&data[1]===216);let i=2;
 while(i<data.length){if(data[i++]!==255)continue;let m=data[i++];if(m===255){i--;continue}if(m===216||m===217)continue;const n=data.readUInt16BE(i);if([192,193,194].includes(m))return [data.readUInt16BE(i+5),data.readUInt16BE(i+3)];i+=n}
 throw Error('photo.dimensions');
}
const noPrivate=p=>test(!path.isAbsolute(p)&&!p.split(/[\\/]/).some(a=>a==='..'),'path');
function accepted(x,n){test(x.ok===true&&!x.failure&&x.errors.length===0,n+'.incomplete')}
function rawStudy(root){
 const result={schema:1,phases:{}};
 for(const phase of phases){
  const base=path.join(root,phase),groups=[],restarts=[],resilience=[],sameTab=[],frontier=[];
  for(const device of devices)for(const seed of seeds){
   const tag=device+'-'+seed,p=path.join(base,tag),log=read(path.join(p,'record.json')),screen=device==='phone'?[390,844]:[1280,800],field=phase+'.'+tag;
   accepted(log,field);same([log.view.width,log.view.height],screen,field+'.viewport');test(log.tag===tag&&log.phase===phase,field+'.identity');
   test(sha(fs.readFileSync(path.join(p,'input.v21.json')))===log.input,field+'.inputSha');test(log.console.filter(x=>x.type==='error').length===0,field+'.console');
   const m={};
   for(const a of log.shots){noPrivate(a.save);noPrivate(a.photo);test(!m[a.name],field+'.duplicatePhoto');const buf=fs.readFileSync(path.join(p,a.photo));same(dimensions(buf),screen,field+'.jpegDimensions');test(sha(buf)===a.sha256,field+'.jpegHash');const raw=fs.readFileSync(path.join(p,a.save));test(sha(raw)===a.saveSha,field+'.saveHash');m[a.name]=JSON.parse(raw);}
   const book=s=>s.relicLifetime,slot=s=>book(s).slots.weapon,items=s=>book(s).items.map(o=>({id:o.id,species:o.species,source:o.source})),herbs=s=>[s.herbs.green_spirit_grass,s.herbs.corrosive_vine];
   for(const stage of ['manual-loss','manual-retry']){const view=log.shots.find(x=>x.name===stage);test(m[stage]?.towerInk?.auto===false&&view?.screen.includes('本人亲控')&&view.screen.includes('暂退半步'),field+'.manual-no-assist.'+stage);}
   const stages=['five','decision','replay','manual-loss','manual-retry','refresh'];test(stages.every(s=>m[s]),field+'.stages');
   const f=m.five;test(f.bestTowerWave===5&&f.towerInk.bouts===5,field+'.fifth');test(m.home.realmIndex===0&&m.home.bestTowerWave===0,field+'.fresh');test(m.unsealed.unlockedMeridians.length>m.home.unlockedMeridians.length,field+'.unseal');
   test(log.actions.some(a=>a.target==='[data-guide=dantian]')&&log.actions.every(a=>a.method===(device==='phone'?'tap':'click')),field+'.actions');
   for(const stage of ['decision','no-award-preview','replay','manual-loss','manual-retry','refresh']){const s=m[stage];same(items(s),items(f),field+'.duplicate-original.'+stage);same(herbs(s),herbs(f),field+'.duplicate-material.'+stage);if(stage!=='refresh')same(s.spiritStones,f.spiritStones,field+'.duplicate-stones.'+stage);}
   const vid=fs.readFileSync(path.join(p,'journey.webm'));test(vid.readUInt32BE(0)===0x1a45dfa3&&vid.length>15000,field+'.video');
   const media=JSON.parse(execFileSync(process.env.FFPROBE||'ffprobe',['-v','error','-show_entries','format=duration:stream=codec_name,width,height,r_frame_rate','-of','json',path.join(p,'journey.webm')],{encoding:'utf8'}));
   const track=media.streams[0];test(track.codec_name==='vp8'&&Number(media.format.duration)>10,field+'.videoPlayback');same([track.width,track.height],device==='phone'?[194,422]:[640,400],field+'.captureResolution');
   groups.push({device,seed,chromium:log.browser,input:log.input,profileInput:gameInput(fs.readFileSync(path.join(p,'input.v21.json'))),html:log.html,photos:log.shots.length,actions:log.actions.length,herbs:herbs(f),originals:items(f),slots:[slot(f),slot(m.decision),slot(m.replay),slot(m.refresh)],bouts:[f,m.replay,m['manual-loss'],m['manual-retry']].map(a=>a.towerInk.bouts),stones:f.spiritStones,video:{bytes:vid.length,sha256:sha(vid),durationS:Number(media.format.duration),codec:track.codec_name,width:track.width,height:track.height,rate:track.r_frame_rate},confirmed:log.shots.find(s=>s.name==='manual-loss')?.screen.includes('暂退半步')});
  }
  for(const device of devices){
   const p=path.join(base,device+'-restart'),r=read(path.join(p,'record.json'));accepted(r,phase+'.restart.'+device);
   const steps=r.steps.map(({i,hour,shot,sha256,photoSha})=>{const raw=fs.readFileSync(path.join(p,'boot-'+i+'-'+hour+'h.v21.json'));test(sha(raw)===sha256,phase+'.restart.save');noPrivate(shot);test(sha(fs.readFileSync(path.join(p,shot)))===photoSha,phase+'.restart.photo');const s=JSON.parse(raw);return {hour,anchor:s.lastSavedAt,stones:s.spiritStones,serial:s.sweepSerial,herbs:s.herbs,pills:s.pills}});
   test(sha(fs.readFileSync(path.join(p,'input.v21.json')))===r.inputSha,phase+'.restart.input');
   restarts.push({device,steps,input:r.inputSha,photos:steps.length});
   for(const caseId of ['same-tab','same-clock']){const folder=path.join(base,device+'-'+caseId),t=read(path.join(folder,'record.json'));accepted(t,phase+'.same-tab.'+device);
    const exact=t.steps.map(step=>{noPrivate(step.label);const b=fs.readFileSync(path.join(folder,step.label+'.v21.json'));test(sha(b)===step.sha256,phase+'.sameTab.primary');if(step.image)test(sha(fs.readFileSync(path.join(folder,step.label+'.jpg')))===step.image,phase+'.sameTab.photo');const s=JSON.parse(b);return {name:step.label,anchor:s.lastSavedAt,serial:s.sweepSerial,stones:s.spiritStones};});
    const trustedHide=t.events.some(e=>e.event==='pagehide'&&e.trusted);test(trustedHide,phase+'.sameTab.real-navigation');const sameDoc=new Set(t.events.map(e=>e.token));test(sameDoc.size===1,phase+'.sameTab.replacedDocument');if(caseId==='same-clock')test(t.duplicateUnchanged===true,phase+'.same-clock.duplicate-callback');sameTab.push({device,caseId,mode:t.mode,input:t.input,html:t.html,sameDocument:true,trustedFinalNavigation:trustedHide,steps:exact,photos:t.steps.filter(x=>x.image).length});}
   {const p=path.join(base,device+'-frontier'),f=read(path.join(p,'record.json'));accepted(f,phase+'.frontier.'+device);const selected=sha(fs.readFileSync(path.join(root,'baseline','desktop-17','decision.v21.json')));test(f.input===selected,phase+'.frontier.origin');
    const views=f.shots.map(s=>{const bytes=fs.readFileSync(path.join(p,s.name+'.v21.json'));test(sha(bytes)===s.input&&sha(fs.readFileSync(path.join(p,s.name+'.jpg')))===s.photo,phase+'.frontier.evidence');const x=JSON.parse(bytes);return {name:s.name,floor:x.bestTowerWave,bouts:x.towerInk.bouts,stones:x.spiritStones,grass:x.herbs.green_spirit_grass,vine:x.herbs.corrosive_vine,red:x.herbs.crimson_ginseng||0}});
    test(f.actions.includes('[data-tower=progress]')&&f.actions.includes('[data-guide=tower-enter]'),phase+'.frontier.chosen-vs-passed');frontier.push({device,input:f.input,views,photos:views.length});}
   for(const mode of modes){
    const p=path.join(base,device+'-'+mode+'-resilience'),r=read(path.join(p,'record.json'));accepted(r,phase+'.resilience.'+device+'.'+mode);let b=fs.readFileSync(path.join(p,'offline-before.v21.json')),a=read(path.join(p,'recovered.v21.json'));
    test(sha(fs.readFileSync(path.join(p,'input.v21.json')))===r.input,phase+'.quota.input');
    test(sha(b)===r.rejectedPrimarySha,phase+'.quota.primary');test(!JSON.parse(b).mainQuest.meditate&&a.mainQuest.meditate===r.confirmed,phase+'.quota.recovery');
    test(fs.statSync(path.join(p,'write-refused.jpg')).size>1000&&fs.statSync(path.join(p,'offline-reopened.jpg')).size>1000,phase+'.resilience.photos');
    resilience.push({device,mode,input:r.input,offline:r.offline,rejected:r.failures>0,diagnosed:r.diagnostic.includes('不可写'),confirmed:r.confirmed,paid:r.recoveredInput,photos:2});
   }
  }
  const d=path.join(base,'diagnostics'),match=(prefix,file)=>{const r=fs.readdirSync(d).filter(x=>x.startsWith(prefix)&&fs.existsSync(path.join(d,x,file))).map(x=>read(path.join(d,x,file))).filter(y=>y.complete);test(r.length===1,phase+'.accepted.'+prefix);return r[0]};
  const network=match('network-','all-requests.json'),power=match(phase+'-journey-','run.json');
  same(power.errors,[],phase+'.power.errors');const paints=power.profiles.map(x=>{const q=x.steps.find(s=>s.id==='power-proof');test(x.pass&&q&&q.native.some(n=>n.trusted&&n.hidden),phase+'.power-proof');return {view:x.width,mode:q.mode,hiddenMs:q.hiddenMs,hidden:q.drawsWhileHidden,before:q.positiveBefore,after:q.positiveAfter,result:q.result,payoutHash:sha(JSON.stringify(q.payout)),photos:x.shots.length}});
  result.phases[phase]={groups,restarts,resilience,sameTab,frontier,paints,cold:network.views.map(x=>({width:x.width,requests:x.allRequests,faults:x.faults,additions:x.additions??[]})),production:power.tree};
 }
 const practice=[];
 for(const d of devices){const p=path.join(root,'round2',d+'-practice'),r=read(path.join(p,'record.json'));accepted(r,'browser.practice.'+d);
  const o=r.comparison,raw=fs.readFileSync(path.join(p,'origin-after-formal-loss.v21.json')),v=sha(raw);
  same(r.unchanged,[v,v,v],'browser.practice.changed-primary');same(o.dangerBefore,o.replay,'browser.practice.replay');
  test(o.closed.status==='closed'&&o.actualRewardAttempt===false&&o.afterGesture.inputs.length===1&&o.sent&&o.pointer===(d==='phone'?'touch':'mouse'),'browser.practice.input');
  for(const name of ['danger','closed'])test(fs.statSync(path.join(p,name+'.jpg')).size>1000,'browser.practice.photo');
  practice.push({device:d,input:r.input,pointer:o.pointer,gate:o.cue.name,move:o.input.type,cueTick:o.inputAt,start:o.dangerBefore.observed.tick,end:o.noAction.observed.tick,without:o.noAction.observed,with:o.afterGesture.observed,sha:v,unchanged:true,photos:2});
 }
 result.practice=practice;
 return result;
}
function check(r){
 test(r.schema===1,'browser.schema');test(r.practice.length===2&&r.practice.every(p=>p.unchanged&&p.end>p.cueTick&&p.cueTick>p.start),'browser.practice.coverage');same(r.practice[0].with,r.practice[1].with,'browser.practice.touch equivalence');
 for(const phase of phases){const s=r.phases[phase];test(s.groups.length===6&&s.restarts.length===2&&s.resilience.length===6&&s.sameTab.length===4&&s.frontier.length===2&&s.paints.length===6,'browser.'+phase+'.coverage');
  for(const seed of seeds){const duo=s.groups.filter(g=>g.seed===seed);test(duo.length===2&&duo[0].profileInput===duo[1].profileInput,'browser.'+phase+'.cross-device.seed.'+seed);}
  const builds=new Set(s.groups.map(x=>x.html));test(builds.size===1,'browser.'+phase+'.mixed');
  const base=r.phases.baseline;for(const group of ['groups','restarts','resilience','sameTab','frontier'])same(s[group].map(x=>x.input),base[group].map(x=>x.input),'browser.'+phase+'.identical-original-bytes.'+group);
  for(const device of devices)for(const seed of seeds){
   const n='browser.'+phase+'.'+device+'.'+seed,g=s.groups.find(x=>x.device===device&&x.seed===seed);test(g&&g.confirmed,n+'.manual-defeat');
   same(g.herbs,[8,4],n+'.fifth.materials');same(g.bouts,[5,6,7,8],n+'.completed-bouts');
   const wood=g.originals.find(o=>o.species==='relic_wooden_sword'),silk=g.originals.find(o=>o.species==='relic_silk_sword'),heavy=g.originals.find(o=>o.species==='relic_iron_cleaver');
   test(g.originals.length===3&&wood&&silk&&heavy,n+'.originals');test(silk.source.includes('tower:4:frontier')&&heavy.source.includes('tower:5:frontier'),n+'.origins');
   same(g.slots,[wood.id,seed===42?wood.id:silk.id,seed===17?silk.id:wood.id,seed===17?silk.id:wood.id],n+'.worn');
   test(g.video.bytes>15000&&g.video.durationS>10&&g.video.rate==='25/1'&&g.photos>=15&&g.actions>=15,n+'.visual');
  }
  for(const x of s.restarts){same(x.steps.map(s=>s.hour),[8,7,8,9],'browser.restart.hours');same(x.steps.map(s=>s.serial),phase==='baseline'?[120,120,135,150]:[120,120,120,135],'browser.'+phase+'.restart.sweeps');same(x.steps.map(s=>s.stones),phase==='baseline'?[571,571,633,695]:[571,571,571,633],'browser.'+phase+'.restart.stones')}
  for(const f of s.sameTab){same(f.steps.map(x=>x.name),['opened-eight','left-eight','paid-nine',f.caseId==='same-clock'?'saved-at-repeat-eight':'saved-at-rolled-seven','returned-ten'],'browser.sameTab.sequence');same(f.steps.map(x=>x.serial),[120,120,135,135,phase==='round2'?150:135],'browser.'+phase+'.sameTab.legitimate-hour');same(f.steps.map(x=>x.stones),[571,571,633,633,phase==='round2'?695:633],'browser.'+phase+'.sameTab.stones');test(f.sameDocument&&f.trustedFinalNavigation,'browser.sameTab.identity');}
  for(const f of s.frontier){const [b,w,r]=f.views;test(b.floor===5&&w.floor===6&&w.bouts===b.bouts+1,'browser.'+phase+'.real-six');same([w.red-b.red,w.vine-b.vine,w.stones-b.stones],[phase==='baseline'?0:1,1,90],'browser.'+phase+'.directed-six');same([r.red,r.vine,r.stones],[w.red,w.vine,w.stones],'browser.'+phase+'.six.refresh');}
  for(const x of s.resilience){test(x.offline&&x.rejected&&x.diagnosed&&!!x.confirmed,'browser.'+phase+'.quota');same(x.paid,s.resilience[0].paid,'browser.'+phase+'.power-recovery')}
  for(const x of s.paints){test(x.hidden===0&&x.hiddenMs>=1000&&x.before>0&&x.after>0,'browser.'+phase+'.power.background');same(x.result,s.paints[0].result,'browser.'+phase+'.power.battle');same(x.payoutHash,s.paints[0].payoutHash,'browser.'+phase+'.power.reward')}
  for(const x of s.cold){test(x.faults.length===0&&x.additions.length===0,'browser.'+phase+'.cold')}
 }
}
const args=process.argv.slice(2);
if(args.includes('--capture')&&args[0]!=='--capture')throw Error('--capture RAW_DIR NEW_EXTERNAL_FILE');
const data=args[0]==='--capture'?rawStudy(path.resolve(args[1])):read(path.join(here,'browser-results.json'));
check(data);
const broken=structuredClone(data);broken.phases.round2.groups.find(x=>x.device==='phone'&&x.seed===73).herbs=[9,3];assert.throws(()=>check(broken),/browser\.round2\.phone\.73\.fifth\.materials/);
if(args[0]==='--capture'){const dest=path.resolve(args[2]);test(path.relative(process.cwd(),dest).startsWith('..'+path.sep),'must capture outside repo');fs.writeFileSync(dest,JSON.stringify(data,null,2)+'\n',{flag:'wx'});}
else if(args[0]){const x=rawStudy(path.resolve(args[0]));check(x);same(x,data,'browser.raw-summary-mismatch');}
console.log('browser: 3 production rounds; fifth.materials negative rejected;'+(args[0]?' raw receipts/screens/video read':' compact replay'));
