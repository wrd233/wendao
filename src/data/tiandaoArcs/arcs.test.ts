import { describe, expect, it } from 'vitest';
import { BUILTIN_ARCS } from './index';
import { HERB_MAP } from '../herbs';
import { PILL_MAP } from '../pills';
import { REALMS } from '../realms';
import { createInitialState, parseSave, serializeSave } from '../../engine/saveEngine';
import { canInscribe, finishKiln, startAlchemyBatch, suppressedAlchemyResult } from '../../engine/alchemyEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { advanceGarden, GARDEN_YEAR_SEC } from '../../engine/farmEngine';
import { resolveGathering } from '../../engine/gatheringEngine';
import { marketSession, resolveGhost } from '../../engine/ghostMarketEngine';
import { recordMasterVictory } from '../../engine/arenaRules';
import { resetMortalLife } from '../../engine/prestigeEngine';
import { elapseLives, YEAR_SEC } from '../../engine/chronicle/livesClock';
import { useGameStore as store } from '../../store/useGameStore';
import type { GameState } from '../../types/game';
import {
  answerTiandao, installOriginal, installTiandao, parseTiandao, pendingTiandao,
  tiandaoEntries, tiandaoFriends, tiandaoShelf, type TiandaoScene,
} from '../../engine/chronicle/tiandaoProtocol';

const now = 1_790_000_000_000;
const fresh = () => createInitialState(now, () => .5);

function reload(s: GameState) {
  const result = parseSave(serializeSave(s, now), now);
  expect(result).not.toBeNull();
  return result!;
}

function open(s: GameState, raw: string) {
  const receipt = installOriginal(s, raw);
  expect(receipt.ok, receipt.message).toBe(true);
  return reload({ ...s, ...receipt.patch });
}

function choose(s: GameState, id: string) {
  const before = pendingTiandao(s)!;
  const receipt = answerTiandao(s, before.token, id);
  expect(receipt.ok, before.title + '/' + id + '：' + receipt.message).toBe(true);
  const next = reload({ ...s, ...receipt.patch });
  expect(answerTiandao(next, before.token, id).patch).toBeNull();
  return next;
}

// A synthetic save, but real appraisal, auction, trade, brewing and garden rules.
// Nothing here invents a ghost receipt, writes a story path, or imports a player save.
function visitor(): GameState {
  const s: GameState = {
    ...fresh(), realmIndex: 8, unlockedSystems: REALMS[8].unlocksSystems,
    lifeDoctrine: 'alchemy', spiritStones: 5_000_000,
    herbs: { green_spirit_grass: 20, crimson_ginseng: 3 },
  };
  const session = marketSession(s, now);
  const gate = { ...s, ...resolveGhost(s, { kind: 'open', session }, now) };
  return { ...gate, ...resolveGhost(gate, { kind: 'inspect', index: 3, session }, now) };
}

function withGarden(s: GameState, seconds: number) {
  const state = structuredClone(s);
  const farm = { herbId: 'green_spirit_grass', progressSec: 0, keptSec: 0, plantedAt: now - seconds * 1000 };
  state.caveGrid[1][2] = {
    row: 1, col: 2, buildingId: 'herb_plot',
    farm: advanceGarden(farm, HERB_MAP.green_spirit_grass, seconds, 1, true).farm,
  };
  return state;
}

