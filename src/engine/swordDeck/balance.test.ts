import { expect, it } from 'vitest';
import { cohort, forms, policies, total } from './audit';
import { measure, pairedRidge, swapTables, tables } from './auditReport';

// The ordinary suite uses the 16 development seeds. The audit command uses
// 64 entirely different seeds, runs the same gates and prints the tables.
const full = import.meta.env.VITE_SWORD_AUDIT === 'full';
const seeds = full ? cohort(16, 64) : cohort(0, 16);

it('问剑定种对照：五兵形、七剑、越境实证、近火与迎险的六关和十五关', () => {
  expect(new Set(cohort(0, 80)).size).toBe(80);
  const results = measure(seeds);
  if (full) console.log(tables(results));
  const count = seeds.length;
  const [read, rush, first, guard] = results.practice.map(block => total(block.flat()));
  expect(read.fights).toBe(7 * forms.length * count);
  expect(guard.wins).toBe(0);
  expect(read.wins / read.fights).toBeGreaterThan(.55);
  expect(read.wins / read.fights).toBeLessThan(.96);
  expect(read.wins - Math.max(rush.wins, first.wins)).toBeGreaterThan(read.fights * .15);
  const winRates = results.practice[0].map(row => total(row).wins / (7 * count));
  expect(Math.max(...winRates) - Math.min(...winRates)).toBeLessThan(.25);
  for (const [i, form] of forms.entries()) {
    const statistics = total(results.practice[0][i]);
    expect(statistics.wins / statistics.fights, form).toBeGreaterThan(.5);
    expect(statistics.broken / statistics.fights, form).toBeGreaterThan(.7);
    expect(statistics.lit, form).toBeGreaterThan(0);
    expect(statistics.interrupts, form).toBeGreaterThan(0);
    expect(statistics.openKills, form).toBeGreaterThan(0);
    for (const row of [...results.practice[0][i], ...results.proof[i]]) {
      expect(row.fights).toBe(count);
      expect(row.wins, form + ' 应有破局之路').toBeGreaterThan(0);
    }
  }
  for (const t of results.tombs) {
    const clears = t.runs.map(rows => rows.reduce((n, r) => n + r.completed, 0));
    expect(clears[policies.indexOf('guard')]).toBe(0);
    if (t.depth === 15) expect(clears[0]).toBeGreaterThan(Math.max(clears[1], clears[2]));
    if (t.path === 'valley') {
      t.runs[0].forEach((run, i) => expect(run.completed, t.name + forms[i]).toBeGreaterThan(0));
    }
    for (const run of t.runs.flat()) {
      expect(run.rows[0].fights).toBe(count);
      expect(run.rows.at(-1)?.wins).toBe(run.completed);
      expect(run.all.peak).toBeLessThanOrEqual(14);
      for (let i = 1; i < t.depth; i++) expect(run.rows[i].fights).toBe(run.rows[i - 1].wins);
    }
  }
}, 180_000);

it('副兵形二十对同池平行实战：每合易兵与不易兵不能混为一组', () => {
  const fresh = full ? cohort(80, 32) : cohort(0, 2);
  const pairs = pairedRidge(fresh);
  if (full) console.log(swapTables(pairs, fresh.length));
  expect(pairs).toHaveLength(forms.length * (forms.length - 1));
  expect(new Set(pairs.map(p => p.name)).size).toBe(pairs.length);
  const sum = (key: 'switched' | 'first' | 'rush') => pairs.reduce((v, p) => v + p[key], 0);
  expect(sum('switched')).toBeGreaterThan(Math.max(sum('first'), sum('rush')));
  for (const p of pairs) {
    expect(p.switched - p.held).toBe(p.gained - p.lost);
    expect(p.fights).toBeGreaterThanOrEqual(4 * fresh.length);
    expect(p.fights).toBeLessThanOrEqual(60 * fresh.length);
  }
}, 180_000);
