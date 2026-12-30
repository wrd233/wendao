import { describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../../audio/inkSynth';
import { scrolls } from '../../data/exploration/scrolls';
import { useGameStore } from '../../store/useGameStore';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import type { GameState, LifeDoctrine } from '../../types/game';
import { recordMasterVictory } from '../arenaRules';
import { openBook } from '../chronicle/biography';
import { actLives } from '../chronicle/lives';
import { elapseLives, YEAR_SEC } from '../chronicle/livesClock';
import { exportTiandao } from '../chronicle/tiandaoExport';
import { collectRelics } from '../equipmentCollection';
import { GARDEN_YEAR_SEC, tendCave } from '../farmEngine';
import { resolveGathering } from '../gatheringEngine';
import { equipmentPatch } from '../gearSetEngine';
import { marketSession, resolveGhost } from '../ghostMarketEngine';
import { resetMortalLife } from '../prestigeEngine';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../saveEngine';
import { POOL_READINGS, TOWER_DISCOVERIES } from '../towerClues';
import { towerRegion } from '../towerFusion';
import { dispatchSuppression } from '../towerSuppression';
import {
  applyExploration, explorationIndicator, explorationKey, explorationView, explorationViews, SCROLLS, validExploration,
  type Act, type Choice, type ExplorationAction, type ScrollId, type Scrolls, type Spot,
} from './index';
import { seal } from './paper';
import { POOL_HERBS, POOL_SITES } from './pool';

const begin = (best = 50, realm = 0): GameState => ({
  ...createInitialState(1000), bestTowerWave: best, towerPeakWave: best, realmIndex: realm,
});
function revive(s: GameState) {
  const loaded = parseSave(serializeSave(s, 1000), 1000);
  expect(loaded).not.toBeNull();
  return loaded!;
}
const see = (s: GameState, id: ScrollId, spot: Spot): ExplorationAction =>
  ({ type: 'see', id, spot, clue: explorationView(s, id).spots[spot].clue });
const choice = (s: GameState, id: ScrollId, act: Act, choice: Choice): ExplorationAction =>
  ({ type: 'choose', id, act, choice, witness: explorationView(s, id).witness });
function take(s: GameState, action: ExplorationAction) {
  const before = serializeSave(s, 1000);
  const patch = applyExploration(s, action);
  expect(patch).not.toBeNull();
  expect(serializeSave(s, 1000)).toBe(before);
  const next = revive({ ...s, ...patch });
  expect(applyExploration(next, action)).toBeNull();
  expect(validExploration(next)).toBe(true);
  return next;
}
function three(s: GameState, id: ScrollId, path: readonly Spot[] = [0, 1, 2]) {
  for (const spot of path) s = take(s, see(s, id, spot));
  return s;
}
function core(s: GameState, id: ScrollId) {
  const all = three(s, id);
  return take(all, choice(all, id, 'core', 0));
}
function again(s: GameState) {
  const n = resetMortalLife(s, createInitialState(1000), null, 0);
  return revive({ ...n, activeDestinyId: n.pendingDestinyChoices[0], pendingDestinyChoices: [] });
}

describe('五门无序，旧游可温', () => {
  it.each([
    ['pool', 5, '玄鳞妖蟒'], ['tomb', 15, '伏灯山魈'], ['kiln', 25, '吞铁古犀'],
    ['ferry', 35, '烬衣侯'], ['star', 50, '玄冥妖尊'],
  ] as const)('%s 对照塔中实敌、锁前与前世，三景六种顺序同样成戏', (id, floor, king) => {
    expect(towerRegion(floor).enemy).toBe(king);
    expect(scrolls[id]).toMatchObject({ floor, king });
    const early = begin(floor - 1);
    expect(explorationView(early, id).unlocked).toBe(false);
    expect(applyExploration(early, see(early, id, 0))).toBeNull();
    const before = { ...early, towerPeakWave: 486 };
    expect(explorationView(before, id)).toMatchObject({ unlocked: true, active: false });
    expect(applyExploration(before, see(before, id, 0))).toBeNull();
    for (const path of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]] as const) {
      const s = begin(floor);
      const pair = three(s, id, path.slice(0, 2));
      expect(explorationView(pair, id).complete).toBe(false);
      expect(applyExploration(pair, choice(pair, id, 'core', 1))).toBeNull();
      const all = take(pair, see(pair, id, path[2]));
      expect(explorationView(all, id)).toMatchObject({ complete: true, ready: 'core' });
      expect(applyExploration(all, choice(all, id, 'deep', 0))).toBeNull();
      const heard = take(all, choice(all, id, 'core', 1));
      expect(applyExploration(heard, choice(heard, id, 'core', 0))).toBeNull();
      expect(explorationView(heard, id).core?.choice).toBe(1);
      expect(heard.herbs).toEqual(all.herbs);
      expect(heard.spiritStones).toBe(s.spiritStones);
      expect(heard.towerRewardWave).toBe(s.towerRewardWave);
    }
  });

  it('化神可先登废殿，不能借此驻守；元婴未到第五十层仍须止步', () => {
    expect(explorationView(begin(0, 5), 'star').active).toBe(false);
    const visitor = core(begin(0, 6), 'star');
    expect(explorationView(visitor, 'star').ready).toBe('deep');
    expect(visitor.bestTowerWave).toBe(0);
    expect(dispatchSuppression(visitor, 50)).toBeNull();
    expect(explorationView(visitor, 'pool').unlocked).toBe(false);
  });

  it('原有七迹保持原序、原产物，兼容 V20 与 V21；今生未破关只读，不可再领', () => {
    for (const key of TOWER_DISCOVERIES) {
      expect(POOL_SITES[key]).toBe(POOL_READINGS[key].spot);
      expect(POOL_HERBS[key]).toBe(POOL_READINGS[key].herb);
    }
    const s = begin(5);
    const discoveries = ['plum', 'return', 'pool', 'stele', 'root', 'echo', 'frost'];
    for (const schemaVersion of [20, 21]) {
      const legacy = parseSave(JSON.stringify({ ...s, schemaVersion, towerInk: { ...s.towerInk, discoveries } }))!;
      expect(legacy.towerInk.scrolls).toBeUndefined();
      expect(legacy.towerInk.discoveries).toEqual(discoveries);
      const core = take(legacy, choice(legacy, 'pool', 'core', 0));
      const deep = take(core, choice(core, 'pool', 'deep', 1));
      expect(deep.herbs).toEqual(legacy.herbs);
      const old = again(deep);
      expect(explorationView(old, 'pool')).toMatchObject({ active: false, unlocked: true, history: discoveries });
      expect(explorationView(old, 'pool').deep).toEqual(explorationView(deep, 'pool').deep);
      for (const spot of [0, 1, 2] as const) expect(applyExploration(old, see(old, 'pool', spot))).toBeNull();
    }
  });

  it('初见三景不偷拿花：须另行采花、寻根、辨霜、问梅，迟来的同一指不作两次', () => {
    const s = begin(5);
    for (const broken of [-1, .5, Infinity, NaN, Number.MAX_SAFE_INTEGER]) {
      const bad = { ...s, herbs: { ...s.herbs, green_spirit_grass: broken } };
      expect(applyExploration(bad, see(bad, 'pool', 0))).toBeNull();
    }
    const one = take(s, see(s, 'pool', 1));
    const all = three(one, 'pool', [0, 2]);
    expect(applyExploration(all, see(s, 'pool', 1))).toBeNull();
    const story = take(all, choice(all, 'pool', 'core', 0));
    expect(story.herbs.snowbell).toBeUndefined();
    const echo = take(story, see(story, 'pool', 1));
    expect(explorationView(echo, 'pool').ready).toBeUndefined();
    const scholar = { ...echo, realmIndex: 2, daoTiers: { alchemy_sage: 1, gear_soul: 1 } };
    const old = three(scholar, 'pool');
    expect(old.towerInk.discoveries).toEqual(['pool', 'stele', 'plum', 'echo', 'root', 'frost', 'return']);
    expect(old.herbs).toMatchObject({ green_spirit_grass: 1, snowbell: 1, frost_pollen: 1 });
    expect(explorationView(old, 'pool').ready).toBe('deep');
  });
});

