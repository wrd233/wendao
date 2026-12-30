import { describe, expect, it } from 'vitest';
import {
  campTomb, cardInfo, collectDeck, createBattle, createTomb, enterTomb, legalActions, stepBattle, type Battle,
} from '../../engine/swordDeck';
import { GEAR_SETS } from '../gearSets';
import { RELIC_MAP } from '../relicsAndTechniques';
import { CARDS, STARTERS } from './cards';
import { RELICS } from './relics';
import { CAMP_CHOICES, ROUTES } from './routes';
import { SWORD_PATHS } from './paths';
import { SEAL_NAMES, SET_POWERS, SIGNATURES } from './signatures';

const all = Object.values(CARDS);
const regular = all.filter(c => !c.seal && !c.signature);
const base = { mode: 'tomb', form: 'flying_sword', playerRank: 6, enemyRank: 7, seed: 4210 } as const;

function opening(ids: string[], relic: string) {
  const deck = ids.map((id, i) => ({ id, uid: i + 1, upgraded: false, warmth: 0 }));
  return createBattle({ ...base, mode: 'exam', enemyRank: 1, deck, relics: [relic] });
}

function play(b: Battle, id: string) {
  const card = b.hand.find(c => c.id === id);
  if (!card) throw Error('掌中无此简：' + id);
  const action = { type: 'play', uid: card.uid } as const;
  expect(legalActions(b)).toContainEqual(action);
  return stepBattle(b, action);
}

