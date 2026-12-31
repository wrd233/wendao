import { expect, it } from 'vitest';
import { profile } from '../../../scripts/research/v15-economy/w2-integrated/study';
import { DAO_IDS } from '../../data/daoLadder';
import { DAO_MASTERY_EXP_THRESHOLDS } from '../../data/playerLoopContract';
import type { GameState, SingularityId as Dao } from '../../types/game';
import { useWorldStore } from '../../store/worldStore';
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine';
import { resetMortalLife } from '../prestigeEngine';
import { createStarterCaveGrid, recordCaveProof } from '../caveGrid';
import { advanceIdleProduction } from '../offlineEngine';
import { recordAlchemyProof } from '../alchemyEngine';
import { createStarGuardiansState, grantGuardianCopy, guardianBattleStudy } from '../starGuardians/engine';
import { advanceDaoDay, backgroundDaoPatch, DAO_PRACTICE_XP_EVENTS as weights,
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
