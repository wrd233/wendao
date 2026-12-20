// Read-only, from actual Playwright records. No expected outcomes are regenerated here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.env.EVIDENCE || process.argv[2];
assert(root, 'pass EVIDENCE or evidence root');
const parse = (file) => JSON.parse(fs.readFileSync(path.join(root, file, 'report.json'), 'utf8'));
const systems =
  'meridian combat gear arena school alchemy clones sect cave market codex refining talents laws prestige'.split(
    ' ',
  );
const dao = 'gear alchemy sect market talents meridian cave'.split(' ');
const courses = 'alchemy warm cave breakthrough arena grow forge contract'.split(' ');

function audit(scenes, lessons, dir = 'lessonFinal') {
  assert.equal(scenes.length, systems.length * 2);
  assert.equal(lessons.length, courses.length * 2);
  for (const phone of [false, true]) {
    for (const id of systems) {
      const r = scenes.find((s) => s.phone === phone && s.id === id);
      assert(r?.ok, id + ' missing');
      assert.deepEqual(r.errors, []);
      if (id === 'prestige') {
        assert.equal(r.native, 'ferry');
        continue;
      }
      assert.equal(r.anchor.count, 0);
      assert(r.anchor.focus);
      assert.equal(r.focus, 'scene-info-btn');
      assert.deepEqual(r.geometry, { count: 1, inside: true, overlap: 0 });
      assert(r.first && r.result);
      if (dao.includes(id)) assert(r.dao && r.arrival?.focus);
    }
    for (const task of courses) {
      const r = lessons.find((s) => s.phone === phone && s.task === task);
      assert(r?.ok, task + ' missing');
      assert.deepEqual(r.errors, []);
      assert.equal(r.negative.confirmations, 0, task + ' awarded on focus');
      assert(r.negative.focus.includes('guide-spotlight'));
      const firstBreak = dir === 'lessonFirst' && task === 'breakthrough';
      for (const image of r.images)
        assert(fs.statSync(path.join(root, firstBreak ? 'firstBreak' : dir, image)).size > 1024);
      const action = r.actions.at(-1);
      const evidence = {
        alchemy: ['.hearth', '已出炉'],
        warm: ['.hearth', '已出炉'],
        cave: ['[data-cave-tool=study]', '相生已成'],
        arena: ['[data-guide=arena-ladder]', 'confirmed'],
        breakthrough: ['[data-guide=breakthrough]', '炼气圆满'],
        grow: ['[data-relic-confirm]', '温养已成'],
        contract: ['[data-relic-confirm]', '本命已定'],
        forge: ['[data-try-shape]', '试演已成'],
      }[task];
      assert.equal(action.selector, evidence[0]);
      if (!firstBreak) assert(r.result.includes(evidence[1]), task + ' no result');
      if (task === 'breakthrough') assert.deepEqual([r.realmBefore, r.realmAfter], [0, 1]);
      if (task === 'warm' || task === 'alchemy') {
        const first = r.actions.at(-2);
        assert(first.hint.join('').includes(task === 'warm' ? '接火' : '投药'));
        assert(action.control[0].includes('data-kiln-step="press"'));
        assert(action.hint.join('').includes('就是现在'));
      }
    }
  }
}
const scenes = parse('lessonScenes');
if (fs.existsSync(path.join(root, 'lessonRetry', 'report.json'))) {
  for (const row of parse('lessonRetry')) {
    const index = scenes.findIndex((s) => s.id === row.id && s.phone === row.phone);
    assert(index >= 0 && !scenes[index].ok, 'only incomplete gestures may be replaced');
    scenes[index] = row;
  }
}
const rows = parse('lessonFinal');
audit(scenes, rows);
if (fs.existsSync(path.join(root, 'lessonFirst'))) {
  const first = parse('lessonFirst');
  for (const row of parse('firstBreak')) {
    const i = first.findIndex((s) => s.phone === row.phone && s.task === 'breakthrough');
    assert(!first[i].ok && row.task === 'breakthrough');
    first[i] = row;
  }
  audit(scenes, first, 'lessonFirst');
}
if (fs.existsSync(path.join(root, 'lessonScenes2'))) audit(parse('lessonScenes2'), rows);
for (const task of courses) {
  const changed = structuredClone(rows);
  changed.find((r) => r.task === task).negative.confirmations = 1;
  assert.throws(() => audit(scenes, changed), /awarded on focus/);
}
console.log(
  '30 scene gestures / 14 Dao routes / 16 course results, 16 interrupted controls. Rejected 8 false positives.',
);
