// Emit tables only on an explicit audit. No reference result is rewritten.
import { CARDS } from '../../data/swordDeck/cards';
import { EXAMINERS } from '../../data/swordDeck/examiners';
import { counter, exams, forms, policies, total, type Counter } from './audit';
import { campaigns, pilgrimage, type Path } from './auditTomb';

const labels = ['游龙', '斩岳', '引雷', '千蛊', '周天'];
const strategies = { read: '读势', rush: '唯伤', first: '左起', guard: '纯守' };
const paths: Path[] = ['valley', 'ridge'];
const depths = [6, 15] as const;
export function measure(seeds: number[]) {
  const practice = policies.map(policy => exams(seeds, policy));
  const proof = exams(seeds, 'read', true);
  const tombs = paths.flatMap(path => depths.map(depth => ({
    name: (path === 'valley' ? '近火' : '迎险') + depth + '关', depth, path,
    runs: policies.map(policy => campaigns(seeds, depth, policy, path)),
  })));
  return { seeds, practice, proof, tombs };
}
type Audit = ReturnType<typeof measure>;
const pct = (n: number, d: number) => d ? (100 * n / d).toFixed(1) + '%' : '—';
const avg = (n: number, d: number) => d ? (n / d).toFixed(2) : '—';
const played = (r: Counter) => Object.values(r.cards).reduce((a, b) => a + b, 0);
const measureRow = (r: Counter) => [
  r.wins + '/' + r.fights, pct(r.wins, r.fights), avg(r.turns, r.fights),
  pct(r.broken, r.fights), avg(r.breaks, r.fights), avg(r.interrupts, r.fights),
  pct(r.openKills, r.fights), pct(r.lit, r.fights), avg(played(r), r.fights), r.peak,
].join(' | ');
const heading = [
  '| 场次 | 兵形 | 胜局 | 胜率 | 合/局 | 破定局 | 破/局 | 截蓄/局 | 空门收尾 | 满灯局 | 出牌/局 | 单合峰 |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
];

export function tables(a: Audit) {
  const out = ['## 定种复测', '',
    '每格 ' + a.seeds.length + ' 种，首尾 ' + a.seeds[0] + '、' + a.seeds.at(-1) + '。', '',
    '| 对照 | 胜局/总局 | 胜率 | 游龙 | 斩岳 | 引雷 | 千蛊 | 周天 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|'];
  const line = (name: string, counts: number[], n: number) => {
    const wins = counts.reduce((x, y) => x + y, 0);
    out.push('| ' + [name, wins + '/' + (n * counts.length), pct(wins, n * counts.length),
      ...counts.map(c => pct(c, n))].join(' | ') + ' |');
  };
  for (const [i, policy] of policies.entries()) {
    line('七剑·' + strategies[policy], a.practice[i].map(r => total(r).wins), a.seeds.length * 7);
  }
  line('越境·读势', a.proof.map(r => total(r).wins), a.seeds.length * 6);
  for (const t of a.tombs) {
    for (const [i, policy] of policies.entries())
      line(t.name + '·' + strategies[policy], t.runs[i].map(r => r.completed), a.seeds.length);
  }
  const encounters = a.practice.flat(2).concat(a.proof.flat(), a.tombs.flatMap(t => t.runs.flat().map(r => r.all)));
  out.push('', '实结单战 ' + total(encounters).fights + ' 场（含中途落败；逐步核对行路不重复计场）。',
    '', '### 读势 · 逐位考官', '', ...heading);
  for (const [offset, block] of [a.practice[0], a.proof].entries()) {
    for (let r = 0; r < block[0].length; ++r) {
      const title = (offset ? '越境·' : '切磋·') + EXAMINERS[r + offset].name;
      block.forEach((row, i) => out.push('| ' + title + ' | ' + labels[i] + ' | ' + measureRow(row[r]) + ' |'));
    }
  }
  out.push('', '### 读势 · 冢中每场实战（并非整趟通关率）', '', ...heading);
  for (const t of a.tombs) t.runs[0].forEach((r, i) =>
    out.push('| ' + t.name + ' | ' + labels[i] + ' | ' + measureRow(r.all) + ' |'));
  out.push('', '### 读势 · 逐牌实出次数', '',
    '| 场次 | 兵形 | 出牌数 | 各简（含临时飞剑，不把残影当第二张） |', '|---|---|---:|---|');
  const group = (name: string, rows: Counter[]) => {
    rows.forEach((r, i) => {
      const cards = Object.entries(r.cards).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))
        .map(([id, count]) => CARDS[id].name + ' ' + count).join('、');
      out.push('| ' + [name, labels[i], played(r), cards].join(' | ') + ' |');
    });
  };
  group('七剑', a.practice[0].map(total));
  group('越境', a.proof.map(total));
  for (const t of a.tombs) group(t.name, t.runs[0].map(r => r.all));
  out.push('', '### 读势 · 行至该关的趟数', '',
    '每格从第一关开始，末尾另列通关数。可以由相邻差值还原每一关的失利，未抵达不算失败。', '',
    '| 路 | 兵形 | 逐关到达 | 通关 |', '|---|---|---|---:|');
  for (const t of a.tombs) {
    t.runs[0].forEach((r, i) =>
      out.push('| ' + [t.name, labels[i], r.rows.map(row => row.fights).join(' → '), r.completed].join(' | ') + ' |'));
  }
  return out.join('\n');
}

// Exploratory, NOT part of the original cohort. Use every ordered pairing,
// with an identical card pool in the two arms, to separate swapping from
// the fact that simply selecting a second form changes reward composition.
export function pairedRidge(seeds: number[]) {
  return forms.flatMap((main, i) => forms.flatMap((secondary, j) => {
    if (main === secondary) return [];
    const play = (swap: boolean, policy: 'read' | 'first' | 'rush' = 'read') => {
      const rows = Array.from({ length: 15 }, counter);
      const won = seeds.map(seed =>
        pilgrimage(main, seed, 15, policy, rows, 'ridge', secondary, swap).phase === 'complete');
      return { won, fights: total(rows).fights };
    };
    const held = play(false);
    const switched = play(true);
    const first = play(true, 'first');
    const rush = play(true, 'rush');
    return [{
      main, secondary, name: labels[i] + ' → ' + labels[j],
      held: held.won.filter(Boolean).length, switched: switched.won.filter(Boolean).length,
      gained: switched.won.filter((win, n) => win && !held.won[n]).length,
      lost: held.won.filter((win, n) => win && !switched.won[n]).length,
      first: first.won.filter(Boolean).length, rush: rush.won.filter(Boolean).length,
      fights: held.fights + switched.fights + first.fights + rush.fights,
    }];
  }));
}

export function swapTables(pairs: ReturnType<typeof pairedRidge>, n: number) {
  const lines = ['## 易兵旁证 · 迎险十五关', '',
    '各对各臂 ' + n + ' 趟，共 ' + (pairs.length * 4 * n) + ' 趟、' +
      pairs.reduce((v, p) => v + p.fights, 0) + ' 场；下表只看整程。', '',
    '| 主 → 副 | 读势不换 | 读势易兵 | 换后反胜 | 换后反败 | 左起易兵 | 唯伤易兵 |',
    '|---|---:|---:|---:|---:|---:|---:|'];
  for (const p of pairs) {
    lines.push('| ' + [p.name, p.held, p.switched, p.gained, p.lost, p.first, p.rush].join(' | ') + ' |');
  }
  return lines.join('\n');
}
