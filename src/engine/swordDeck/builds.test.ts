import { expect, it } from 'vitest';
import { CARDS, STARTERS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import { cohort, forms } from './audit';
import { builds, loadout, measureBuilds, shieldTrial, singleRelics } from './auditBuilds';
import { createBattle, legalActions, stepBattle } from './index';

// V8-09A used indices 0–111. Keep development (112–119) disjoint from
// the new reported cohort (120–183). Reports are never written by tests.
const full = import.meta.env.VITE_SWORD_AUDIT === 'full';
const seeds = full ? cohort(120, 64) : cohort(112, 8);

it('五形十路各有可抓的主心法与两张非初始剑简，禁带专属或不可得的牌', () => {
  expect(new Set(cohort(0, 248)).size).toBe(248);
  expect(new Set(builds.map(b => b.power)).size).toBe(10);
  for (const f of forms) expect(builds.filter(b => b.form === f)).toHaveLength(2);
  for (const b of builds) {
    expect(CARDS[b.power].kind).toBe('power');
    expect(new Set([...b.picks, b.power]).size).toBe(3);
    for (const id of [...b.picks, b.power]) {
      expect(STARTERS[b.form]).not.toContain(id);
      expect(CARDS[id].form).toBe(b.form);
      expect(CARDS[id].signature || CARDS[id].seal).toBeFalsy();
    }
    for (const id of b.relics) expect(RELICS[id], id).toBeDefined();
    expect(createBattle(loadout(b, seeds[0], 6, 'both')).powers).toEqual([]);
  }
});

it('十路按相同起手对打三位冢主：读势、两种盲打、纯守、去心法与去古器，并从零走完十五关', () => {
  const rows = measureBuilds(seeds);
  if (full || import.meta.env.VITE_SWORD_AUDIT === 'pilot') {
    console.log('定种 ' + JSON.stringify(seeds));
    for (const row of rows) console.log('读势对照 ' + JSON.stringify(row));
  }
  for (const r of rows) {
    for (const arm of [r.read, r.first, r.rush, r.guard, r.power, r.relic, r.neither]) {
      expect(arm.fights).toBe(3 * seeds.length);
      expect(arm.peakTurn).toBeLessThanOrEqual(60);
      expect(arm.peakPlay).toBeLessThanOrEqual(14);
    }
    for (const cut of [r.power, r.relic, r.neither]) {
      expect(r.read.wins - cut.wins).toBe(cut.gained - cut.lost);
    }
    expect(r.guard.wins).toBe(0);
    expect(r.read.markers, r.title + ' 应当打出流派招牌动作').toBeGreaterThan(0);
    expect(r.read.winsWithPower, r.title + ' 心法发动后应有破局机会').toBeGreaterThan(0);
    expect(r.route.cleared, r.title + ' 从零出发应能通关').toBeGreaterThan(0);
    expect(r.route.battles.fights).toBeLessThanOrEqual(15 * seeds.length);
    expect(r.route.battles.fights).toBeGreaterThanOrEqual(15 * r.route.cleared);
    expect(r.route.activeCleared, r.title).toBeGreaterThan(0);
    expect(r.route.activeCleared).toBeLessThanOrEqual(r.route.cleared);
    expect(r.route.active).toBeLessThanOrEqual(r.route.obtained);
    expect(r.route.obtained).toBeLessThanOrEqual(r.route.offered);
  }
  const wins = (key: 'read' | 'rush' | 'first') => rows.reduce((n, r) => n + r[key].wins, 0);
  expect(wins('read') - Math.max(wins('rush'), wins('first'))).toBeGreaterThan(0.15 * 30 * seeds.length);
}, 180_000);

it('每一枚可出剑简皆经真实动作触发，输入不改、同种跨序列化重放与手牌去重一致', () => {
  for (const c of Object.values(CARDS).filter(c => !c.seal)) {
    // A lock targets a title, not an instance. Keep the five filler titles
    // disjoint from the probe so that the locked copy really is UID 1.
    const filler = ['guard', 'sunder', 'strike', 'finish', 'ford', 'focus'].filter(id => id !== c.id).slice(0, 5);
    const b = createBattle({
      form: c.form === 'common' ? 'flying_sword' : c.form, seed: seeds[0], mode: 'tomb', enemyRank: 6,
      playerRank: 6, deck: [c.id, ...filler].map((id, i) =>
        ({ id, uid: i + 1, warmth: 0, upgraded: false })), lockId: c.id,
    });
    expect(b.hand[0]).toMatchObject({ id: c.id, uid: 1 });
    const a = legalActions(b).find(a => a.type === 'play' && a.uid === 1);
    if (!a) throw Error('第一简不能打出：' + c.name);
    const initial = JSON.stringify(b);
    const n = stepBattle(b, a);
    expect(n.stats.byCard[c.id], c.id).toBe(1);
    expect(JSON.stringify(b)).toBe(initial);
    expect(JSON.stringify(stepBattle(JSON.parse(initial), a))).toBe(JSON.stringify(n));
    const all = [...n.hand, ...n.draw, ...n.discard, ...n.exhaust];
    expect(new Set(all.map(card => card.uid)).size, c.id).toBe(all.length);
  }
});

it('铁壁两刃只在有护身时出手；同一匣禁用两刃，能破定也不能拖胜', () => {
  const rows = shieldTrial(seeds);
  if (full || import.meta.env.VITE_SWORD_AUDIT === 'pilot') console.log('铁壁 ' + JSON.stringify(rows));
  let wins = 0;
  for (const { wall, noEdge } of rows) {
    expect(noEdge.wins).toBe(0);
    expect(noEdge.breaks).toBeGreaterThan(0);
    expect(wall.fights).toBe(noEdge.fights);
    wins += wall.wins;
  }
  expect(wins).toBeGreaterThan(0);
}, 30_000);

it('单器横向对照：同种同匣单独佩带每件古器，未易兵的拨浪鼓应与空手完全一致', () => {
  const fresh = full ? cohort(216, 32) : seeds.slice(0, 2);
  const { control, rows } = singleRelics(fresh);
  if (full || import.meta.env.VITE_SWORD_AUDIT === 'pilot') console.log('单器 ' + JSON.stringify({ fresh, control, rows }));
  for (const row of rows) {
    expect(row.fights).toBe(10 * fresh.length);
    expect(row.wins - control.wins).toBe(row.gained - row.lost);
  }
  expect(rows.find(r => r.id === 'rattle')).toEqual({ id: 'rattle', ...control });
}, 120_000);