const sword = 'relic_cloud_sword';
const signature = { qi_gathering_pill: { name: '隔江雨', note: 'warm' } } as const;
function ownRecipe(s: GameState): GameState {
  return { ...s, alchemy: { ...s.alchemy, signatures: signature, mastered: { qi_gathering_pill: 'gentle' } } };
}

describe('再悟须有其事', () => {
  it('古冢辨佩剑而非图录，亦认剑道、斩岳、论道胜绩；不可换过见闻再落旧签', () => {
    const s = core(begin(15), 'tomb');
    const tomb = (s: GameState) => explorationView(s, 'tomb');
    expect(tomb(s).ready).toBeUndefined();
    const owned = { ...s, ...collectRelics(s, [sword]) };
    expect(tomb(owned).ready).toBeUndefined();
    const equipped = { ...owned, ...equipmentPatch({ ...s.equippedBySlot, weapon: sword }) };
    expect(tomb({ ...equipped, phantomRelicIds: [sword] }).ready).toBeUndefined();
    expect(tomb({ ...equipped, starterReplicaIds: [sword] }).ready).toBeUndefined();
    expect(tomb(equipped).witness.blade).toBe(true);
    expect(tomb({ ...s, daoTiers: { gear_soul: 1 } }).ready).toBeUndefined();
    expect(tomb({ ...s, daoTiers: { gear_soul: 2 } }).ready).toBe('deep');
    const bold: GameState = { ...s, realmIndex: 4, towerInk: { ...s.towerInk, form: 'blade' } };
    expect(tomb(bold).ready).toBe('deep');
    expect(tomb({ ...bold, realmIndex: 3 }).ready).toBeUndefined();
    const master = { ...s, realmIndex: 4 };
    const won = { ...master, ...recordMasterVictory(master, 'lu_qingsong', () => .13) };
    expect(tomb(won).witness.duel).toBe(true);
    expect(applyExploration(won, choice(equipped, 'tomb', 'deep', 0))).toBeNull();
    expect(tomb(take(won, choice(won, 'tomb', 'deep', 1))).deep?.witness).toMatchObject({ duel: true, blade: false });
  });

  it('赤炉认本人实题丹方，不认残页、空名或只承继的题名；底稿不泄露私题与未选一支', () => {
    const s = core(begin(25), 'kiln');
    const full = ownRecipe(s);
    const partial = { ...s, alchemy: { ...s.alchemy, signatures: signature } };
    expect(explorationView(partial, 'kiln').ready).toBeUndefined();
    for (const name of ['', ' ', '超出题名长度的名字']) {
      const draft = { ...full, alchemy: { ...full.alchemy, signatures: { qi_gathering_pill: { ...signature.qi_gathering_pill, name } } } };
      expect(explorationView(draft, 'kiln').ready).toBeUndefined();
    }
    const born = again(full);
    expect(explorationView(born, 'kiln').witness.recipe).toBe(true);
    born.lives!.history[0].recipes[0].authored = false;
    expect(explorationView(born, 'kiln').witness.recipe).toBe(false);
    expect(explorationView(full, 'kiln').ready).toBe('deep');
    const deep = take(full, choice(full, 'kiln', 'deep', 1));
    const exportText = JSON.stringify(exportTiandao(deep));
    expect(exportText).not.toContain('隔江雨');
    expect(exportText).toContain('素绢回缄');
    expect(exportText).toContain('一片冷釉');
    expect(exportText).not.toContain('焦边残方');
  });

  it('异火、雅集青眼与千年珍株分别能引炉烟；差一瞬不作千年', () => {
    const s = core(begin(25), 'kiln');
    const kiln = (s: GameState) => explorationView(s, 'kiln');
    expect(kiln({ ...s, spiritFire: 'lotus', spiritFires: [] }).ready).toBeUndefined();
    expect(kiln({ ...s, spiritFire: 'lotus', spiritFires: ['lotus'] }).ready).toBe('deep');
    expect(kiln({ ...s, daoTiers: { alchemy_sage: 1 } }).ready).toBe('deep');
    const shore: GameState = { ...s, unlockedSystems: ['market'], herbs: { green_spirit_grass: 60, crimson_ginseng: 10 } };
    const now = 3600000;
    const gift = resolveGathering(shore, {
      session: marketSession(shore, now), merchantId: 'herbalist', offerId: 'warmth',
    }, now);
    expect(gift).not.toBeNull();
    expect(kiln({ ...shore, ...gift }).witness.favor).toBe(true);
    s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 300, plantedAt: 1, keptSec: GARDEN_YEAR_SEC * 1000 - .01 } };
    expect(kiln(s).ready).toBeUndefined();
    const before = explorationKey(s);
    s.caveGrid[0][0].farm!.keptSec = GARDEN_YEAR_SEC * 1000;
    expect(explorationKey(s)).not.toBe(before);
    expect(kiln(s).witness.plant).toBe(true);
    const back = take(s, choice(s, 'kiln', 'deep', 0));
    expect(back.caveGrid).toEqual(s.caveGrid);
  });

  it('辨宝与结怨分别起潮；空开一次夜市不算，换场后犹记旧怨', () => {
    let s: GameState = { ...core(begin(35, 6), 'ferry'), spiritStones: 1e7, unlockedSystems: ['market'] };
    const ferry = () => explorationView(s, 'ferry');
    const now = 3600000, session = marketSession(s, now);
    s = { ...s, ...resolveGhost(s, { kind: 'open', session }, now) };
    expect(ferry().ready).toBeUndefined();
    s = { ...s, ...resolveGhost(s, { kind: 'inspect', session, index: 3 }, now) };
    expect(ferry().witness).toMatchObject({ market: true, snub: false });
    const pause = choice(s, 'ferry', 'deep', 1);
    s = { ...s, ...resolveGhost(s, { kind: 'pressure', session, index: 3 }, now) };
    expect(ferry().witness).toMatchObject({ market: true, snub: true });
    expect(applyExploration(s, pause)).toBeNull();
    s = { ...s, ...resolveGhost(s, { kind: 'open', session: session + 1 }, now + 7200000) };
    expect(ferry().witness).toMatchObject({ market: false, snub: true });
    const after = take(s, choice(s, 'ferry', 'deep', 1));
    expect(after.bazaar.ghost).toEqual(s.bazaar.ghost);
    expect(after.spiritStones).toEqual(s.spiritStones);
  });

  it('前一幕亲见过的事，不因鬼市换场、千年草归药囊就忘记；未见过的也不从物品反推', () => {
    const now = 3600000;
    let s: GameState = { ...begin(35), unlockedSystems: ['market', 'cave'] };
    const session = marketSession(s, now);
    s = { ...s, ...resolveGhost(s, { kind: 'open', session }, now) };
    s = { ...s, ...resolveGhost(s, { kind: 'inspect', session, index: 0 }, now) };
    s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 300, plantedAt: 1, keptSec: GARDEN_YEAR_SEC * 1000 } };
    s = core(core(s, 'ferry'), 'kiln');
    s = { ...s, ...resolveGhost(s, { kind: 'open', session: session + 1 }, now + 7200000) };
    s = revive({ ...s, ...tendCave(s, { type: 'pluck', row: 0, col: 0 }) });
    expect(s.bazaar.ghost?.deals).toEqual({});
    expect(s.caveGrid[0][0].farm?.keptSec).toBe(0);
    const plain = { ...s, towerInk: { ...s.towerInk, scrolls: undefined } };
    expect(explorationView(plain, 'ferry').witness).toMatchObject({ plant: false, market: false });
    expect(explorationView(s, 'ferry').ready).toBe('deep');
    expect(explorationView(s, 'kiln').ready).toBe('deep');
    const next = again(s);
    expect(explorationView(next, 'kiln').witness).toMatchObject({ plant: true, market: true });
    expect(explorationView(next, 'kiln').active).toBe(false);
    const back = { ...next, bestTowerWave: 25 };
    expect(explorationView(back, 'kiln').ready).toBe('deep');
    expect(take(back, choice(back, 'kiln', 'deep', 0)).herbs).toEqual(back.herbs);
  });

  it('夜市残页不冒充辨宝或旧怨，也不让其他景物跟着失声', () => {
    const s = core(begin(35), 'ferry');
    for (const ghost of ['雨夜', true, [], { deals: { 0: { inspected: true } } }, { grudges: [{ foe: '横刀客' }] }]) {
      const old = parseSave(JSON.stringify({ ...s, bazaar: { ...s.bazaar, ghost } }), 1000)!;
      expect(old).not.toBeNull();
      expect(explorationIndicator(old)).toBe('new');
      const read = explorationViews(old);
      expect(read('ferry').ready).toBeUndefined();
      expect(read('ferry').witness).toMatchObject({ market: false, snub: false });
      expect(read('pool').active).toBe(true);
      expect(read('star').unlocked).toBe(false);
      expect(read('ferry')).toEqual(explorationView(old, 'ferry'));
    }
  });

  it('赠剑与传方皆可改渡口，隔一世本人再来须重过关；信物各归其年', () => {
    const f = core(begin(35, 5), 'ferry');
    const id = '1:qingxuan';
    const student = { ...f, ...actLives(f, { type: 'admit', id }) };
    expect(explorationView(student, 'ferry').ready).toBeUndefined();
    const arms = { ...student, ...collectRelics(student, [sword]) };
    const sent = { ...arms, ...actLives(arms, { type: 'gift', id, item: sword }) };
    expect(explorationView(sent, 'ferry').witness.gift).toBe(true);
    const recipe = ownRecipe(student);
    const taught = { ...recipe, ...actLives(recipe, { type: 'recipe', id, item: 'qi_gathering_pill' }) };
    expect(explorationView(taught, 'ferry').witness.taught).toBe(true);
    const oldChoice = choice(sent, 'ferry', 'deep', 1);
    const later = again(sent);
    expect(explorationView(later, 'ferry').ready).toBeUndefined();
    const returned = { ...later, bestTowerWave: 35 };
    expect(applyExploration(returned, oldChoice)).toBeNull();
    const read = take(returned, choice(returned, 'ferry', 'deep', 0));
    expect(exportTiandao(read).exploration.map(m => [m.life, m.year])).toEqual([[1,1],[2,62]]);
    expect(explorationView(read, 'ferry').deep?.witness).toMatchObject({ past: true, gift: true });
    const other = { ...again(f), bestTowerWave: 35 };
    expect(explorationView(other, 'ferry').ready).toBe('deep');
  });

  it('废殿聆七道与通才，不拿尚未立道的元婴作有道，阵脉、飞升与旧徒各可启星', () => {
    const s = core(begin(50, 5), 'star');
    const star = (s: GameState) => explorationView(s, 'star');
    expect(star(s).ready).toBeUndefined();
    const daos: LifeDoctrine[] = ['sword', 'alchemy', 'formation', 'body', 'star', 'sect', 'merchant', 'polymath'];
    for (const lifeDoctrine of daos) {
      expect(star({ ...s, lifeDoctrine }).ready).toBe('deep');
      expect(star({ ...s, realmIndex: 4, lifeDoctrine }).ready).toBeUndefined();
    }
    expect(star({ ...s, realmIndex: 6 }).ready).toBe('deep');
    expect(star({ ...s, daoTiers: { cave_world: 1 } }).ready).toBe('deep');
    expect(star({ ...s, ascensionCount: 1 }).ready).toBe('deep');
    const successor = again({ ...s, ...actLives(s, { type: 'admit', id: '1:qingxuan' }) });
    expect(star({ ...successor, bestTowerWave: 50 }).ready).toBe('deep');
  });
});

