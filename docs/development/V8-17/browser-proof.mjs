// Offline evidence check. Pass the candidate dist/ to also verify its lazy
// chunks; never rewrite expectations, reports or images during verification.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const here = import.meta.dirname;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = async path => JSON.parse(await readFile(path,'utf8'));

const pair = new Map();
for (const phase of ['baseline','round1','final']) {
  const result = await read(join(here,'browser-'+phase+'.json'));
  const dir = join(here,'screens',phase);
  assert(result.completed && result.phase===phase);
  assert.deepEqual(result.errors,[]);
  for (const lane of result.lanes ?? ['battle']) {
    const labels = result.profiles.filter(p=>p.lane===lane).map(p=>p.label).sort();
    assert.deepEqual(labels,['desktop','phone']);
  }
  const samples = result.profiles.flatMap(p=>p.screens);
  const names = samples.map(s=>s.name).sort();
  assert.deepEqual((await readdir(dir)).filter(v=>v.endsWith('.jpg')).sort(),names);
  for (const sample of samples) {
    const jpg = await readFile(join(dir,sample.name));
    assert.equal(hash(jpg),sample.sha256,sample.name);
    const sof = jpg.indexOf(Buffer.from([255,192]));
    assert(sof>=0,'Expected Chromium baseline JPEG');
    const size = [jpg.readUInt16BE(sof+7),jpg.readUInt16BE(sof+5)];
    assert.deepEqual(sample.size,size);
    assert.deepEqual(size,sample.name.startsWith('phone-') ? [390,844] : [1280,800]);
  }
  if(phase==='baseline') continue;
  pair.set(phase,names);
  assert.equal(result.summary.captures,samples.length);
  assert.equal(result.summary.contexts,18);
  assert.equal(result.profiles.length,18);
  assert.equal(result.summary.gestures,result.profiles.reduce((n,p)=>n+p.gestures,0));
  for(const key of ['hits','checked']) assert.equal(result.summary[key],samples.reduce((n,p)=>n+p[key],0));
  assert.equal(result.summary.min,Math.min(...samples.map(s=>s.min)));
  const lights=result.profiles.flatMap(p=>p.steps.flatMap(step=>step.lights ?? []));
  console.log(phase,result.summary,'targets',lights.length,'max Δ px',Math.max(...lights.map(v=>v.error)));
  if (phase!=='final') continue;
  assert(lights.length===64 && lights.every(v=>v.inside && v.error!==null && v.error<2));
  assert(samples.every(s=>!s.bad && !s.clipped && !s.coveredByLotus && s.checked===s.hits && s.min>=44));
  for (const label of ['desktop','phone']) {
    const steps=(lane,id)=>result.profiles.find(p=>p.label===label && p.lane===lane).steps.filter(s=>s.id===id);
    const required=(lane,id)=>{
      const found=steps(lane,id);
      assert.equal(found.length,1,label+' '+id);
      return found[0];
    };
    assert(required('muster','permanent-chrome').freePercent>=92);
    assert.equal(required('muster','handoff').blank.length,0);
    assert(required('tower','tower-shot').shot.length>=2);
    assert(steps('campaign','sweep').some(s=>s.sources===3 && s.tier===5 && s.units.every(([,a,b])=>b<a)));
    assert.equal(required('campaign','capture-shrine').won.kind,'shrine');
    assert.equal(required('rush','conquest').wins,1);
    for (const mode of ['power','economy']) {
      const off=required(mode,'hidden'), out=required(mode,'suspended');
      for (const key of ['seconds','field','terrain','sprites']) assert.equal(off[key],out[key]);
    }
    if(label==='phone') for(const id of ['cancelled-rally','pinched-rally']) assert.equal(required('supply',id).to,null);
    assert(required('supply','reinforcements').drops.length>=2);
    const live=required('rehearsal','save-proof'), held=required('held','save-proof');
    assert.equal(live.rightsBefore,live.rightsAfter);
    assert.equal(held.before,held.after);
  }
  if (process.argv[2]) {
    const dist=process.argv[2], assets=join(dist,'assets');
    assert.equal(hash(await readFile(join(dist,'index.html'))),result.html);
    assert.equal(hash((await readdir(assets)).sort().join('\n')),result.assets);
    for (const [file,sha256] of Object.entries(result.chunks)) {
      assert.equal(hash(await readFile(join(assets,file))),sha256,file);
    }
    console.log('matching candidate chunks',Object.keys(result.chunks).length);
  }
}
assert.deepEqual(pair.get('round1'),pair.get('final'));