function veteran() {
  let s = visitor();
  const session = marketSession(s, now);
  s = { ...s, ...resolveGhost(s, { kind: 'pressure', session, index: 3 }, now) };
  expect(s.bazaar.ghost?.grudges[0].item).toBe('江平码');
  s = { ...s, ...resolveGathering(s, { session, merchantId: 'herbalist', offerId: 'warmth' }, now) };
  expect(s.bazaar.gathering?.favor.herbalist).toBe(2);

  const base = 'qi_gathering_pill';
  const signature = { name: '北岸松灯', note: 'warm' } as const;
  s.alchemy = { ...s.alchemy, fireMode: 'fierce', selectedRecipeId: base };
  for (const signed of [false, true]) {
    expect(canInscribe(s.alchemy, signature)).toBe(signed);
    const brew = startAlchemyBatch(PILL_MAP[base], 'fierce', s.herbs, 0, evaluateGameCave(s))!;
    const batch = signed ? { ...brew.batch, signature } : brew.batch;
    const result = suppressedAlchemyResult(batch, 0, 0, () => .8);
    s = { ...s, herbs: brew.herbs, alchemy: finishKiln(s.alchemy, batch, result) };
  }
  return withGarden(s, GARDEN_YEAR_SEC * 1000);
}

function tower(s: GameState, manual: boolean) {
  // The store owns boss evidence. Simulate arriving at the fifth floor, not an
  // extra unlock in the story interpreter. Reset the isolated test store at once.
  const before = store.getState();
  try {
    store.setState({ ...s, bestTowerWave: 4, realmIndex: 4, unlockedSystems: REALMS[4].unlocksSystems });
    store.getState().recordTowerBossDefeat(5, manual);
    return reload(store.getState());
  } finally {
    store.setState(before, true);
  }
}

function nextLife(s: GameState) {
  expect(pendingTiandao({ ...s, lives: elapseLives(s, 100 * YEAR_SEC) })).toBeNull();
  const again = reload(resetMortalLife(s, fresh(), null, 0));
  expect(pendingTiandao(again)).toBeNull();
  return reload({ ...again, activeDestinyId: again.pendingDestinyChoices[0], pendingDestinyChoices: [] });
}

// Traverse by answering letters, not just by following the JSON's "next".
// Each sibling starts from the same immutable prefix and every decision reloads.
function walk(s: GameState, scenes: TiandaoScene[], at = scenes[0]): number {
  const letter = pendingTiandao(s);
  expect(letter).toMatchObject({ title: at.title, mood: at.mood });
  expect(letter!.choices.filter(c => !c.blocked).map(c => c.id)).toEqual(at.choices.map(c => c.id));
  let leaves = 0;
  for (const c of at.choices) {
    let step = choose(s, c.id);
    if (!c.next) {
      expect(pendingTiandao(step)).toBeNull();
      const [shelf] = tiandaoShelf(step);
      expect(shelf).toMatchObject({ builtin: true, status: 'finished' });
      expect(tiandaoEntries(step)).toHaveLength(shelf.history.length);
      expect(shelf.history.at(-1)?.label).toBe(c.label);
      leaves++;
      continue;
    }
    const next = scenes.find(n => n.id === c.next)!;
    if (next.when?.afterLives) step = nextLife(step);
    const challenge = c.effects.find(e => e.kind === 'challenge');
    if (challenge) {
      expect(pendingTiandao(step)).toBeNull();
      expect(tiandaoShelf(step)[0].status).toBe('waiting');
      if (challenge.target === 'arena') {
        step = reload({ ...step, ...recordMasterVictory(step, 'lu_qingsong', () => .5) });
      } else {
        expect(pendingTiandao(tower(step, false))).toBeNull();
        step = tower(step, true);
      }
    }
    leaves += walk(step, scenes, next);
  }
  return leaves;
}