describe('落笔、导出与读档', () => {
  it('五卷十幕按年入山河纪与传世物；只有确实收过的信物，先来的选择不被后来改写', () => {
    let s: GameState = { ...begin(50, 6), daoTiers: { gear_soul: 2, cave_world: 1, alchemy_sage: 1 },
      lifeDoctrine: 'formation', reincarnationCount: 1 };
    const originals = structuredClone(s.herbs);
    for (const id of SCROLLS) {
      s = core(s, id);
      const v = explorationView(s, id);
      expect(v.ready).toBe('deep');
      expect(v.witness.earlier[id]).toBe(0);
      expect(v.core?.witness.earlier[id]).toBeUndefined();
      s = { ...s, lives: elapseLives(s, YEAR_SEC) };
      s = take(s, choice(s, id, 'deep', 1));
      expect(explorationView(s, id).ready).toBeUndefined();
      expect(applyExploration(s, choice(s, id, 'deep', 0))).toBeNull();
    }
    expect(s.herbs).toEqual({ ...originals, green_spirit_grass: (originals.green_spirit_grass ?? 0) + 1 });
    const after = serializeSave(s, 1000);
    const draft = exportTiandao(s);
    expect(draft.exploration).toHaveLength(10);
    expect(draft.exploration.map(m => m.year)).toEqual([1,2,2,3,3,4,4,5,5,6]);
    expect(new Set(draft.exploration.map(m => m.token)).size).toBe(10);
    const book = openBook(s);
    for (const { title, text, life, year, token } of draft.exploration) {
      expect(life).toBe(2);
      expect(book.lands).toContainEqual(expect.objectContaining({ life, year, title, text }));
      expect(book.objects).toContainEqual(expect.objectContaining({ life, year, title: token }));
    }
    expect(JSON.stringify(draft.exploration)).not.toMatch(/witness|\bseal\b|herbs|earlier/);
    expect(explorationView(s, 'pool').core?.witness.earlier).toEqual({});
    expect(explorationView(s, 'star').core?.witness.earlier).toEqual({ pool: 0, tomb: 0, kiln: 0, ferry: 0 });
    expect(serializeSave(s, 1000)).toBe(after);
    const next = again(s);
    expect(exportTiandao(next).exploration).toEqual(draft.exploration);
    expect(explorationIndicator(next)).toBeUndefined();
    for (const id of SCROLLS) {
      const older = explorationView(next, id);
      expect(older.active).toBe(false);
      expect(older.deep).toEqual(explorationView(s, id).deep);
    }
  });

  it('同一个旧印，不能签给刚刚换过的一卷；抉择、题年、前后因果都验', () => {
    const s = three(begin(25), 'tomb');
    const stopped = choice(s, 'tomb', 'core', 1);
    const another = core(s, 'kiln');
    expect(applyExploration(another, stopped)).toBeNull();
    for (const bad of [
      { ...stopped, choice: 2 }, { ...stopped, act: 'after' }, { ...stopped, id: '__proto__' },
      { ...stopped, witness: null }, { ...stopped, witness: { ...explorationView(s, 'tomb').witness, earlier: { star: 0 } } },
      { type: 'see', id: 'kiln', spot: '2' }, { type: 'see', id: 'kiln', spot: 1, clue: 'plum' },
      { type: 'choose', id: 'kiln', choice: 1, witness: explorationView(s, 'kiln').witness },
    ]) expect(applyExploration(s, bad as ExplorationAction)).toBeNull();
    const one = take(s, stopped);
    const ink = one.towerInk.scrolls!;
    const corrupt = structuredClone(one);
    corrupt.towerInk.scrolls!.memories[0].choice = 0;
    expect(parseSave(serializeSave(corrupt, 1000), 1000)).toBeNull();
    expect(explorationView(corrupt, 'tomb').core).toBeUndefined();
    expect(exportTiandao(corrupt).exploration).toEqual([]);
    // Even a recomputed checksum never grants the right to act, quote or export.
    for (const damage of [
      (b: Scrolls) => { b.seen.tomb = [1,1,2] },
      (b: Scrolls) => { b.seen.tomb = [1,2] },
      (b: Scrolls) => { b.memories.push(b.memories[0]) },
      (b: Scrolls) => { b.memories[0].year = 500 },
      (b: Scrolls) => { b.memories[0].act = 'deep' },
      (b: Scrolls) => { b.memories[0].witness.life = 2 },
      (b: Scrolls) => { b.memories[0].witness.frost = true },
      (b: Scrolls) => { b.memories[0].witness.earlier = { star: 1 } },
      (b: Scrolls) => { Object.assign(b.memories[0], { text: '旁人添字' }) },
    ]) {
      const broken = structuredClone(ink);
      damage(broken);
      broken.seal = seal(broken);
      const forged = { ...one, towerInk: { ...one.towerInk, scrolls: broken } };
      expect(validExploration(forged)).toBe(false);
      expect(exportTiandao(forged).exploration).toEqual([]);
      expect(applyExploration(forged, see(s, 'kiln', 1))).toBeNull();
    }
  });

  it('屏间指示不随灵气和驻守秒数重绘；一根阵脉或一次真实发现即可唤醒', () => {
    const s = core(begin(5), 'pool');
    const key = explorationKey(s);
    const resting = { ...s, qi: s.qi + 25, towerInk: { ...s.towerInk, suppression: 5, suppressionSeconds: 59 } };
    expect(explorationKey(resting)).toBe(key);
    expect(explorationKey({ ...resting, daoTiers: { cave_world: 1 } })).not.toBe(key);
    const another = take(resting, see(resting, 'pool', 1));
    expect(explorationKey(another)).not.toBe(key);
    expect(another.towerInk.suppressionSeconds).toBe(59);
    expect(explorationIndicator(another)).toBeUndefined();
    expect(explorationIndicator({ ...another, daoTiers: { cave_world: 1 } })).toBe('again');
  });

  it.each(['stale', 'unavailable'] as const)('存盘 %s 时，旧迹和新信物都不先落在角色身上', mode => {
    const { storage } = createCombatTestEnvironment();
    try {
      const s = three(begin(15), 'tomb');
      useGameStore.setState({ ...s, saveStatus: 'ready' });
      const get = useGameStore.getState;
      const choose = choice(s, 'tomb', 'core', 0);
      if (mode === 'stale') storage.set(SAVE_KEY, '另一页原文');
      else vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('装不下'); });
      expect(get().chronicleAction(fresh => applyExploration(fresh, choose))).toBe(false);
      expect(get().saveStatus).toBe(mode);
      expect(get().towerInk).toBe(s.towerInk);
      expect(get().observeClue('stele')).toBe(false);
      expect(get().herbs).toEqual(s.herbs);
      expect(storage.get(SAVE_KEY)).toBe(mode === 'stale' ? '另一页原文' : undefined);
    } finally {
      useGameStore.setState(useGameStore.getInitialState(), true);
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      inkSynth.enabled = true;
    }
  });

  it('并守旧关、速点与刷新：一幕只落一次，先前余时原样保留', () => {
    const { storage } = createCombatTestEnvironment();
    try {
      const s = three(begin(15), 'tomb');
      const awake = { ...s, towerInk: { ...s.towerInk, suppression: 5, suppressionSeconds: 237 } };
      useGameStore.setState({ ...awake, saveStatus: 'ready' });
      const get = useGameStore.getState;
      const decide = choice(awake, 'tomb', 'core', 1);
      const invoke = () => get().chronicleAction(current => applyExploration(current, decide));
      expect(invoke()).toBe(true);
      const raw = storage.get(SAVE_KEY)!;
      expect(invoke()).toBe(false);
      expect(storage.get(SAVE_KEY)).toBe(raw);
      const restored = parseSave(raw)!;
      expect(restored.towerInk).toMatchObject({ suppression: 5, suppressionSeconds: 237 });
      expect(exportTiandao(restored).exploration).toMatchObject([{ id: 'tomb', act: 'core', choice: 1 }]);
      useGameStore.setState(restored);
      expect(invoke()).toBe(false);
      expect(get().setSuppression(15)).toBe(true);
      expect(get().towerInk.suppressionCarry[5]).toBe(237);
      expect(exportTiandao(get()).exploration).toEqual(exportTiandao(restored).exploration);
    } finally {
      useGameStore.setState(useGameStore.getInitialState(), true);
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      inkSynth.enabled = true;
    }
  });
});
