// Independent raw-browser referee. --check verifies evidence, --cold-gate is deliberately stricter.
// Run from any working directory; ffprobe is needed for the established field/robe verifier.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const [mode, dir] = process.argv.slice(2);
assert(['--check','--negative','--cold-gate'].includes(mode) && path.isAbsolute(dir||''));
const repo = path.dirname(fileURLToPath(import.meta.url));
const file = (...p) => fs.readFileSync(path.join(dir,...p));
const read = (...p) => JSON.parse(file(...p));
const hash = b => createHash('sha256').update(b).digest('hex');
const eq = assert.deepStrictEqual;
function cold(a, device) {
  assert(a.ok && a.noInput && !a.errors.length);
  eq(a.viewport,device==='phone'?{width:390,height:844}:{width:1280,height:800});
  eq(a.readings.map(v=>v.lab),[0,1750,5000,12000],'missing no-input observation');
  return a.readings.map(v=>{
    const amounts = new Map(), onlyProduct=p=>p==='/' || /\.(?:css|js)$/.test(p);
    for(const e of [...v.workerTiming,...v.pageTiming]) {
      if(!onlyProduct(e.path)||!v.union.includes(e.path)||!e.decoded)continue;
      if(amounts.has(e.path))eq(amounts.get(e.path),e.decoded,'inconsistent asset length');
      amounts.set(e.path,e.decoded);
    }
    // Ignore decorative images, but never discard a script/style/HTML just because it is only in CacheStorage.
    eq([...new Set([...v.observed,...v.workerProducts,...v.storage].filter(onlyProduct))].sort(),[...v.union].sort(),'omitted cached script');
    eq([...amounts.keys()].sort(),[...v.union].sort(),'missing decoded bytes');
    const bytes=[...amounts.values()].reduce((a,b)=>a+b,0);
    eq(v.uniqueWorkerAndPageBytes,bytes,'incorrect unique bytes');
    return {milliseconds:v.lab,resources:amounts.size,bytes};
  });
}
function mirror(device, which) {
  const d='r2-mirror/'+device+'-'+which, get=f=>read(d,f), b=get('observations.json'), phone=device==='phone';
  assert(b.ok && !b.errors.length && b.events.length===b.steps.length);
  eq(b.viewport,phone?{width:390,height:844}:{width:1280,height:800});
  for(const [i,s] of b.steps.entries()){
    eq([b.events[i].id,b.events[i].t,b.events[i].p],[s.id,true,phone?'touch':'mouse']);
    eq(s.sha,hash(file(d,s.id+'.v21.json')));eq(s.data,hash(file(d,s.id+'.json')));eq(s.photo,hash(file(d,s.id+'.jpg')));
    assert(s.readable.horiz && s.readable.top>=0 && s.readable.bottom<=b.viewport.height);
  }
  assert(get('wrong.json').unchanged && !get('wrong.json').opt.equip.ok);
  if(which==='pay'){const delta=z=>[z.before.stones-z.after.stones,z.before.ess-z.after.ess];
    eq(delta(get('pay.json')),[48,4]);eq(delta(get('refit.json')),[0,0]);return {device,which,paid:[48,4],refit:[0,0]};}
  const p=get('practice.json'), wins=p.runs.filter(r=>r.result.won), f=get('battle.json');
  eq(wins.map(r=>r.arm),[which],'not the unique winning arm');assert(p.unchanged && p.runs.length===5 && p.runs.every(r=>r.tapeAll && r.actualDebit===null));
  eq(f.result,wins[0].result);eq(f.hits,wins[0].hits);eq(f.after.bouts,f.before.bouts+1);
  eq(f.result.ticks,{natural:944,forged:1632,borrow:4050}[which]);
  return {device,which,ticks:f.result.ticks,won:f.result.won};
}
function early(device, when) {
  const p='r2-first-entry/'+device+'-'+when, rec=read(p,'receipt.json'), src=file('r2-play','desktop-17','04-return.v21.json');
  eq(hash(file('r2-first-entry','early.v21.json')),hash(src));eq(rec.start,hash(src));
  eq([rec.dev,rec.when,rec.completedObservation,rec.backGate],[device,when,true,true]);
  eq(rec.physicalCut.sentBytes,0);eq(rec.physicalCut.servedDuringCut,[]);
  assert(rec.inputs.length && rec.inputs.every(x=>x[1]&&x[2]===(device==='phone'?'touch':'mouse')));
  assert(rec.inputs.some(x=>x[0]==='reconnected'));
  const wallet=s=>[s.spiritStones,s.relicEssence,s.herbs,s.ownedRelics,s.bestTowerWave,s.towerInk,s.relicLifetime??null,s.awardReceipts??null];
  const initial=JSON.parse(src);eq(initial.towerInk.bouts,0);assert(rec.checkpoints.length>=5);
  for(const c of rec.checkpoints){const saved=file(p,c.label+'.v21.json'),s=JSON.parse(saved);eq(c.store,hash(saved));eq(c.photo,hash(file(p,c.label+'.jpg')));eq(c.bouts,s.towerInk.bouts);if(!rec.combat)eq(wallet(s),wallet(initial));}
  if(!rec.route)eq([rec.combat,rec.settled],[false,false]);if(rec.settled)assert(rec.checkpoints.some(c=>c.label==='03-offline-result'&&c.bouts>0));
  eq(rec.checkpoints.at(-1).label,'05-online-gate-restored');
  return {device,when,offlineHome:rec.hub,gate:rec.route,battle:rec.combat,settled:rec.settled,serverBytes:rec.physicalCut.sentBytes,reconnected:rec.backGate};
}
const devices=['desktop','phone'], field=path.join(repo,'../../V8-27B/browser/field-raw.mjs');
const bytes=Object.fromEntries(devices.map(d=>[d,Object.fromEntries(['base','r2'].map(p=>[p,cold(read(p+'-cold',d+'.json'),d)]))]));
if(mode==='--cold-gate'){
  const delta=Object.fromEntries(devices.map(d=>[d,bytes[d].r2.map((s,i)=>s.bytes-bytes[d].base[i].bytes)]));
  console.log(JSON.stringify({bytes,delta},null,2));assert(devices.every(d=>delta[d].every(n=>n<=0)),'COLD_GROWTH: no-input HTML/JS/CSS union grew');
}else if(mode==='--negative'){
  const a=read('r2-cold','phone.json'),r=a.readings.at(-1);const victim=r.union.find(p=>/world-rules/.test(p));assert(victim);
  r.union=r.union.filter(p=>p!==victim);assert.throws(()=>cold(a,'phone'),/omitted cached script/);
  const ret=spawnSync(process.execPath,[field,path.join(dir,'r2-field'),'--negative-wall'],{encoding:'utf8'});
  assert(ret.status===1 && ret.stderr.includes('EXPECTED REJECTION: five pushes are not five witnessed displacements.'),'wrong negative-wall failure');
  console.log('REJECTED omitted-cold-world-rules and false five-displacements');
}else{
  const m=devices.flatMap(d=>['natural','forged','borrow','pay'].map(w=>mirror(d,w)));
  const f=JSON.parse(execFileSync(process.execPath,[field,path.join(dir,'r2-field')],{encoding:'utf8'}));
  eq(f.rows.length,8);const offline=devices.flatMap(d=>['immediate','settled'].map(w=>early(d,w)));
  console.log(JSON.stringify({bytes,mirror:m,field:f.rows.map(r=>({dev:r.dev,kind:r.k,arm:r.role,won:r.won,ticks:r.ticks,hits:r.hits})),offline},null,2));
}
