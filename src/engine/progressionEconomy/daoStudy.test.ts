import { expect, it } from 'vitest';
import { DAO_IDS, DAO_MIN_REALMS } from '../../data/daoLadder';
import { DAO_MASTERY_EXP_THRESHOLDS } from '../../data/playerLoopContract';
import type { GameState, SingularityId as Dao } from '../../types/game';
import { useWorldStore } from '../../store/worldStore';
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine';
import { resetMortalLife } from '../prestigeEngine';
import { createStarterCaveGrid, recordCaveProof } from '../caveGrid';
import { advanceIdleProduction } from '../offlineEngine';
import { recordAlchemyProof } from '../alchemyEngine';
import { createStarGuardiansState, grantGuardianCopy, guardianBattleStudy } from '../starGuardians/engine';
import { advanceDaoDay, backgroundDaoPatch, daoMasteryDetail, DAO_PRACTICE_XP_EVENTS as weights,
  grantDaoPracticeExpPatch, grantFirstProof } from '../daoMasteryEngine';
import { FIRST_PROOFS, STUDY_DAY } from './daoStudy';

const base = (): GameState => ({ ...createGrandInitialState(100), realmIndex: 10 });
function event<D extends Dao>(s: GameState, id: D, name: keyof typeof weights[D] & string, n = 1) {
  if (n) Object.assign(s, grantDaoPracticeExpPatch(s, id, Number(weights[id][name]) * n, name));
}
const close = (s: GameState) => Object.assign(s, advanceDaoDay(s, STUDY_DAY));

