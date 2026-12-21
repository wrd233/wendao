import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {read,summary,hash,previous,seeds,devices,shotNames} from './audit.mjs';
import {review} from '../V8-25C/forgeCheck.mjs';
import {edges} from './runs.mjs';
const photoNames=[...shotNames,'identity','undo'];
const parse=p=>JSON.parse(fs.readFileSync(p,'utf8'));
export function verifyFinal(d,selected=seeds){
 const stats=summary(d,selected);
 for(const r of stats.rows){
   const {log}=read(d,r.device,r.seed);
   const at=k=>log.find(x=>x.name===k);
   assert.deepEqual(r.issues,[],'spot or nested dialog');
   for(const name of ['node','tower','five','compare','decision']){
     assert(at(name).metrics.spot?.hit,'spot not actionable '+name);
     assert.equal(at(name).metrics.spot.overlap,0,'coach occlusion');
   }
   for(const s of log.filter(x=>x.name)){
     assert.deepEqual(s.metrics.outer,[0,0]);assert(s.metrics.dialogs<=1,'nested dialog');
   }
   assert.match(at('five').text,/流莹丝剑\s*本次所得 · 第 4 层/,'silk provenance');
   assert.match(at('five').text,/玄铁重刀\s*本次所得 · 第 5 层/,'iron provenance');
   assert(!/甲|乙|战备|塔图|拓印|镇妖碑|神识托管/.test(at('tower').text),'first gate overloaded');
   assert.equal(at('fight').metrics.spot,null);
   assert.equal(at('retry').metrics.spot,null);
   if(r.seed===42)assert.equal(at('identity').metrics.dialogs,1,'item depth');
   if(r.seed===73)assert(at('undo'));
 }
 return stats;
}
function photos(d){
 for(const device of devices)for(const name of photoNames){
   const p=d+'/'+device+'-'+name+'.jpg';
   assert(fs.existsSync(p),'missing photo '+p);
   const b=fs.readFileSync(p);
   assert(b.length>4096&&b.readUInt16BE()===65496&&b.readUInt16BE(b.length-2)===65497,'invalid jpg');
   let pos=2;
   while(pos+10<b.length&&!([192,194].includes(b[pos+1])))pos+=2+b.readUInt16BE(pos+2);
   assert.deepEqual([b.readUInt16BE(pos+7),b.readUInt16BE(pos+5)],device==='phone'?[390,844]:[1280,800]);
 }
}
export function extras(dir,live=false){
 const tasks=(name,ids)=>{
  const rows=parse(dir+'/'+name+'/report.json');
  assert.deepEqual(rows.map(r=>r.task),ids.split(' '));
  for(const r of rows){
   assert(r.ok,r.task+' not completed');assert.deepEqual(r.errors,[]);
   for(const shot of r.shots){
    assert.deepEqual(shot.outer,[0,0]);assert(shot.dialogs<=1);
    if(shot.spot)assert(shot.spot.hit&&shot.spot.overlap===0,'overlay '+shot.id);
    assert(fs.statSync(dir+'/'+name+'/'+shot.id+'.jpg').size>2500);
   }
  }
  return Object.fromEntries(rows.map(r=>[r.task,r]));
 };
 const a=tasks('explore','breath old contract market talents sect cave rotation keyboard brief long arena');
 assert.match(a.breath.shots[0].text,/本世还未亲手吐纳/);assert.match(a.breath.shots[1].text,/4\/5/);
 assert.match(a.breath.shots.at(-1).text,/5\/5/);assert.match(a.breath.shots.at(-1).focus,/button/);
 assert.match(a.contract.shots.at(-1).text,/还差 1 株青灵草/);
 assert(a.contract.shots.find(s=>s.id==='contract-terms').spot.hit);
 for(const task of ['cave','market','sect','talents'])assert(a[task].shots[1].spot.hit&&a[task].actions.includes('.guide-spotlight'));
 const b=tasks('special','thunder0 thunder4 thunder9 full return arms');
 assert.match(b.full.shots.at(-1).text,/尚有 0 个空位/);
 assert.match(b.return.shots[0].text,/投影/);
 assert.deepEqual(b.arms.before,[4000,12,null]);assert.deepEqual(b.arms.paid,[3952,8,'silk-recall'],'study debit');
 assert.deepEqual(b.arms.unfit,[3952,8,null]);
 for(const d of devices){
   const l=parse(dir+'/life/'+d+'.json');assert.deepEqual(l.errors,[]);assert(l.returnFocus);
   assert.equal(l.refused.refused,1);
   for(const k of ['before','refused','recovered','reload'])assert.deepEqual([l[k].stones,l[k].level],['before','refused'].includes(k)?[4000,0]:[3988,1]);
 }
 const {detour}=tasks('detour','detour');
 assert.equal(detour.disposal.credit,2);
 assert.deepEqual(detour.disposal.before.filter(k=>k!==detour.disposal.id),detour.disposal.after);
 assert.match(detour.reward[0].source,/tower:5.*missed-fourth/);
 const c=parse(dir+(live?'/cases/cases.json':'/cases.json'));
 assert.deepEqual(c.rights.map(r=>r.taken),[0,4,9]);assert.equal(c.full.free,0);assert.equal(c.full.canAccept,false);
 assert.equal(c.material,'crimson_ginseng');assert.equal(c.after,'projection');assert(c.aspect>0);
}
export function index(dir){
 return Object.fromEntries(fs.readdirSync(dir,{recursive:true}).sort().filter(f=>f!=='sha256.json'&&fs.statSync(join(dir,f)).isFile()).map(f=>[f,hash(fs.readFileSync(join(dir,f)))]));
}
export function check(dir){
 for(const phase of ['base','round1','round2','release','final','shipping']){
  const root=dir+'/'+phase;
  photos(root);
  const stats=['round2','release','final','shipping'].includes(phase)?verifyFinal(root):summary(root);
  assert.deepEqual(stats,parse(dir+'/'+phase+'.json'),'metrics mismatch '+phase);
  console.log(phase,previous(root),stats.unique,'unique /',stats.total);
 }
 const t=fs.mkdtempSync(join(tmpdir(),'relic-edge-'));
 try{edges(dir+'/shipping',t)}finally{fs.rmSync(t,{recursive:true,force:true})}
 extras(dir);
 verifySuites(dir);
 assert.deepEqual(index(dir),parse(dir+'/sha256.json'),'missing or altered evidence');
}
export function verifySuites(dir,live=false){
 const cold=parse(dir+'/cold.json');
 for(const metric of ['bytes','gzip','brotli']){
  for(const k of ['candidate','baseline'])assert.equal(cold[k].files.reduce((n,r)=>n+r[metric],0),cold[k][metric]);
  assert.equal(cold.delta[metric],cold.candidate[metric]-cold.baseline[metric]);
 }
 assert(cold.delta.bytes<=0&&cold.candidate.maxJS.bytes<=500000&&cold.candidate.oversizeJS.length===0);
 assert(cold.candidate.idle.bytes<=cold.baseline.idle.bytes);
 const atlas=parse(dir+'/atlas.json');assert(atlas.length>=24&&atlas.every(r=>r.name&&r.mentions>0));
 const modes=parse(dir+(live?'/power/modes.json':'/modes.json'));assert.equal(modes.length,3);
 assert.deepEqual(modes.map(x=>x.mode),['rich','eco','still']);
 for(const row of modes){
   const raw=parse(dir+'/power/'+(live?'phone-17-offline-'+row.mode+'/actions':row.mode)+'.json');
   assert.deepEqual(row.steps,raw.steps);
   assert.equal(raw.ok,true);assert.equal(raw.physicalCut.sentBytes,0);
   assert.deepEqual(raw.errors,[]);assert.deepEqual(raw.failedRequests,[]);assert.deepEqual(raw.transportMessages,[]);
 }
 const events=modes.flatMap(r=>{assert(r.ok&&!r.errors.length);return r.steps.filter(s=>s.ticks>0).map(({k,...a})=>a)});
 assert.equal(events.length,6);for(const x of events)assert.deepEqual(x,events[0]);
 for(const k of ['native','course']){
   const rows=fs.readFileSync(dir+'/'+k+'.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line));
   assert.equal(rows.length,2);
   for(const r of rows){assert.deepEqual(r.hidden,[true,r.start]);assert(r.resumed>r.start)}
 }
 const report=live?'/report.json':'.json';
 const lessons=parse(dir+'/lessonFinal'+report),scenes=parse(dir+'/lessonScenes'+report);
 assert.equal(lessons.length,16);assert.equal(scenes.length,30);
 for(const r of [...lessons,...scenes])assert(r.ok&&!r.errors.length);
 for(const r of scenes.filter(r=>!r.native))assert(r.anchor.focus&&r.focus==='scene-info-btn'&&r.geometry.inside&&r.geometry.overlap===0&&r.geometry.count===1);
 for(const r of lessons)assert(r.negative.confirmations===0&&r.result);
 const tour=parse(dir+'/tour/tour.json');
 assert.equal(tour.length,20);
 for(const r of tour){
   assert.deepEqual(r.errors,[]);
   if(r.prefix.endsWith('-combat'))assert(fs.statSync(dir+'/tour/'+r.prefix+'-result.jpg').size>4096);
 }
 for(const d of devices){
   const report=phase=>parse([dir+(live?'':'/forge'),phase,d+'.json'].join('/'));
   review(report('test'));
   const stale=report('stale');
   assert.deepEqual(stale.errors,[]);
   assert(stale.log.some(r=>r.stale===true));
 }
}
export function negative(dir){
 const tmp=fs.mkdtempSync(join(tmpdir(),'negative28-'));
 try{
  fs.cpSync(dir+'/shipping',tmp,{recursive:true});
  const file=tmp+'/phone17.json.gz';
  const original=fs.readFileSync(file);
  for(const [name,damage,rx] of [
   ['browser',d=>d.errors.push('injected'),/browser errors/],
   ['provenance',(d,at)=>at('five').text='未知',/silk provenance/],
   ['overlay',(d,at)=>at('compare').metrics.spot.overlap=100,/spot or nested dialog/],
   ['scroll',(d,at)=>at('node').metrics.outer[1]=9,/outer scroll/],
   ['modal',(d,at)=>at('decision').metrics.dialogs=2,/spot or nested dialog/],
   ['practice',(d,at)=>{const q=at('reloaded').save,k='wendao_changsheng_save_v1';q[k]=JSON.stringify({...JSON.parse(q[k]),towerInk:{gearPractice:false}})},/lost practice/],
   ['missing',(d)=>{d.log=d.log.filter(x=>x.name!=='manualRetry')},/missing manualRetry/]
  ]){
   const d=read(tmp,'phone',17);damage(d,k=>d.log.find(x=>x.name===k));fs.writeFileSync(file,gzipSync(JSON.stringify(d)));
   assert.throws(()=>verifyFinal(tmp,[17]),rx);fs.writeFileSync(file,original);console.log('refused',name);
  }
  fs.unlinkSync(tmp+'/phone-five.jpg');assert.throws(()=>photos(tmp),/missing photo/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
