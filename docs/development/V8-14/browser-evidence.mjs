// Verify the archived paired runs without opening a browser or touching saves.
// Pass a temporary output directory to inspect one freshly replayed run.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { hash } from '../V8-13A/browser-profile.mjs';

const temporary = process.argv[2] && resolve(process.argv[2]);
const root = temporary || import.meta.dirname;
const phases = temporary ? (await readdir(root)).flatMap(f=>
  /^browser-(baseline|round1|final)\.json$/.exec(f)?.[1] ?? []) : ['baseline','round1','final'];
assert(phases.length);
const manifests = {};
for (const phase of phases) {
  const r = JSON.parse(await readFile(join(root, 'browser-'+phase+'.json'), 'utf8'));
  assert.equal(r.phase, phase);
  assert.equal(r.completed, true);
  assert.deepEqual(r.errors, []);
  const folder = temporary || join(root, 'screens', phase);
  const files = [];
  const summary = { phase, images:0, bytes:0, gestures:0, states:0, checked:0, hits:0,
    min:Infinity, issues:[], spots:0, motion:0, fences:0 };
  const openings = new Set();
  const cases = ['lesson','firstBattle','cross','advanced','motion'];
  for (const device of ['desktop','phone']) {
    const runs = r.profiles.filter(p=>p.label===device);
    if (phase === 'baseline') assert.equal(runs.length,1);
    else assert.deepEqual(runs.map(p=>p.kind).sort(),cases.sort());
    for (const p of runs) {
      assert.deepEqual([p.width,p.height,p.dpr],device==='phone'?[390,844,2]:[1280,800,1]);
      summary.gestures += p.gestures;
      for (const s of [...p.screens,...(p.checks??[])]) {
        assert.deepEqual(s.size,[p.width,p.height]);
        if (s.name) {
          assert.match(s.name,/^(phone|desktop)-[a-z-]+\.jpg$/);
          const data = await readFile(join(folder, s.name));
          assert.equal(hash(data),s.sha256,s.name);
          files.push(s.name);
          summary.images++;
          summary.bytes+=data.length;
        }
        if (s.trigger) { summary.motion++; continue; }
        if (s.spot) summary.spots++;
        summary.states++;
        summary.checked+=s.checked;
        summary.hits+=s.hits;
        if (s.min) summary.min=Math.min(summary.min,s.min);
        if (s.bad) summary.issues.push([s.name||s.id,s.bad]);
      }
      if (phase==='baseline') continue;
      const step = id => {
        const s = p.steps.find(s=>s.id===id);
        assert(s, device+' missing '+id);
        return s;
      };
      for (const s of p.steps.filter(s=>s.before && s.after)) {
        for (const k of ['main','deck','others']) assert.equal(s.before[k],s.after[k],k);
        summary.fences++;
      }
      if (p.kind==='lesson') {
        assert.deepEqual(step('duel').trace.map(t=>t.id),['guard','strike','end','sunder','finish']);
        assert.equal(step('take-reward').shield,'7→9');
        step('tutorial-complete');
        if (phase==='final') {
          const [main,trail,n]=step('lesson-finish').meter.enemy.last;
          assert(main<1 && trail<1 && n==='0');
        }
      }
      if (p.kind==='firstBattle') {
        assert.deepEqual(step('burst').ends,[{type:'end'}]);
        assert.equal(step('skip-reward').shield,'9→11');
        if (phase==='final') {
          assert.equal(step('burst').releases.length,3);
          assert.deepEqual(step('quick-end').pair.map(a=>a.type),['play','end']);
        }
        step('partial-live-replay');
        step('live-replay-'+(device==='phone'?'draft':'keyboard'));
        assert.equal(step('real-end').delays.length,5);
        assert(step('fast-comparison').ratio<1);
        step('reload');
      }
      if (p.kind==='firstBattle'||p.kind==='motion') openings.add(step('first-card').expectedHash);
      if (p.kind==='advanced') assert.equal(step('arts-reopen').repeated,false);
      if (p.kind==='cross') assert.equal(step('shallow-win').to,6);
    }
  }
  if (phase!=='baseline') {
    assert.equal(openings.size,1,'same first move must agree across power modes');
    assert.equal(summary.fences,6);
  }
  if (phase==='final') {
    assert.deepEqual(summary.issues,[]);
    assert.equal(summary.checked,summary.hits);
    assert(summary.min>=44);
  }
  assert.deepEqual(files.sort(),(await readdir(folder)).filter(f=>f.endsWith('.jpg')).sort());
  manifests[phase] = {files,assets:r.assets};
  console.log(JSON.stringify(summary));
}
if (!temporary) {
  assert.deepEqual(manifests.round1.files,manifests.final.files);
  assert.notEqual(manifests.round1.assets,manifests.final.assets);
}