it('日内保留公平份额，实练日封顶，跨世与重载不重置任何通道', () => {
  const s = base();
  event(s, 'gear_soul', 'stage', 100);
  const saved = parseSave(serializeSave(s))!;
  expect(saved.daoMastery).toEqual(s.daoMastery);
  expect(saved.daoMastery?.study).toMatchObject({ opening: 1440, practiceSeconds: 2100 });
  const next = resetMortalLife(saved, createGrandInitialState(1, saved), null, 0);
  event(next, 'talent_sovereign', 'call', 300);
  event(next, 'market_tycoon', 'buy');
  const reverse = base();
  event(reverse, 'market_tycoon', 'buy');
  event(reverse, 'talent_sovereign', 'call', 300);
  event(reverse, 'gear_soul', 'stage', 100);
  expect(next.daoMastery).toEqual(reverse.daoMastery);
  expect(close(next).daoMastery).toEqual(close(reverse).daoMastery);
  expect(next.daoMastery?.exp).toEqual({ gear_soul: 1314, talent_sovereign: 1314, market_tycoon: 72 });
  expect(next.daoMastery?.study?.opening).toBe(480);
  expect(advanceDaoDay(next, STUDY_DAY * 10).daoMastery.study?.opening).toBe(3360);
  expect(advanceDaoDay(next, 0).daoMastery.study?.opening).toBe(480);
  const book = saved.daoMastery!.study!;
  for (const bad of [{ opening: 3361 }, { practiceSeconds: -1 }, { paid: {} }, { first: { gear_soul: ['1','1'] } }])
    expect(parseSave(serializeSave({ ...s, daoMastery: { ...s.daoMastery!, study: { ...book, ...bad } } }))).toBeNull();
});
it('七类首证一生一次，不占主动学额，不受神器倍增', () => {
  const s = base();
  s.reincarnationArtifacts = { owned: { primordial_dao_stele: 5 }, pendingChoices: [] };
  for (const id of DAO_IDS) {
    const [max] = FIRST_PROOFS[id];
    Object.assign(s, grantFirstProof(s, id, Array.from({ length: max + 1 }, (_, i) => String(i))));
  }
  expect(s.daoMastery?.exp).toEqual({ gear_soul: 1000, talent_sovereign: 600, cave_world: 6200,
    alchemy_sage: 1500, meridian_innate: 1920, market_tycoon: 540, sect_court: 4480 });
  expect(s.daoMastery?.study).toMatchObject({ demand: {}, opening: 1440, practiceSeconds: 0 });
  const carry = resetMortalLife(parseSave(serializeSave(s))!, createGrandInitialState(101, s), null, 0);
  for (const id of DAO_IDS) expect(grantFirstProof(carry, id, ['1']).daoMastery).toEqual(s.daoMastery);
});
it('相生与游历独立递减，三席出货三份，只走一只钟', () => {
  const s = base();
  s.caveGrid = createStarterCaveGrid(5, 0);
  s.clones.slots.forEach(slot => slot.job = 'travel');
  const triple = advanceIdleProduction(s, 3600);
  s.clones.slots.slice(1).forEach(slot => slot.job = 'idle');
  const single = advanceIdleProduction(s, 3600);
  expect(triple.clones!.trips).toBe(3 * single.clones!.trips);
  expect(triple.daoMastery).toEqual(single.daoMastery);
  expect(single.daoMastery?.exp).toMatchObject({ cave_world: 15, sect_court: 15 });
  const early = { ...s, ...backgroundDaoPatch(s, 360, 3) };
  expect(backgroundDaoPatch(parseSave(serializeSave(early))!, 360, 0).daoMastery.exp.sect_court).toBe(3);
  expect(backgroundDaoPatch(s, 720, 0).daoMastery.exp.sect_court).toBeUndefined();
  const many = base();
  for (let day = 1; day <= 180; day++) {
    Object.assign(many, backgroundDaoPatch(many, STUDY_DAY));
    Object.assign(many, backgroundDaoPatch(many, STUDY_DAY, 360));
    if ([1,30,180].includes(day)) {
      const xp = day === 1 ? 360 : day === 30 ? 4720 : 15520;
      expect(many.daoMastery?.exp).toEqual({ cave_world: xp, sect_court: xp });
    }
  }
});
it('锁货、拆摆、空炉、废丹、重复节点、空队不增加练习', () => {
  const s = base(), before = useWorldStore.getState();
  s.unlockedSystems = ['market', 'cave', 'alchemy'];
  try {
    useWorldStore.setState(s);
    const world = useWorldStore.getState;
    expect(world().toggleLockBazaarSlot(0)).toBe(true);
    world().suppressFurnaceWithSpirit();
    expect(world().daoMastery).toBeUndefined();
  } finally { useWorldStore.setState(before) }
  const grid = createStarterCaveGrid(5, 0);
  for (const i of [0,4]) for (const j of [0,4]) grid[i][j].buildingId = i === 0 ? 'spirit_spring' : j ? 'herb_plot' : 'sword_pool';
  const proof = recordCaveProof(s, grid);
  expect(proof.daoMastery?.exp.cave_world).toBe(180);
  const fresh = resetMortalLife({ ...s, ...proof }, createGrandInitialState(101, s), null, 0);
  expect(recordCaveProof(fresh, grid).daoMastery).toEqual(proof.daoMastery);
  expect(recordAlchemyProof(s, [{ pillId: 'waste_pill', manualGold: true }]).daoMastery).toBeUndefined();
  Object.assign(s, grantDaoPracticeExpPatch(s, 'meridian_innate', 190, 'node', 'qi_1'));
  expect(grantDaoPracticeExpPatch(s, 'meridian_innate', 190, 'node', 'qi_1').daoMastery).toEqual(s.daoMastery);
  expect(guardianBattleStudy(s,'lead')).toEqual({});
  const sg = grantGuardianCopy(grantGuardianCopy(createStarGuardiansState(), 'bo_qing').sg, 'bai_ningbing').sg;
  s.starGuardians = { ...sg, activeSquad: ['bo_qing', 'bai_ningbing'] };
  Object.assign(s, guardianBattleStudy(s, 'lead'));
  expect(s.daoMastery?.exp.talent_sovereign).toBe(206);
  Object.assign(s, guardianBattleStudy(s, 'lead'));
  expect(s.daoMastery?.exp.talent_sovereign).toBe(262);
});

