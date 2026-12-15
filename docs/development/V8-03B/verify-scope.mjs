import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const base = 'ffb420690315ddf92703d814316b91c78752f046';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const { values } = parseArgs({ options: { 'build-log': { type: 'string' } } });
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
git('merge-base', '--is-ancestor', base, 'HEAD');
git('diff', '--check', base);
git('diff', '--cached', '--check');

const allowed = [
  /^src\/types\/game\.ts$/,
  /^src\/store\/(?:useGameStore|worldStore)\.ts$/,
  /^src\/engine\/(?:saveEngine|historicalSave|progressionEngine|progressionUnlocks|attentionEngine|caveGrid|caveBlueprint|caveFootprint|caveAdvisor|farmEngine|pocketCosmosEngine|alchemyEngine|offlineEngine|offlineReturnEngine)\.ts$/,
  /^src\/data\/(?:alchemyDepth|pills)\.ts$/,
  /^src\/components\/(?:panels\/(?:CavePanel|AlchemyPanel|MeridianPanel)|hub\/HubMountain|modals\/(?:OfflineBriefingModal|DaoBodySheet))\.tsx$/,
  /^docs\/development\/V8-03B\//,
];
const scopedStyles = /^src\/components\/(?:panels|modals|hub)\/(?:caveCraft|caveCare|daoPaths|alchemyCraft|kilnCraft|offlineBriefing|offlineReturn|v8-03b-[\w-]+)\.css$/;
const changes = [...new Set([
  ...git('diff', '--name-only', '--no-renames', '-z', base).split('\0'),
  ...git('ls-files', '--others', '--exclude-standard', '-z').split('\0'),
].filter(Boolean))].sort();
const original = new Set(git('ls-tree', '-r', '--name-only', '-z', base).split('\0'));
assert.deepEqual(changes.filter(p => !allowed.some(rule => rule.test(p)) && !(scopedStyles.test(p) && !original.has(p))), [],
  'changes outside V8-03B whitelist');
const result = { base, changes, whitelist: true };
if (values['build-log']) {
  const log = readFileSync(resolve(values['build-log']), 'utf8');
  assert.match(log, /built in /i, 'expected completed Vite build');
  assert.doesNotMatch(log, /chunks are larger|chunk size warning/i, 'Vite chunk-size warning');
  const dist = resolve(root, 'dist/assets');
  const sizes = readdirSync(dist).filter(file => file.endsWith('.js'))
    .map(file => ({ file, bytes: statSync(resolve(dist, file)).size })).sort((a, b) => b.bytes - a.bytes);
  assert(sizes.length > 0, 'expected emitted JavaScript chunks');
  assert(sizes[0].bytes <= 500000, 'emitted JavaScript chunk exceeds 500 kB');
  result.build = { warningsOver500kB: 0, jsChunkCount: sizes.length, largest: sizes[0] };
}
console.log(JSON.stringify(result, null, 2));
