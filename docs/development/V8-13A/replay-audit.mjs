// node docs/development/V8-13A/replay-audit.mjs (Node 24, npm ci, Git history)
// No user data or disk snapshots: create actual old envelopes in memory,
// decode them in the candidate, and compare both the bytes and the next move.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const base = 'c6dbd345cded8d2397bf81fa9c18830bd37101dc';
const expected = '77fca6a7e66ccafda32c16532a552fd5abfb8a838a38a5edd2f1206f417c1ea0';
const sources = [
  "export {createInitialState} from './src/engine/saveEngine'",
  "export {REALMS} from './src/data/realms'",
  "export * from './src/components/swordDeck/checkpoint'",
  "export * from './src/components/swordDeck/journey'",
  "export {decide} from './src/engine/swordDeck/audit'",
  "export {CAMP_CHOICES} from './src/data/swordDeck/routes'",
  "export {CARDS} from './src/data/swordDeck/cards'",
  "export {RELICS,SPIRITS,SCROLLS} from './src/data/swordDeck/relics'",
].join('\n');

async function load(frozen) {
  const { outputFiles } = await build({
    absWorkingDir: root, write: false, platform: 'node', format: 'esm', bundle: true,
    stdin: { contents: sources, resolveDir: root, loader: 'ts' },
    define: { 'import.meta.env.DEV': 'false', 'process.env.NODE_ENV': '"production"' },
    plugins: frozen ? [{
      name: 'old-envelope',
      setup(builder) {
        builder.onLoad({ filter: /\.tsx?$/ }, ({ path }) => {
          const key = relative(root, path).replaceAll('\\', '/');
          if (!key.startsWith('src/')) throw Error('非预期来源：' + key);
          return {
            loader: key.endsWith('.tsx') ? 'tsx' : 'ts',
            contents: execFileSync('git', ['show', base + ':' + key], {
              cwd: root, env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
            }),
          };
        });
      },
    }] : [],
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

function compare(before, after, label) {
  if (JSON.stringify(before) !== JSON.stringify(after)) throw Error('不一致：' + label);
}

function syntheticWorld(old) {
  const w = old.createInitialState(1790000000000);
  const relic = 'relic_wooden_sword';
  return {
    ...w, realmIndex: 6, unlockedSystems: old.REALMS[6].unlocksSystems,
    daoTiers: { gear_soul: 7 }, everDaoTiers: { gear_soul: 7 },
    natalWeaponId: relic, equippedRelics: [relic], ownedRelics: [relic],
    equippedBySlot: { ...w.equippedBySlot, weapon: relic }, relicStars: { [relic]: 5 },
    relicLockedAffix: { [relic]: 0 }, relicRefineLevels: { [relic]: 2 },
    battlePillSlots: ['battle_life', 'battle_pierce'], pills: { battle_life: 2, battle_pierce: 2 },
    tamedSwordSpirits: ['blood'], boundSwordSpirits: { [relic]: 'blood' },
    idleClock: { seed: 2054, farms: 0, furnace: 0, sweepRuns: 0, drops: 0, bountySec: 0, dropSec: 0 },
  };
}

function choose(old, journey) {
  const run = journey.run;
  if (run?.phase === 'map') {
    const lanes = run.depth === 15 ? [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0] : [0];
    return { type: 'lane', index: lanes[run.floor] };
  }
  if (run?.phase === 'camp') return { type: 'camp', index: 1 };
  if (run?.phase === 'reward') return { type: 'reward', index: -1 };
  return old.decide(old.currentBattle(journey), 'read');
}

async function audit() {
  const old = await load(true), current = await load(false);
  const result = { base, records: {}, runs: 0, checkpoints: 0, bytes: 0 };
  const hash = createHash('sha256');
  for (const key of ['CARDS', 'RELICS', 'SPIRITS', 'SCROLLS', 'CAMP_CHOICES']) {
    const withoutCopy = data => Object.values(data[key]).flat().map(({ description, ...rules }) => rules);
    compare(withoutCopy(old), withoutCopy(current), key);
    result.records[key] = withoutCopy(old).length;
  }
  const world = syntheticWorld(old), before = JSON.stringify(world);
  const owner = old.owner(world, null), profile = old.emptyProfile();
  compare(owner, current.owner(world, null), '归属');
  const groups = { trial: [1, 2, 3, 4, 5], exam: [1, 2, 3, 4, 5, 6, 7], tomb: [6, 15] };
  for (const [mode, indices] of Object.entries(groups)) for (const index of indices) {
    const plan = { form: 'flying_sword', secondary: 'heavy_melee', seed: 4206, index, from: 0, mode };
    let journey = old.startJourney(world, profile, plan);
    if (!journey) throw Error('开局失败：' + mode + index);
    result.runs++;
    for (let step = 0; !old.finished(journey); step++) {
      const label = mode + ' #' + index + ' step ' + step;
      if (step > 500) throw Error('无法收束：' + label);
      const raw = old.packPage(owner, profile, journey);
      const page = current.readPage(world, owner, raw);
      if (!page.active) throw Error('未能续局：' + label + ' ' + page.note);
      compare(raw, current.packPage(owner, page.profile, page.active), '回写 ' + label);
      result.checkpoints++;
      result.bytes += Buffer.byteLength(raw);
      hash.update(raw + '\n');
      const move = choose(old, journey);
      journey = old.advance(journey, move, world);
      const next = current.advance(page.active, move, world);
      if (!journey || !next) throw Error('无法推进：' + label);
      compare(journey, next, '续行 ' + label);
      // Formal shallow progress after floor one requires a main-save award;
      // stop at that boundary rather than forge an award in this audit.
      if (mode === 'tomb' && index === 6 && journey.run.floor === 1) break;
    }
  }
  compare(before, JSON.stringify(world), '主档不变');
  const digest = hash.digest('hex');
  if (digest !== expected) throw Error('原版快照指纹变化：' + digest);
  console.log(JSON.stringify({ ...result, digest }, null, 2));
}

audit().catch(error => {
  console.error(error.message.slice(0, 360));
  process.exitCode = 1;
});
