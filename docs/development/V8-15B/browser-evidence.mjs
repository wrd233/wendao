// Read-only check of the checked-in archive or a fresh complete run's output.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash } from '../V8-13A/browser-profile.mjs';

const run=process.argv[2], root=run || fileURLToPath(new URL('.',import.meta.url));
const files=run?(await readdir(root)).filter(n=>/^browser-(?:baseline|round1|final)\.json$/.test(n)):
  ['browser-baseline.json','browser-round1.json','browser-final.json'];
assert(files.length>0,'Missing completed browser report');
for(const file of files){
  const r=JSON.parse(await readFile(join(root,file),'utf8'));
  assert(file==='browser-'+r.phase+'.json'&&r.completed);
  assert.deepEqual(r.errors,[]);
  const dir=run?root:join(root,'screens',r.phase);
  const photos=r.profiles.flatMap(p=>p.screens);
  const actual=(await readdir(dir)).filter(n=>n.endsWith('.jpg')).sort();
  const retained=photos.filter(s=>s.name);
  assert.deepEqual(retained.map(s=>s.name).sort(),actual);
  if(r.archive){
    assert.equal(r.archive.captured,photos.length);
    assert.equal(r.archive.retained,actual.length);
  } else assert.equal(photos.length,actual.length);
  const baseline=r.phase==='baseline';
  const lanes=baseline?['battle','disclosure']:['battle','disclosure','held','lesson','peak','quiet'];
  const summary={phase:r.phase,samples:photos.length,screens:actual.length,gestures:0,checked:0,hits:0,clipped:0,min:Infinity,maxError:0};
  for(const label of ['desktop','phone']){
    const entries=r.profiles.filter(p=>p.label===label);
    assert.deepEqual(entries.map(p=>p.lane).sort(),lanes);
    for(const p of entries){
      assert.deepEqual([p.width,p.height,p.dpr,p.input],label==='phone'?[390,844,2,'touch']:[1280,800,1,'mouse']);
      summary.gestures+=p.gestures;
      for(const s of p.screens){
        assert(!s.bad,s.name||s.capture);
        if(s.name){
          assert(s.name.startsWith(label+'-'));
          assert.equal(hash(await readFile(join(dir,s.name))),s.sha256,s.name);
        } else {
          assert(r.archive&&s.capture);
          assert.match(s.sha256,/^[0-9a-f]{64}$/);
        }
        assert.deepEqual(s.size,[p.width,p.height]);
        assert.equal(s.checked,s.hits,s.name);
        assert(s.min>=44,s.name);
        for(const k of ['checked','hits','clipped'])summary[k]+=s[k];
        summary.min=Math.min(summary.min,s.min);
      }
      if(baseline) continue;
      const get=id=>p.steps.find(s=>s.id===id);
      if(p.lane==='lesson'||p.lane==='held'){
        const save=get(p.lane==='held'?'save-held':'save-live');
        assert.equal(save.rightsBefore,save.rightsAfter);
        if(p.lane==='held') assert.equal(save.before,save.after);
        if(r.phase==='final'){
          assert.deepEqual(get('on-demand').beforeOpen,[]);
          assert(get('on-demand').onDemand.length);
          if(p.lane==='held') assert.deepEqual(get('isolated-write-keys').observed,['wendao:sect-lesson:v1']);
        }
        assert(save.elapsedMs>0&&save.elapsedMs<120000&&get('skip-reopen'));
        for(const mark of ['home','center','enemy','dispatch','skill','surround','reward']){
          const pose=get('light-'+mark);
          assert.equal(pose.glyphs.length,3);
          assert(!pose.obscured.length&&!pose.outside.length);
          for(const light of pose.light){
            if(['home','center','enemy'].includes(light.id)){
              assert(light.error<=2);
              summary.maxError=Math.max(summary.maxError,light.error);
            }
          }
        }
      }
      if(p.lane==='battle'){
        const {before,back,fieldDraws}=get('replay');
        assert.deepEqual(back,before);
        assert.equal(fieldDraws,0);
        assert.equal(get('field-flank').pace,1.5);
        assert(get('result').telemetry.skillsCast>0);
        assert.deepEqual(get('conquest').first,['jade_spring']);
        assert.equal(get('conquest').wins,1);
      }
      if(p.lane==='quiet'){
        const start=get('hidden-start'),end=get('hidden-end');
        assert.equal(end.hidden,0);
        assert.equal(end.paint,start.paint);
        assert.equal(end.seconds,start.seconds);
        assert(get('awake').paint>end.paint);
        if(r.phase==='final'){
          assert.equal(get('live-replay').hiddenDraws,0);
          assert.equal(get('fast-after-drag').speed,1.5);
          assert.deepEqual(get('keyboard-pause').toggles.map(t=>[t.focused,t.pressed]),[[true,'false'],[true,'true']]);
        }
      }
      if(p.lane==='peak') assert.deepEqual([get('import').tier,get('import').held,get('import').roster],[7,16,34]);
      if(p.lane==='disclosure'){
        assert(get('three-lines').hole.centerDelta<=2&&get('letter-not-repeated'));
        assert.deepEqual(p.steps.filter(s=>s.id==='sect-focus').map(s=>s.expected),[1,1,2,3,2]);
      }
    }
  }
  console.log(JSON.stringify(summary));
}
