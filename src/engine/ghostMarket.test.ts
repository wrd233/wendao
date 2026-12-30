import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import type { GameState } from '../types/game';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { rerollBazaar } from './bazaarEngine';
import { ghostView, marketSession, marketEndsAt, PRESSURE_DEMON, resolveGhost, type GhostAction } from './ghostMarketEngine';

const now = 1790000000000;
const hour = 3_600_000;
const session = 248611;

function visitor(realmIndex = 8): GameState {
  return { ...createInitialState(now), realmIndex, unlockedSystems: REALMS[realmIndex].unlocksSystems,
    towerPeakWave: realmIndex === 8 ? 60 : 15, spiritStones: 5_000_000, spirit: 0 };
}

function apply(state: GameState, action: GhostAction, at = now) {
  const patch = resolveGhost(state, action, at);
  if (!patch) throw Error('意外未成交：' + JSON.stringify(action));
  return { ...state, ...patch };
}

function inspect(index: number, state = visitor(), at = now) {
  const id = marketSession(state, at);
  const opened = apply(state, { kind: 'open', session: id }, at);
  return apply(opened, { kind: 'inspect', session: id, index }, at);
}

function reload(state: GameState, at = now) {
  const result = parseSave(serializeSave(state, at), at);
  if (!result) throw Error('旧卷未能重读');
  return result;
}