describe('天机阁 · 三卷封面与原稿', () => {
  it('每卷独取，初入山门也能翻开，封面不多许一幕', async () => {
    expect(BUILTIN_ARCS.map(({ id, title, count }) => [id, title, count])).toEqual([
      ['night-ferry', '夜渡旧债', 6],
      ['pine-furnace', '松炉假方', 5],
      ['second-lamp', '隔世一灯', 6],
    ]);
    for (const cover of BUILTIN_ARCS) {
      const pack = parseTiandao(await cover.load());
      expect(pack).toMatchObject({ id: cover.id, title: cover.title, version: 2 });
      expect(pack.scenes).toHaveLength(cover.count);
      expect(pack.scenes[0].mood).toEqual(cover.cover);
      expect(pack.scenes[0].when).toBeUndefined();
      expect(installTiandao(fresh(), await cover.load()).patch).toBeNull();
      const entered = open(fresh(), await cover.load());
      expect(pendingTiandao(entered)?.mood).toBe(cover.cover);
      expect(installOriginal(entered, await cover.load()).patch).toBeNull();
    }
  });

  it.each([24, 42, 36].map((paths, i) => ({ cover: BUILTIN_ARCS[i], paths })))(
    '$cover.title · 实答并刷新 $paths 条完整来路，未过关不能先读',
    async ({ cover, paths }) => {
      const raw = await cover.load();
      const opened = open(veteran(), raw);
      expect(walk(opened, parseTiandao(raw).scenes)).toBe(paths);
      expect(opened.tiandao!.volumes[0].path).toEqual([]);
    },
  );

  it('辨过不等于结怨；没去过鬼市也能把这一程撑完', async () => {
    const raw = await BUILTIN_ARCS[0].load();
    const initial = open(fresh(), raw);
    const seen = open(visitor(), raw);
    for (const s of [initial, seen]) {
      const letter = pendingTiandao(s)!;
      expect(answerTiandao(s, letter.token, 'recognise').patch).toBeNull();
      expect(letter.choices.find(c => c.id === 'recognise')?.blocked).toContain('结下梁子');
    }
    expect(pendingTiandao(choose(seen, 'inspect'))?.title).toBe('票背');
    const tea = ['ask', 'row', 'tea'].reduce(choose, initial);
    expect(tiandaoFriends(tea)).toMatchObject([{ name: '柳听潮', relation: '茶友' }]);
    expect(tiandaoEntries(tea).at(-1)?.text).toContain('柳听潮头一回坐自己的船');
    expect(tea.bazaar).toEqual(initial.bazaar);
  });

  it('亲手题过方也不能代替陆青禾的青眼；单丹可止炉，不伪造给药', async () => {
    const raw = await BUILTIN_ARCS[1].load();
    const s = veteran();
    const start = open({ ...s, bazaar: fresh().bazaar }, raw);
    const noFavor = pendingTiandao(start)!;
    expect(answerTiandao(start, noFavor.token, 'rim').patch).toBeNull();
    const end = ['paper', 'signed', 'open', 'stop'].reduce(choose, start);
    expect(tiandaoEntries(end).at(-1)?.text).toContain('次日松下没有炉烟');
    expect(end.pills).toEqual(start.pills);
    expect(end.herbs).toEqual(start.herbs);
    expect(end.alchemy.signatures).toEqual(start.alchemy.signatures);
  });

  it('差一秒没有月魄；无珍株可先约再来，旧世和旧战绩不能冒作今生之胜', async () => {
    const raw = await BUILTIN_ARCS[2].load();
    const letter = choose(open(fresh(), raw), 'light');
    const waiting = choose(letter, 'promise');
    expect(pendingTiandao(waiting)).toBeNull();
    expect(tiandaoShelf(waiting)[0].reason).toContain('留养');
    const young = withGarden(letter, GARDEN_YEAR_SEC * 1000 - 1);
    expect(answerTiandao(young, pendingTiandao(young)!.token, 'moon').patch).toBeNull();
    const mature = withGarden(letter, GARDEN_YEAR_SEC * 1000);
    const knot = choose(mature, 'moon');
    expect(knot.caveGrid).toEqual(mature.caveGrid);
    const prior = tower(knot, true);
    const after = nextLife(choose(prior, 'word'));
    const ready = choose(after, 'climb');
    expect(pendingTiandao(ready)).toBeNull();
    expect(pendingTiandao(tower(ready, false))).toBeNull();
    expect(pendingTiandao(tower(ready, true))?.title).toBe('鳞下');
  });
});
