/**
 * Non-browser acceptance: base branch invariants, shipped portrait cap,
 * original route identity, and no dependency or unrelated file writes.
 * Node 24, from the worktree containing the pinned commit.
 */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {PORTRAITS, parseTiandao} from '../../../src/engine/chronicle/tiandaoSchema.ts';
import {sceneDuration} from '../../../src/components/chronicle/InkAvgTiming.ts';
const base = '1ca3d45cf8e3ff252d624fd9e12a7fe7e285855a';
const git = (...args) => execFileSync('git', args, {encoding:'utf8'});
const files = [...new Set([
  ...git('diff','--name-only','-z',base).split('\0'),
  ...git('ls-files','--others','--exclude-standard','-z').split('\0'),
].filter(Boolean))].sort();
const allowed = /^(src\/(components\/chronicle\/|engine\/chronicle\/|data\/tiandaoArcs\/)|src\/components\/hub\/HubMountain\.tsx$|public\/art\/portraits\/|tiandao\/|docs\/development\/V8-06A\/)/;
assert.ok(files.length > 0 && files.every(f => allowed.test(f)), files.filter(f => !allowed.test(f)).join('\n'));
let sceneCount = 0, beatCount = 0;
const timing = [];
for (const id of ['night-ferry','pine-furnace','second-lamp']) {
  const path = 'src/data/tiandaoArcs/' + id + '.json';
  const raw = readFileSync(path,'utf8');
  const current = JSON.parse(raw);
  assert.deepEqual(parseTiandao(raw), current);
  for (const scene of current.scenes) {
    const beats = scene.beats;
    assert.ok(beats.length >= 4 && beats.length <= 8 && beats.some(beat => !!beat.portrait), id + ':' + scene.id);
    const ms = sceneDuration(beats);
    assert.ok(ms >= 20000 && ms <= 40000, id + ':' + scene.id + ':' + ms);
    timing.push(ms);
    sceneCount++;
    beatCount += beats.length;
    delete scene.beats;
  }
  assert.deepEqual(current,JSON.parse(git('show',base+':'+path)),id+' changed old text, conditions or outcomes');
}
const dir = 'public/art/portraits/';
const actual = readdirSync(dir).filter(f=>f.endsWith('.webp')).sort();
assert.deepEqual(actual, PORTRAITS.map(id=>id+'.webp').sort());
const portraits = actual.map(name => {
  const bytes = statSync(dir + name).size;
  assert.ok(bytes > 0 && bytes <= 60_000, name + ':' + bytes);
  return {name, bytes};
});
console.log(JSON.stringify({base, scopedFiles: files.length, sceneCount, beatCount,
  automaticPacingMs: [Math.min(...timing), Math.max(...timing)], portraits}, null, 2));