describe('夜渡 · 不改旧约', () => {
  it('子时换灯；同场角色的精进、常市换货、改时回拨和刷新均不能重掷', () => {
    const initial = visitor();
    const copy = structuredClone(initial);
    const opened = inspect(0, initial);
    const view = ghostView(opened, now);
    expect(initial).toEqual(copy);
    expect(view).toMatchObject({ session, opened: true, seed: 2858383332 });
    expect(view.lots.map(l => l.form)).toEqual(['ding', 'star', 'seed', 'slip']);
    expect(view.lots[1].clues).toEqual([]);
    expect(ghostView(reload(opened), now + 1)).toEqual(view);
    const rerolled = { ...opened, ...rerollBazaar(opened, 'stones', () => .5, now) };
    expect(ghostView(rerolled, now)).toEqual(view);
    expect(ghostView({ ...opened, realmIndex: 9 }, now - 6 * hour)).toEqual(view);
    const next = marketEndsAt(session);
    expect(marketSession(opened, next - 1)).toBe(session);
    expect(ghostView(opened, next)).toMatchObject({ session: session + 1, opened: false, seed: 1217851797 });
    expect(resolveGhost(opened, { kind: 'buy', session, index: 0 }, next)).toBeNull();
    expect(resolveGhost(opened, { kind: 'open', session }, now)).toBeNull();
    expect(marketSession({ ...initial, bazaar: { ...initial.bazaar, gathering: {
      session: session + 1, favor: {}, invitations: {}, exchanged: {}, embers: 0,
    } } }, now - hour)).toBe(session + 1);
  });

  it('鉴照不耗神识；境界与塔中见闻、剑丹阵的实证、历世仙录分别能读准真身', () => {
    const novice = inspect(0, visitor(3));
    const clues = (state: GameState) => ghostView(state, now).lots[0].clues;
    expect(novice.spirit).toBe(0);
    expect(clues(novice).map(c => c.tone)).toEqual(['grey', 'grey', 'grey']);
    expect(resolveGhost(novice, { kind: 'inspect', session, index: 0 }, now)).toBeNull();
    expect(resolveGhost(novice, { kind: 'haggle', session, index: 0, round: 0 }, now)).toBeNull();
    expect(clues({ ...novice, realmIndex: 4 })[1].source).toBe('金丹灵识');
    expect(clues({ ...novice, towerPeakWave: 25 })[1].source).toBe('镇妖见闻');
    expect(clues({ ...novice, alchemyBrewCount: 10 })[2]).toMatchObject({ source: '丹道', tone: 'red' });
    expect(clues({ ...novice, discoveredCodex: ['codex_curio_red_elixir'] })[2].source).toBe('历世仙录');
    const star = inspect(1, { ...visitor(3), daoEvidence: { formations: ['cycle'] } });
    expect(ghostView(star, now).lots[1].clues[2]).toMatchObject({ source: '阵道', tone: 'red' });
    const later = now + 2 * hour;
    const sword = inspect(0, { ...visitor(3), swordVaultLevel: 3 }, later);
    expect(ghostView(sword, later).lots[0].clues[2]).toMatchObject({ source: '剑道', tone: 'jade' });
  });

  it('知进退：第一口价落档，重按无效；再逼一步会收摊，也能换来末价', () => {
    const ask = (state: GameState, index: number, round: number) =>
      apply(state, { kind: 'haggle', session, index, round });
    const initial = inspect(0);
    const first = reload(ask(initial, 0, 0));
    expect(ghostView(first, now).lots[0]).toMatchObject({ price: 1762, round: 1, canHaggle: true });
    expect(ghostView(first, now).lots[0].dialogue).toContain('卷起摊布');
    expect(resolveGhost(first, { kind: 'haggle', session, index: 0, round: 0 }, now)).toBeNull();
    const refused = reload(ask(first, 0, 1));
    expect(ghostView(refused, now).lots[0].closed).toBe(true);
    expect(resolveGhost(refused, { kind: 'buy', session, index: 0 }, now)).toBeNull();
    expect(refused.spiritStones).toBe(initial.spiritStones);
    const yielding = ask(inspect(1), 1, 0);
    expect(ghostView(yielding, now).lots[1].dialogue).toContain('添了杯茶');
    const last = ask(reload(yielding), 1, 1);
    expect(ghostView(last, now).lots[1]).toMatchObject({ round: 2, closed: false, canHaggle: false });
    expect(resolveGhost(last, { kind: 'haggle', session, index: 1, round: 2 }, now)).toBeNull();
  });

  it('同场四等齐全，买断按末价一次交割；补偿与实得均进可用旧物栏', () => {
    let state = visitor();
    const before = structuredClone(state);
    state = apply(state, { kind: 'open', session });
    for (let index = 0; index < 4; index++) {
      state = apply(state, { kind: 'inspect', session, index });
      const action: GhostAction = index === 3 ? { kind: 'bid', session, index, bid: 218484 } : { kind: 'buy', session, index };
      if (index === 2) state = apply(state, { kind: 'haggle', session, index, round: 0 });
      state = reload(apply(state, action));
      expect(resolveGhost(state, action, now)).toBeNull();
    }
    const receipts = ghostView(state, now).lots.map(l => l.receipt!);
    expect(receipts.map(r => r.quality)).toEqual(['flawed', 'fake', 'legend', 'true']);
    expect(receipts[1].reward).toContain('赔礼');
    expect(receipts[2]).toMatchObject({ name: '幽池莲胎', paid: 2005 });
    expect(state.bazaar.seeds).toEqual({ crimson_ginseng: 3, nether_lotus: 1 });
    expect(state.ownedCurios).toContain('merchant_weights');
    expect(state.discoveredCodex).toContain('codex_curio_merchant_weights');
    expect(state.marketTurnover).toBe(receipts.reduce((sum, r) => sum + r.paid, 0));
    expect(state.spiritStones).toBe(before.spiritStones - state.marketTurnover);
    expect(state.bazaar.slots).toEqual(before.bazaar.slots);
    expect(state.heartDemon).toBe(0);
  });

  it('不落槌不亮底：暗价不足只封席；禁同场补拍、压轴直购与自填低价', () => {
    const state = inspect(3);
    const lot = ghostView(state, now).lots[3];
    expect(lot.rivals.map(r => r.bid)).toEqual([0, 0, 0]);
    expect(lot.bids).toEqual([173400, 197676, 218484]);
    const action = { kind: 'bid', session, index: 3, bid: 173400 } as const;
    expect(resolveGhost(state, { ...action, kind: 'buy' }, now)).toBeNull();
    expect(resolveGhost(state, { ...action, bid: 1 }, now)).toBeNull();
    expect(resolveGhost({ ...state, spiritStones: 173399 }, action, now)).toBeNull();
    const lost = reload(apply(state, action));
    const result = ghostView(lost, now).lots[3];
    expect(result.rivals.map(r => r.bid)).toEqual([210435, 199673, 194122]);
    expect(result.closed).toBe(true);
    expect(result.receipt).toBeUndefined();
    expect(lost.spiritStones).toBe(state.spiritStones);
    expect(resolveGhost(lost, { ...action, bid: 218484 }, now)).toBeNull();
    expect(resolveGhost(lost, { ...action, kind: 'pressure' }, now)).toBeNull();
  });

  it('威压必须有凭，按底价半数入账；心魔和结怨随同一份存档走，下一场仍在', () => {
    const action = { kind: 'pressure', session, index: 3 } as const;
    const weak = inspect(3, visitor(3));
    expect(resolveGhost(weak, action, now)).toBeNull();
    expect(ghostView({ ...weak, towerPeakWave: 60, spirit: 2500 }, now).canPressure).toBe(true);
    const state = inspect(3);
    const after = reload(apply(state, action));
    expect(after.spiritStones).toBe(state.spiritStones - 86700);
    expect(after.heartDemon).toBe(state.heartDemon + PRESSURE_DEMON);
    const { grudges, lots } = ghostView(after, now);
    expect(grudges).toEqual([{ session, foe: lots[3].rivals[0].name, item: '江平码', text: lots[3].receipt!.dialogue }]);
    expect(resolveGhost(after, action, now)).toBeNull();
    const next = apply(after, { kind: 'open', session: session + 1 }, now + 2 * hour);
    expect(next.bazaar.ghost).toMatchObject({ deals: {}, grudges });
    expect(resolveGhost(next, action, now)).toBeNull();
    const reunion = ghostView(next, now + 4 * hour).lots[3].rivals.find(r => r.name === grudges[0].foe);
    expect(reunion?.quote).toBe('桥窄。你我果然又碰上了。');
    const alreadyOwned: GameState = { ...state, ownedCurios: ['merchant_weights'] };
    expect(ghostView(alreadyOwned, now).lots[3].clues[2].text).toContain('换洗练石 ×4');
    const duplicate = apply(alreadyOwned, action);
    expect(duplicate.ownedCurios).toEqual(['merchant_weights']);
    expect(duplicate.reforgeStones).toBe(state.reforgeStones + 4);
  });

  it('蒙尘残页依原制三合一；奇观与高阶星核照原法入图录', () => {
    const starNight = now + 16 * hour;
    const initial = visitor();
    initial.bazaar.scrolls.tech_wind_edge = 2;
    const open = inspect(0, initial, starNight);
    const book = apply(open, { kind: 'buy', session: session + 8, index: 0 }, starNight);
    expect(book.bazaar.scrolls.tech_wind_edge).toBe(0);
    expect(book.unlockedTechniques).toContain('tech_wind_edge');
    const checked = apply(book, { kind: 'inspect', session: session + 8, index: 3 }, starNight);
    const core = apply(checked, { kind: 'pressure', session: session + 8, index: 3 }, starNight);
    expect(core.ownedStarCores).toContain('constellation_core');
    expect(core.discoveredCodex).toContain('codex_core_constellation_core');
    const later = now + 2 * hour;
    const wonder = apply(inspect(3, visitor(), later), { kind: 'pressure', session: session + 1, index: 3 }, later);
    expect(wonder.bazaar.blueprints.taiji_pool).toBe(1);
  });

  it('六十四场逐席落槌，六种器形、四种眼力结果和十二件压轴均有独立来历', () => {
    const titles = new Set<string>();
    const poems = new Set<string>();
    const initial = visitor();
    for (let day = 0; day < 64; day++) {
      const at = now + day * hour * 2;
      const current = session + day;
      let state = apply(initial, { kind: 'open', session: current }, at);
      const view = ghostView(state, at);
      expect(new Set(view.lots.map(lot => lot.form)).size).toBe(4);
      const grades = [];
      for (const { index, auction, bids } of view.lots) {
        state = apply(state, { kind: 'inspect', session: current, index }, at);
        const before = state.spiritStones;
        state = apply(state, { kind: auction ? 'bid' : 'buy', session: current, index, bid: bids[2] }, at);
        const receipt = state.bazaar.ghost!.deals[index].receipt!;
        expect(receipt.reward).toContain('×');
        expect(receipt.paid).toBe(before - state.spiritStones);
        titles.add(receipt.name);
        poems.add(receipt.poem);
        grades.push(receipt.quality);
      }
      expect(grades.sort()).toEqual(['fake', 'flawed', 'legend', 'true']);
    }
    expect(titles.size).toBe(36);
    expect(poems.size).toBe(36);
  });

  it('候场与禁市、越界席位、越权买断、余款不足均不得动用背包', () => {
    const initial = visitor();
    const open = { kind: 'open', session } as const;
    const buy = { kind: 'buy', session, index: 0 } as const;
    expect(resolveGhost(createInitialState(now), open, now)).toBeNull();
    expect(resolveGhost(initial, buy, now)).toBeNull();
    expect(resolveGhost(apply(initial, open), buy, now)).toBeNull();
    const checked = inspect(0);
    expect(resolveGhost(checked, { ...buy, index: 4 }, now)).toBeNull();
    expect(resolveGhost(checked, { ...buy, kind: 'pressure' }, now)).toBeNull();
    expect(resolveGhost({ ...checked, spiritStones: 0 }, buy, now)).toBeNull();
    expect(resolveGhost(checked, buy, Number.NaN)).toBeNull();
  });
});