describe('问剑 · 百简校样', () => {
  it('八十本门简逐脉各八，三阶齐备；另收十五通用、十件名器、五方印', () => {
    expect(all).toHaveLength(110);
    expect(new Set(all.map(c => c.name)).size).toBe(all.length);
    expect(regular.filter(c => c.form === 'common')).toHaveLength(15);
    expect(SWORD_PATHS).toHaveLength(10);
    expect(new Set(regular.map(c => c.path).filter(Boolean))).toEqual(new Set(SWORD_PATHS));
    for (const [form, starter] of Object.entries(STARTERS)) {
      const native = regular.filter(c => c.form === form);
      expect(starter).toHaveLength(11);
      expect(native).toHaveLength(16);
      expect(new Set(native.map(c => c.tier))).toEqual(new Set(['凡', '灵', '秘']));
      expect(new Set(native.map(c => c.path)).size).toBe(2);
    }
    for (const path of SWORD_PATHS) {
      const lane = regular.filter(c => c.path === path);
      expect(lane, path).toHaveLength(8);
      expect(lane.some(c => c.kind === 'power'), path).toBe(true);
      expect(lane.some(c => c.damage > 0), path).toBe(true);
    }
    const pacts = regular.filter(c => c.kind === 'power');
    expect(pacts).toHaveLength(12);
    expect(pacts.every(c => c.tier !== '凡')).toBe(true);
    for (const c of all) {
      const values = [c.cost, c.damage, c.poise, c.block, c.draw ?? 0];
      expect(values.every(n => Number.isSafeInteger(n) && n >= 0), c.name).toBe(true);
      expect(c.cost, c.name).toBeLessThanOrEqual(3);
      // Beyond this width the mobile hand falls back to the path name.
      expect(c.description.length, c.name).toBeLessThanOrEqual(16);
      expect(c.name + c.description).not.toMatch(/[A-Za-z]|账本|结算|数值|属性|触发器/);
    }
  });

  it('名器按真器名核对；心法印按真实四件套名核对，不拿图录名顶替', () => {
    expect(Object.keys(SIGNATURES)).toHaveLength(10);
    expect(Object.keys(SET_POWERS)).toHaveLength(5);
    expect(all.filter(c => c.signature)).toHaveLength(10);
    expect(all.filter(c => c.seal)).toHaveLength(5);
    const named = [...Object.values(SIGNATURES), ...Object.values(SET_POWERS)];
    expect(new Set(named).size).toBe(15);
    expect(Object.keys(SEAL_NAMES).sort()).toEqual(named.sort());
    for (const [source, id] of Object.entries(SIGNATURES)) {
      expect(RELIC_MAP[source], source).toBeDefined();
      expect(CARDS[id]).toMatchObject({ id, kind: 'core', tier: '秘', name: SEAL_NAMES[id], signature: RELIC_MAP[source].name });
    }
    for (const [source, id] of Object.entries(SET_POWERS)) {
      const set = GEAR_SETS.find(s => s.id === source);
      expect(set?.pieces).toHaveLength(4);
      expect(CARDS[id]).toMatchObject({ id, kind: 'power', cost: 0, tier: '秘', name: SEAL_NAMES[id], seal: set?.name });
    }
    expect(CARDS[SIGNATURES.relic_cloud_sword]).toMatchObject({ name: '折云分影', cost: 0, effect: 'volley' });
    expect(CARDS[SIGNATURES.relic_thunder_box].name).toBe('噬雷引');
    expect(CARDS[SET_POWERS.qingming].name).toBe('青冥御阵');
  });

  it('每一简真实出手，起手明示与剑伤、削定、护身相符；整战心法仍可回匣', () => {
    // Isolate the rider: no inscriptions, relics, charging bonus or five-lamp
    // echo. Rank seven has enough poise to survive every unprepared opener.
    for (const c of all.filter(card => !card.seal)) {
      const deck = [{ id: c.id, uid: 1, warmth: 0, upgraded: false }];
      const b = createBattle({ ...base, mode: 'exam', deck });
      const before = structuredClone(b);
      const action = { type: 'play', uid: 1 } as const;
      expect(legalActions(b), c.name).toContainEqual(action);
      const shown = cardInfo(b, b.hand[0]);
      const played = stepBattle(b, action);
      expect(played, c.name).toEqual(stepBattle(before, action));
      expect(b, c.name).toEqual(before);
      expect(b.enemy.hp - played.enemy.hp, c.name).toBe(shown.damage);
      expect(b.enemy.poise - played.enemy.poise, c.name).toBe(shown.poise);
      expect(played.block, c.name).toBe(shown.block);
      expect(collectDeck(played).map(item => item.uid), c.name).toEqual([1]);
      if (c.kind === 'power') {
        expect(played.powers, c.name).toEqual([c.id]);
        expect(stepBattle(played, { type: 'end' }).powers, c.name).toEqual([c.id]);
      }
    }
  });

  it('折云分影先开空门，飞剑才吃双倍；两心法要亲手立起，四枚散意各护身', () => {
    // The two example hands in SPIRE_SYNERGY_CATALOG.md, not a random draft.
    const ids = ['windPact', 'snowPact', 'breath', 'sunder', 'fish', 'cloudSplit'];
    const b = opening(ids, 'reed');
    expect(b.powers).toEqual([]);
    const before = ids.slice(0, -1).reduce(play, b);
    expect(before.enemy.poise).toBe(1);
    expect(before.energy).toBe(0);
    const opened = play(before, 'cloudSplit');
    expect(opened.enemy.open).toBe(true);
    expect(before.enemy.hp - opened.enemy.hp).toBe(2);
    expect(opened.energy).toBe(1);
    const after = play(play(opened, 'flying'), 'flying');
    expect(opened.enemy.hp - after.enemy.hp).toBe(24);
    expect(after.stats.scattered).toBe(4);
    expect(after.block).toBe(8);
    expect(collectDeck(after).map(c => c.id)).toEqual(ids);
  });

  it('墨砚省下一气，先撑住十六点护身，再借八点开山', () => {
    const b = opening(['ironPact', 'pass', 'toll'], 'inkstone');
    const braced = play(play(b, 'ironPact'), 'pass');
    expect(braced.energy).toBe(1);
    expect(braced.enemy.poise).toBe(10);
    expect(braced.block).toBe(16);
    const after = play(braced, 'toll');
    expect(after.enemy.open).toBe(true);
    expect(after.energy).toBe(1);
    expect(braced.enemy.hp - after.enemy.hp).toBe(14);
    expect(after.block).toBe(16);
  });

  it('二十七古器分三档；双刃镇冢不混进营火', () => {
    const idols = Object.values(RELICS);
    expect(idols).toHaveLength(27);
    expect(new Set(idols.map(x => x.name)).size).toBe(idols.length);
    expect(idols.filter(x => x.tier === '普通')).toHaveLength(12);
    expect(idols.filter(x => x.tier === '精英')).toHaveLength(11);
    expect(idols.filter(x => x.tier === '镇冢').map(x => x.id).sort()).toEqual(['cloak', 'inversion', 'wedge', 'willow']);
  });

  it('五场问路各得一门不同心法或一件异宝，两次选择互斥，拾重者易为同档', () => {
    const forms = new Set<string>();
    for (const [floor, row] of ROUTES.deep.entries()) {
      for (const n of row) {
        if (n.story === undefined || n.story < 6) continue;
        const [learn, take] = CAMP_CHOICES[n.story];
        if (!learn.gift || !take.gift) throw Error('漏写来历：' + n.name);
        const card = CARDS[learn.gift];
        const relic = RELICS[take.gift];
        expect(card.kind).toBe('power');
        expect(card.seal).toBeUndefined();
        expect(relic.tier).not.toBe('镇冢');
        expect(learn.description).toContain(card.name);
        expect(take.description).toContain(relic.name);
        forms.add(card.form);
        const ready = enterTomb(createTomb({ ...base, depth: 15, floor }), n.lane);
        const learnt = campTomb(ready, 'learn');
        const taken = campTomb(ready, 'relic');
        expect(learnt.deck.at(-1)?.id).toBe(card.id);
        expect(learnt.relics).toEqual([]);
        expect(taken.deck).toEqual(ready.deck);
        expect(taken.relics).toEqual([relic.id]);
        expect(campTomb(learnt, 'relic')).toBe(learnt);
        expect(campTomb(taken, 'learn')).toBe(taken);
        const swapped = campTomb({ ...ready, relics: [relic.id] }, 'relic');
        expect(swapped.relics).toHaveLength(2);
        expect(swapped.relics[1]).not.toBe(relic.id);
        expect(RELICS[swapped.relics[1]].tier).toBe(relic.tier);
      }
    }
    expect(forms).toEqual(new Set(Object.keys(STARTERS)));
  });
});
