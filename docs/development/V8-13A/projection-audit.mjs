// From the repository root after npm ci:
// node docs/development/V8-13A/projection-audit.mjs
// Both bundles stay in memory. The reference comes from the exact Git tree,
// including its data, seeded policy, and reducer. Never rewrite the fixture.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const base = 'c6dbd345cded8d2397bf81fa9c18830bd37101dc';
const expected = JSON.parse(readFileSync(new URL('./projection-audit.json', import.meta.url), 'utf8'));

async function engine(frozen) {
  const contents = [
    "export * from './src/engine/swordDeck/index';",
    "export { forms, cohort, exam, decide } from './src/engine/swordDeck/audit';",
    "export { CARDS } from './src/data/swordDeck/cards';",
    "export { RELICS } from './src/data/swordDeck/relics';",
    frozen ? '' : "export { projectCard, projectGuard } from './src/engine/swordDeck/projection';",
  ].join('\n');
  const { outputFiles } = await build({
    absWorkingDir: root, write: false, format: 'esm', platform: 'node', bundle: true,
    stdin: { contents, resolveDir: root, loader: 'ts' },
    plugins: frozen ? [{
      name: 'frozen-sword-tree',
      setup(builder) {
        builder.onLoad({ filter: /\.ts$/ }, ({ path }) => {
          const key = relative(root, path).replaceAll('\\', '/');
          if (!key.startsWith('src/')) throw Error('非预期来源：' + key);
          return {
            loader: 'ts',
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

// Compare the full serialized shape, including RNG, order and card identity.
// Report only the first divergent field; never dump an entire game state.
function difference(a, b, path = '$') {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) return difference(a[key], b[key], path + '.' + key);
    }
    return path + ' 键顺序不同';
  }
  return path + ' 预期 ' + JSON.stringify(a) + '，实际 ' + JSON.stringify(b);
}

async function audit() {
  const old = await engine(true);
  const live = await engine(false);
  const hash = createHash('sha256');
  const result = { base, games: 0, trialActions: 0, steps: 0, projectedPlays: 0, forcedEnds: 0, directEnds: 0 };
  const equal = (a, b, label) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      throw Error('第 ' + result.steps + ' 步，' + label + '：' + difference(a, b));
    }
  };

  function step(original, current, action) {
    result.steps++;
    const before = JSON.stringify(current);
    const after = old.stepBattle(original, action);
    if (action.type === 'play' || action.type === 'end') {
      const play = action.type === 'play';
      const forecast = () => play ? live.projectCard(current, action.uid) : live.projectGuard(current);
      const p = forecast();
      if (!p) throw Error('第 ' + result.steps + ' 步合法动作没有预演');
      equal(p, forecast(), '重复预演');
      if (play) {
        result.projectedPlays++;
        result.forcedEnds += Number(p.autoEnded);
        equal(after, p.next, '出牌预演');
      } else result.directEnds++;
      const end = play && after.turn === original.turn ? old.stepBattle(after, { type: 'end' }) : after;
      equal({
        hp: end.hp, result: end.result, blocked: end.stats.blocked - original.stats.blocked,
        taken: end.stats.taken - (play ? p.immediate : original).stats.taken,
      }, {
        hp: p.endHp, result: p.endResult, blocked: p.blocked, taken: p.damageTaken + p.emberDamage,
      }, '收剑预演');
    }
    if (before !== JSON.stringify(current)) throw Error('第 ' + result.steps + ' 步预演污染原局');
    const actual = live.stepBattle(current, action);
    equal(after, actual, '正式出招');
    hash.update(JSON.stringify(actual) + '\n');
    return [after, actual];
  }

  for (let id = 1; id <= 5; id++) {
    const pending = [[old.createTrial(id), live.createTrial(id)]];
    while (pending.length) {
      const [original, current] = pending.pop();
      equal(original, current, '五试局面');
      const legal = old.legalActions(original);
      equal(legal, live.legalActions(current), '五试可行动作');
      for (const action of legal) {
        pending.push(step(original, current, action));
        result.trialActions++;
      }
    }
  }

  const signatures = Object.keys(old.CARDS).filter(id => old.CARDS[id].signature);
  for (const form of old.forms) for (let rank = 1; rank <= 7; rank++) {
    for (const mode of ['exam', 'tomb']) for (let i = 0; i < 4; i++) {
      const options = { ...old.exam(form, rank, old.cohort(i, 1)[0], mode === 'exam' && i % 2 === 1), mode };
      if (mode === 'tomb') {
        options.playerRank = 7;
        options.elite = i % 2 === 1;
        options.relics = Object.keys(old.RELICS).filter((_, j) => j % 4 === i);
        options.powers = ['ironPact', 'windPact', 'mingwangSeal', 'lakePact'];
        options.signatures = [signatures[(rank + i) % signatures.length]];
      }
      let original = old.createBattle(options);
      let current = live.createBattle(structuredClone(options));
      equal(original, current, '开局');
      result.games++;
      for (let n = 0; original.result === 'playing'; n++) {
        if (n >= 800) throw Error('牌局未能收束');
        equal(old.legalActions(original), live.legalActions(current), '对局可行动作');
        [original, current] = step(original, current, old.decide(original, 'read'));
      }
    }
  }
  const report = { ...result, stepStateSha256: hash.digest('hex') };
  equal(expected, report, '固定向量');
  console.log(JSON.stringify(report, null, 2));
}

audit().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
