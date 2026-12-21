import fs from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
export const evidence=resolve(here,'evidence');
export const devices=['desktop','phone'];
export const seeds=[17,42,73];
export const shotNames=['home','qi','node','opened','back','tower','fight','five','compare','same','slow','key','decision','retry','result','manual','manualOutcome','review','manualRetry','manualAgain','homeAgain','quests','reloaded'];
export const hash=b=>createHash('sha256').update(b).digest('hex');
export function pack(src,dest,seed,photos){
  fs.mkdirSync(dest,{recursive:true});
  for(const device of devices){
    const bytes=fs.readFileSync(src+'/'+device+'.json');
    const d=JSON.parse(bytes);
    assert(d.log.at(-1).name==='reloaded');
    fs.writeFileSync(dest+'/'+device+seed+'.json.gz',gzipSync(bytes,{level:9}));
    if(photos)for(const x of d.log.filter(x=>x.name)){
      fs.copyFileSync(src+'/'+device+'-'+x.name+'.jpg',dest+'/'+device+'-'+x.name+'.jpg');
    }
  }
}
export function read(dir,device,seed){
  return JSON.parse(gunzipSync(fs.readFileSync(dir+'/'+device+seed+'.json.gz')));
}
// Execute the prior verifier's entire per-walk function verbatim, including the authoritative
// battle reader. Its 24C archive and video checks remain with their historic corpus.
export function previous(dir,seedList=seeds){
  const file=resolve(here,'../V8-25C/duel-verify.mjs');
  const src=fs.readFileSync(file,'utf8');
  const cut=src.indexOf("for (const device of ['desktop', 'phone'])");
  assert(cut>src.indexOf("assert.equal(step('result').report.comparison"));
  const code=src.slice(0,cut)+`
    import {gunzipSync} from "node:zlib";
    for(const seed of ${JSON.stringify(seedList)}) for(const side of ['phone','desktop']) {
      const data=JSON.parse(gunzipSync(fs.readFileSync(root+'/'+side+seed+'.json.gz')));
      rows.push(verify(data,seed,'final',side));
      if(seed===73){
        const save=data.log.find(x=>x.name==='undo').save;
        const s=JSON.parse(save.wendao_changsheng_save_v1);
        s.relicLifetime.slots.weapon='r1';
        save.wendao_changsheng_save_v1=JSON.stringify(s);
        assert.throws(()=>verify(data,seed,'final',side),/wrong original/);
      }
    }
    console.log(rows.length,'verified');
  `;
  const p=spawnSync(process.execPath,['--input-type=module','-',dir],{input:code,encoding:'utf8',maxBuffer:16000000});
  assert.equal(p.status,0,p.stderr.slice(-1300));
  return p.stdout.trim();
}
export function auditWalk(data,device,seed){
  const {log,errors}=data;
  assert.deepEqual(errors,[],'browser errors');
  const at=n=>log.find(x=>x.name===n);
  const save=n=>JSON.parse(at(n).save.wendao_changsheng_save_v1);
  const events=[];
  const stats={};
  for(const name of shotNames){
    const x=at(name);
    assert(x,'missing '+name);
    assert.deepEqual(x.scroll,device==='phone'?[390,844]:[1280,800],'outer viewport');
    const m=x.metrics;
    assert.deepEqual(m.outer,[0,0],'outer scroll');
    const {chars,framed,primary,controls,dialogs}=m;
    assert(Number.isInteger(chars)&&chars>0,'empty view '+name);
    stats[name]=[chars,framed,primary,controls,dialogs];
    if(['five','result','manualOutcome','manualAgain','reloaded'].includes(name)){
      const s=save(name);
      events.push({name,report:x.report,wallet:x.sources,slots:s.relicLifetime.slots,items:s.relicLifetime.items.map(o=>[o.id,o.species,o.source,o.used,o.journal]),bouts:s.towerInk.bouts});
    }
  }
  assert.equal(save('reloaded').towerInk.gearPractice,true,'lost practice');
  assert.deepEqual(save('five').relicLifetime,save('same').relicLifetime,'preview changed originals');
  assert.deepEqual(save('manualAgain').relicLifetime,save('reloaded').relicLifetime,'refresh changed book');
  assert.equal(save('result').relicLifetime.slots.weapon,seed===17?'r1':'old:relic_wooden_sword','wrong original');
  assert(log.some(x=>x.click?.includes('tower-enter')),'no real start');
  const shots=log.filter(x=>x.name);
  return {device,seed,version:data.version,ms:shots.at(-1).elapsed,stats,events:hash(JSON.stringify(events)),
    issues:shots.flatMap(x=>[...(x.metrics.dialogs>1?[x.name+':dialogs']:[]),...(x.metrics.spot&&(!x.metrics.spot.hit||x.metrics.spot.overlap!==0)?[x.name+':spot']:[])])};
}
export function summary(dir,seedList=seeds){
  const rows=seedList.flatMap(seed=>devices.map(device=>auditWalk(read(dir,device,seed),device,seed)));
  const times=rows.map(x=>x.ms).sort((a,b)=>a-b);
  const pct=p=>times[Math.ceil(times.length*p)-1];
  const unique=new Set(rows.map(x=>x.events)).size;
  return {rows,unique,repeated:rows.length-unique,total:rows.length,p50:pct(.5),p95:pct(.95),worst:Math.max(...times)};
}
