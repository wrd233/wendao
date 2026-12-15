/** Verify the archived trace/photos against the recorded projection before review. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const read = name => readFile(new URL(name,import.meta.url));
const fingerprint = bytes => createHash('sha256').update(bytes).digest('hex');
const files = ['baseline','round1','after','supplement'];
const photos = new Set();
const docs = await Promise.all(files.map(async n=>JSON.parse(await read(n+'.json'))));
const [base,one,two,extra]=docs;
assert.equal(base.source,'ffb420690315ddf92703d814316b91c78752f046');
assert.equal(one.source,'68667df3412aef07da591c2be1ee43886b516a83');
assert.equal(two.source,extra.source);
assert.equal(two.index,extra.index);
assert.equal(one.runs.reduce((n,x)=>n+x.findings.length,0),6);

for (const [index,report] of docs.entries()) {
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.warnings,[]);
  assert(report.ended && report.ended>report.started);
  for (const field of ['screens','actions','checks']) {
    const n=report.runs.reduce((n,r)=>n+r[field].length,0);
    console.log(files[index],field,n);
  }
  for (const run of report.runs) {
    for (const photo of run.screens) {
      assert(!photos.has(photo.file),photo.file);
      assert.match(photo.file,/^(baseline|round1|after)-(phone|desktop)-(storm|venom|quiet|late|orbit)-[a-z0-9]+\.jpg$/);
      photos.add(photo.file);
      const bytes=await read(photo.file);
      assert.equal(fingerprint(bytes),photo.hash,photo.file);
      const [w,h,sw,sh]=photo.dim;
      assert.equal(w,run.width);assert.equal(h,run.height);
      assert(sw<=w&&sh<=h,photo.file);
      if(index>=2){
        // Compare visible active action centers; not every secondary menu entry is in this sample.
        for(const [label,,,width,height,hit] of photo.targets){
          assert(hit&&width>=44&&height>=44,photo.file+' '+label+' '+width+'×'+height);
        }
      }
    }
  }
}
assert.equal(photos.size,232);
for (const r of [two,extra]) for (const run of r.runs)assert.deepEqual(run.findings,[]);
function run(report,which,scenario) {
  const matches=report.runs.filter(f=>f.name===which&&f.scenario===scenario);
  assert.equal(matches.length,1,which+' / '+scenario);
  return matches[0];
}
for(const v of ['phone','desktop']){
  for(const flow of ['storm','venom']){
    const t=run(two,v,flow), trial=run(one,v,flow);
    const a=t.trace.events.filter(e=>['passing','boss'].includes(e.flow));
    assert.deepEqual(a.map(e=>e.stones),[111,159,219,291,371]);
    assert.deepEqual(a.slice(0,4).map(e=>e.kills),[24,28,32,36]);
    assert.deepEqual(a.slice(0,4).map(e=>e.picked),[24,28,32,36]);
    assert.deepEqual(a.slice(0,4).map(e=>e.momentum),[25,50,75,100]);
    const boss=t.trace.combat[5];
    assert.equal(boss.firstCharge,100);assert.equal(boss.firstMomentum,100);
    assert.equal(a[4].tick,flow==='storm'?601:624);
    assert.equal(a[4].hp,183);assert.equal(a[4].enemyHp,0);
    const old=trial.trace.combat[5].alerts.find(a=>a[1]==='white');
    const first=boss.alerts.find(a=>a[1]==='white');
    assert(old[0]>600&&first[0]<225);
    assert(t.trace.same&&!t.trace.issues.length&&t.trace.durations.length===4);
    assert.equal(t.saves.at(-1).best,5);assert.equal(t.saves.at(-1).stones,371);
    assert(t.screens.find(s=>s.file.endsWith('-restored.jpg')).text.includes('第 6 层'));
    assert(t.audio.Oscillator>0&&t.audio.AudioBufferSource>0);
  }
  const late=run(extra,v,'late'), quiet=run(extra,v,'quiet'), orbit=run(extra,v,'orbit');
  const sources=late.screens.find(s=>s.file.endsWith('-lineage.jpg')).text;
  for(const s of ['青霄万剑劫','霆鸣','青冥剑君两件'])assert(sources.includes(s));
  assert(late.trace.combat[1].strokes['链雷']&&late.trace.combat[1].strokes['分剑']);
  assert(!quiet.audio.Oscillator&&!quiet.audio.AudioBufferSource&&quiet.reduced);
  assert.equal(quiet.saves.at(-1).stones,111);
  assert.equal(quiet.saves.at(-1).best,1);
  assert.equal(quiet.saves.at(-1).bouts,3);
  assert.equal(+quiet.reenter.charge,71);
  for(const k of ['星环','星阵','回元'])assert(orbit.trace.combat[2].strokes[k],k);
}
console.log(photos.size+' unique, unmodified JPEGs; all capture, persistence and outcome checks passed.');