// 受控日历，不假定能从在线分钟直接生出 XP。每天只提交列明的已完成事件。
// 实证列以已满足条件且考验获胜为前提，并受最低境界与各道累计实证分钟限制。
const realmStarts = [1,2,3,5,8,12,17,22,32,45,60,90];
const exams: Record<Dao, [number, number, number[]]> = {
  gear_soul: [0,.24,[5,18,35,70,130,220,360]], talent_sovereign: [1,.12,[3,18,40,80,160,260,400]],
  cave_world: [2,.08,[4,18,42,76,140,210,310]], alchemy_sage: [4,.18,[3,15,38,68,90,140,200]],
  meridian_innate: [0,.12,[3,14,30,95,115,155,230]], market_tycoon: [3,.16,[12,36,80,165,245,370,520]],
  sect_court: [5,.10,[8,35,70,125,210,330,470]],
};
function profile(minutes: 5 | 15 | 45, focus?: Dao) {
  const s = base();
  const rows = new Map(DAO_IDS.map(id => [id, { raw: [] as number[], capped: [] as number[],
    exam: [] as number[], effective: [] as number[] }]));
  const [wins,raids,calls,brews,tempers,buys,replies] = {
    5: [1,0,1,1,1,1,1], 15: [2,1,2,3,3,2,2], 45: [6,2,4,8,4,4,3],
  }[minutes];
  for (let day = 1; day <= 1000; day++) {
    const r = s.realmIndex = realmStarts.filter(start => day >= start).length - 1;
    const primary = (id: Dao) => !focus || id === focus;
    if (r >= 2) Object.assign(s, backgroundDaoPatch(s, STUDY_DAY));
    if (r >= 5) Object.assign(s, backgroundDaoPatch(s, STUDY_DAY, 120));
    if (primary('gear_soul') || focus === 'talent_sovereign') {
      const levels = focus ? 5 : wins;
      event(s, 'gear_soul', 'stage', levels);
      if (r >= 1) event(s, 'talent_sovereign', 'lead', levels);
      if (r >= 2) {
        event(s, 'gear_soul', 'raid', raids);
        event(s, 'talent_sovereign', 'raid', raids);
      }
    }
    if (r >= 1 && primary('talent_sovereign')) event(s, 'talent_sovereign', 'call', calls);
    if (r >= 4 && primary('alchemy_sage')) {
      event(s, 'alchemy_sage', 'brew', focus ? 6 : brews);
      event(s, 'alchemy_sage', 'suppress', Math.floor((focus ? 6 : brews) / 4));
    }
    if (r >= 2 && primary('meridian_innate')) event(s, 'meridian_innate', 'temper', focus ? 4 : tempers);
    if (r >= 3 && primary('market_tycoon')) event(s, 'market_tycoon', 'buy', focus ? 4 : buys);
    if (r >= 5 && primary('sect_court')) event(s, 'sect_court', 'dispatch', focus ? 3 : replies);
    if (primary('cave_world') && r >= 2) {
      const chapters = Math.min(5, Math.floor((day - 2) * minutes * (focus ? .48 * .7 : .65 * .08) / 12.5));
      Object.assign(s, grantFirstProof(s, 'cave_world', Array.from({ length: chapters * 2 }, (_, i) => String(i))));
    }
    close(s);
    for (const [id, row] of rows) {
      if (focus && id !== focus) continue;
      const [realm,share,cost] = exams[id];
      const proof = (day - realmStarts[realm] + 1) * minutes * (focus ? .32 * .7 : .15 * share);
      const n = row.exam.length;
      if (n < 7 && proof >= cost[n] && r >= DAO_MIN_REALMS[id][n]) {
        row.exam.push(day);
        s.daoTiers[id] = n + 1;
      }
      const detail = daoMasteryDetail(s, id);
      while (row.raw.length < detail.rawNaturalTier) row.raw.push(day);
      while (row.capped.length < detail.cappedNaturalTier) row.capped.push(day);
      while (row.effective.length < detail.effectiveTier) row.effective.push(day);
    }
    if (focus && rows.get(focus)!.effective.length === 7) break;
  }
  return rows;
}
it('四画像实练预算 · 低频、常规、活跃各阶单调，七个互斥专精分别计时', () => {
  expect(DAO_MASTERY_EXP_THRESHOLDS).toEqual([0,120,400,1200,3000,7500,18000,40000]);
  const slow = profile(5), normal = profile(15), fast = profile(45);
  const results = [];
  for (const id of DAO_IDS) {
    const t3 = normal.get(id)!.effective[2], t7 = profile(15,id).get(id)!.effective[6];
    results.push({ id, t3, t7 });
    for (const key of ['raw','capped','exam','effective'] as const) for (let tier = 0; tier < 7; tier++) {
      const d = [slow,normal,fast].map(p => p.get(id)![key][tier] ?? Infinity);
      expect(d[2], [id,key,tier,d].join('/')).toBeLessThanOrEqual(d[1]);
      expect(d[1], [id,key,tier,d].join('/')).toBeLessThanOrEqual(d[0]);
    }
    expect(t3).toBeLessThanOrEqual(24);
    expect(t7).toBeGreaterThanOrEqual(67);
    expect(t7).toBeLessThanOrEqual(151);
  }
  console.info(results);
});
