// No servers, writes or external requests. 'emit' is an explicit opt-in; default checks compact evidence.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {deriveAux,validateAux} from './aux-verify.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)), env=process.env.V825_BROWSER_EVIDENCE;
const get=n=>JSON.parse(fs.readFileSync(n,'utf8')), hash=b=>createHash('sha256').update(b).digest('hex');
const wood='old:relic_wooden_sword',silk='r1',rootKey='relic_wooden_sword',silkKey='relic_silk_sword',phases=['r1','identity-r1','r2'];
const seedNumbers=[17,42,73], devices=['desktop','phone'];
function derive(dir,device,seed){
 const local=path.join(dir,device+'-'+seed),r=get(local+'/observations.json'),s=n=>r.steps.find(x=>x.name===n);
 assert(r.flowComplete,'browser flow ended before reload');assert.deepEqual(r.errors,[]);assert(r.console.every(c=>c[1]!=='error'));
 const b=n=>get(local+'/'+n+'.live.json'),d=n=>get(local+'/'+n+'.v21.json');
 const ledger=s=>[s.towerInk.bouts,s.equippedBySlot.weapon,s.relicLifetime.slots.weapon,s.relicLifetime.items.map(x=>x.used),s.spiritStones,s.herbs.green_spirit_grass,s.herbs.corrosive_vine,s.ownedRelics];
 const pts=['07-five','08-compare','09-trial','10-decision',...(seed===73?['11-undo']:[]),'12-rematch-live','13-rematch','14-manual','15-loss','16-retry-live','17-retry-loss','19-reloaded'];
 for(const [f,digest] of r.hashes)assert.equal(hash(fs.readFileSync(path.join(local,f))),digest,'evidence digest mismatch '+f);
 const media=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height,codec_name,avg_frame_rate:format=duration','-of','json',local+'/continuous.webm'],{encoding:'utf8'}));
 const track=media.streams[0];assert.equal(track.codec_name,'vp8');assert.deepEqual([track.width,track.height],device==='phone'?[390,844]:[800,500]);
 assert.equal(track.avg_frame_rate,'25/1');const duration=Number(media.format.duration);assert(duration*1000>=.9*r.elapsedMs&&duration*1000<=1.2*r.elapsedMs,'continuous recording duration vs complete journey');
 assert(fs.statSync(local+'/continuous.webm').size===r.videoBytes&&r.videoBytes>1024);assert(fs.statSync(local+'/input-trace.zip').size>2048);
 assert.equal(b('00-home').bestTowerWave,0);assert.equal(b('00-home').towerInk.bouts,0);assert.equal(b('00-home').equippedBySlot.weapon,rootKey);
 assert(!b('00-home').unlockedMeridians.includes('qi_1'));assert(b('03-opened').unlockedMeridians.includes('qi_1'));assert.equal(b('01-qi').mainQuest.meditate,'claimed');
 assert.equal(r.device,device);assert.equal(r.seed,seed);
 if(seed){assert.equal(r.init,'fixed vanilla initial-state export; real play thereafter');assert.equal(r.initialSHA,hash(fs.readFileSync(local+'/initial.v21.json')));}
 else{assert.equal(r.init,'natural empty storage, no RNG/time overrides');assert.equal(r.initialSHA,undefined);assert(!fs.existsSync(local+'/initial.v21.json'));}
 assert(r.actions.every(x=>x.events.some(e=>e.trusted&&e.pointer===(device==='phone'?'touch':'mouse'))));
 const idFace=b('07-five').relicLifetime.items.map(x=>[x.id,x.species,x.source]);
 assert.match(s('09-trial').text,/无掉落/);assert.match(s('08-compare').text,/流莹丝剑/);assert(s('10-decision').text.includes(seed===42?'保留原装':'已换上'));
 if(seed===73)assert.match(s('11-undo').text,/已换回/);
 const cold=r.cold;assert(cold.timingAvailable);assert.deepEqual(cold.cdpIncomplete,[]);assert(cold.timings.every(x=>x.decodedBodyBytes>0));
 for(const n of pts){const l=ledger(b(n)),q=s(n);assert.deepEqual([l[0],l[1],l[2],l[3],l[4],l[5],l[6]],[q.bouts,q.slot,q.original,q.items.map(x=>x.used),q.stash.stones,q.stash.green,q.stash.vine]);assert.equal(d(n).relicLifetime.slots.weapon,q.durableSlot);}
 return {round:r.round,device,seed,init:r.init,initialSHA:r.initialSHA||null,dist:r.distSHA,browser:r.browser,power:s('00-home').power,viewport:r.viewport,errors:r.errors,gestureCount:r.actions.reduce((n,a)=>n+a.events.length,0),
 screenshots:r.hashes.filter(([f])=>f.endsWith('.jpg')).length,videoSHA:hash(fs.readFileSync(local+'/continuous.webm')),
 inputTraceSHA:hash(fs.readFileSync(local+'/input-trace.zip')),duration,elapsedMs:r.elapsedMs,cold:{paths:cold.timings.map(x=>x.path).sort(),raw:cold.timings.reduce((n,x)=>n+x.decodedBodyBytes,0),body:cold.observedTimingBodies},fifth:idFace,
 track:Object.fromEntries(pts.map(n=>[n,{live:ledger(b(n)),disk:ledger(d(n)),carriers:s(n).carriers.map(o=>o.id),outcome:s(n).outcome}]))};
}
function check(row,base){
 const {track:t,seed,device}=row,old=wood,chosen=seed===17||!seed?silk:wood,pick=seed===42?old:silk;
 const set=(step,slot,live,used,carriers,bouts)=>{const r=t[step];const diskId=slot===rootKey?old:silk;
  assert.equal(r.live[0],bouts,'bouts '+step);assert.equal(r.live[1],slot,'equipped species '+step);assert.equal(r.live[2],live,'live identity mismatch '+step);
  assert.deepEqual(r.live[3],used,'wrong beneficiary '+step);assert.deepEqual(r.carriers,carriers,'original carrier mismatch '+step);
  assert.equal(r.disk[2],diskId,'durable identity mismatch '+step);assert.deepEqual(r.disk[3],used,'durable uses mismatch '+step);
 };
 assert.deepEqual(row.viewport,device==='phone'?{width:390,height:844}:{width:1280,height:800});assert(row.gestureCount>=15);
 assert.deepEqual(row.fifth.map(([id,k])=>[id,k]),[[old,rootKey],[silk,silkKey],['r2','relic_iron_cleaver']]);
 assert.match(row.fifth[1][2],/^tower:4:/);assert.match(row.fifth[2][2],/^tower:5:/);
 for(const k of ['07-five','08-compare','09-trial'])set(k,rootKey,old,[5,0,0],[old],5);
 set('10-decision',pick===old?rootKey:silkKey,base?old:pick,[5,0,0],base&&pick!==old?[]:[pick],5);
 if(seed===73)set('11-undo',rootKey,old,[5,0,0],[old],5);
 for(const [step,bouts,effects] of [['12-rematch-live',6,0],['13-rematch',6,1],['14-manual',6,1],['15-loss',7,2],['16-retry-live',8,2],['17-retry-loss',8,3],['19-reloaded',8,3]]){
  const wrong=base&&chosen===silk,afterLoad=step==='19-reloaded',should=wrong&&!afterLoad?old:chosen;
  set(step,chosen===old?rootKey:silkKey,should,chosen===old?[5+effects,0,0]:[5,wrong?0:effects,0],wrong&&!afterLoad?[]:[chosen],bouts);
 }
 for(const [step,w] of [['07-five','win'],['13-rematch','win'],['15-loss','loss'],['17-retry-loss','loss']]){
  const b=t[step];assert.equal(b.outcome.outcome,w);assert.equal(+b.outcome.floor,5);assert.equal(+b.outcome.firstFloor,step==='07-five'?1:5);
  assert(+b.outcome.ticks>0);assert(Number(b.outcome.remainingEnemyHp)>=0);
 }
 const f=t['07-five'].live; if(seed)assert.deepEqual(f.slice(4,7),[405,8,4],'fixed V8-25B combined baseline payout, not old C 9/3');
 for(const [n,row] of Object.entries(t))assert.deepEqual(row.live.slice(4),f.slice(4),'double reward on '+n);
 assert.deepEqual(row.errors,[]);return true;
}
export function validate(all,expectAll=true){
 if(expectAll){assert.deepEqual(Object.keys(all).sort(),[...phases,'base-natural','final-natural'].sort());
 for(const phase of phases)assert.deepEqual(all[phase].map(r=>r.device+'/'+r.seed).sort(),devices.flatMap(d=>seedNumbers.map(i=>d+'/'+i)).sort());
 for(const phase of ['base-natural','final-natural'])assert.deepEqual(all[phase].map(r=>r.device+'/'+r.seed).sort(),devices.map(d=>d+'/0').sort());}
 for(const [phase,rows]of Object.entries(all))for(const r of rows)check(r,phase==='r1'||phase==='base-natural');
 if(expectAll){
  for(const device of devices)for(const seed of seedNumbers){const row=p=>all[p].find(r=>r.device===device&&r.seed===seed);
   assert.equal(row('r1').initialSHA,row('identity-r1').initialSHA);assert.equal(row('r1').initialSHA,row('r2').initialSHA);
   // Cold contracted closure and actual idle requests independently measured, no deferred-to-immediate evasion.
   assert.equal(row('r2').cold.paths.length,row('r1').cold.paths.length,'unexpected immediate request');
   const normalize=p=>p.replace(/-[a-zA-Z0-9_-]{8}(?=\.(?:js|css)$)/,'');
   assert.deepEqual(row('r2').cold.paths.map(normalize).sort(),row('r1').cold.paths.map(normalize).sort(),'immediate request roles changed');
   assert(row('r2').cold.raw<=row('r1').cold.raw,'raw bytes in quiet Chromium startup increased');
  }
  assert(new Set(phases.map(p=>all[p][0].dist)).size>=2);
 }
}
let all;
if(env){
 const chosen=process.env.V825_BROWSER_PHASES?.split(',')||[...phases,'base-natural','final-natural'];
 all=Object.fromEntries(chosen.map(p=>[p,devices.flatMap(d=>(p.endsWith('natural')?[0]:seedNumbers).map(seed=>derive(path.join(env,p),d,seed)))]));validate(all,chosen.length===5);
 if(process.argv.includes('--emit'))fs.writeFileSync(path.join(here,'observed.json'),JSON.stringify(all)+'\n');
 else if(!process.env.V825_BROWSER_PHASES)assert.deepEqual(all,get(path.join(here,'observed.json')),'raw video/trace/timeline differs from archived compact observations');
}else{all=get(path.join(here,'observed.json'));validate(all);}
if(!process.env.V825_BROWSER_PHASES){
 const extra=env?deriveAux(env):get(path.join(here,'aux-observed.json'));validateAux(extra);
 assert.equal(extra.nativeSummary.distSHA,all.r2[0].dist,'native background must use precisely the frozen R2 build');
 if(env){
  assert.equal(extra.nativeSummary.fixtureSHA,hash(fs.readFileSync(path.join(env,'identity-r1/desktop-17/07-five.v21.json'))));
  const f=hash(fs.readFileSync(path.join(env,'r1/desktop-17/10-decision.v21.json')));assert(extra.power.every(r=>r.fixtureSHA===f),'power comparisons must use the same sighted silk save');
 }
 if(env&&process.argv.includes('--emit')) fs.writeFileSync(path.join(here,'aux-observed.json'),JSON.stringify(extra)+'\n');
 else if(env)assert.deepEqual(extra,get(path.join(here,'aux-observed.json')),'raw auxiliary evidence differs from archive');
 console.log('Six paired online/offline settings, three genuine background tabs, two refusal/recovery samples and six isolated Store/engine comparisons checked.');
}
const phase=Object.hasOwn(all,'r2')?'r2':Object.keys(all)[0],broken=structuredClone(all[phase][0]);broken.track['17-retry-loss'].live[3][0]+=1;
assert.throws(()=>check(broken,phase==='r1'||phase==='base-natural'),/wrong beneficiary/);
if(process.argv.includes('--negative')){console.error('rejected: wrong beneficiary 17-retry-loss');process.exitCode=1;}
else console.log('Chromium: '+Object.values(all).flat().length+' flows; wrong beneficiary rejected; '+(env?'original V21/live logs, gestures, screenshots, videos and trace recomputed':'compact field assertions'));
