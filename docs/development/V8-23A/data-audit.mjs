// Hashes record each complete JSON projection at ba7ad3c. The table compaction
// for the cold build must not move a gate, edit prose or adjust a payout.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const expectations = {
  'mainQuest': {
    MAIN_QUEST: '27dbf072c0e2fabf4f1080d5645d4ac7393600370e58c661386cc52e33df266d',
    STORY_CHAPTERS: '28f97996910eeb0411cbcf462a228f63e0d9415fa03337198c1032678819a947',
    STORY_GOAL_DETAILS: '88819f441cee1e9f4a0f265d8d565988d3bba5ef62be78a14610b36a13114c13',
  },
  'realms': { REALMS: '3cf92f42b190becbfe9f4596e621f40493a39b5ca5a29572c3e5389415518f6c' },
  'arena': { ARENA_MASTERS: 'f243486def2bb47925020b1952ec2bb0feb86b1e4f49bcceefb18f535631c3a9' },
};
const actual = {};
for (const [table, keys] of Object.entries(expectations)) {
  const compiled = await build({ entryPoints: ['src/data/' + table + '.ts'], write: false, bundle: true, platform: 'node', format: 'esm' });
  const loaded = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].text).toString('base64'));
  for (const [key, expected] of Object.entries(keys)) {
    const hash = createHash('sha256').update(JSON.stringify(loaded[key])).digest('hex');
    assert.equal(hash, expected, 'startup table changed: ' + key);
    actual[key] = hash;
  }
}
console.log(JSON.stringify(actual, null, 2));
